/**
 * Familie-editie · challenges, server-side.
 *
 *   hier (TypeScript)   vragen maken (generate), beoordelen (judge), beloning
 *                       (reward) en de publieke weergave voor de console.
 *   database (0084)     mag het nu (beurt, geclaimd, één keer per beurt), de
 *                       deadline op databasetijd, één afronding per run onder
 *                       rij-lock, munten bijschrijven.
 *
 * Deadline: de iPad verstuurt zelf bij 0:00. Mist die inzending (iPad op
 * slot, wifi weg), dan rondt settleExpired() af met het laatst opgeslagen
 * concept zodra er weer een verzoek voor dit spel binnenkomt (console,
 * spelleider). Dat kan pas na deadline + marge; een gewone inzending kan
 * alleen tot dan. Een run wordt dus nooit twee keer afgerond.
 *
 * Zelfde smalle RpcClient als turns.ts, zodat de bot deze code tegen een
 * echte Postgres draait. Geen $env-imports.
 */
import { FAMILIE_CONFIG, type ChallengeConfig } from '../../familie/config.ts';
import { challengeType, generateRandom, reward } from '../../familie/challenges/index.ts';
import { effectiveFacts, teamMembership, teamSize } from '../../familie/challenges/subjects.ts';
import {
	DEV_SEED_PEOPLE,
	FAMILIE_ROSTER,
	type SeedPerson
} from '../../familie/challenges/seed-dev.ts';
import {
	buildPlayView,
	buildResultView,
	type ChallengeRun,
	type ChallengeView
} from '../../familie/challenges/view.ts';
import type {
	Answers,
	ChallengeType,
	PastRun,
	Person,
	PersonFact
} from '../../familie/challenges/types.ts';
import type { FamilieReason } from '../../familie/types.ts';
import type { RpcClient, TurnRef } from './turns.ts';
import { signItems } from './photos.ts';

export type ChallengeActionResult =
	| { ok: true; runId?: string; run?: ChallengeRun; already?: boolean }
	| { ok: false; reason: FamilieReason; detail?: string };

type Payload = {
	ok: boolean;
	reason?: FamilieReason;
	run_id?: string;
	run?: ChallengeRun;
	already?: boolean;
	count?: number;
};

async function call(
	db: RpcClient,
	fn: string,
	args: Record<string, unknown>
): Promise<ChallengeActionResult & { count?: number }> {
	const { data, error } = await db.rpc(fn, args);
	if (error) return { ok: false, reason: 'db_error', detail: error.message };
	const p = data as Payload | null;
	if (!p || typeof p !== 'object')
		return { ok: false, reason: 'db_error', detail: 'leeg antwoord' };
	if (!p.ok) return { ok: false, reason: p.reason ?? 'db_error' };
	return { ok: true, runId: p.run_id ?? p.run?.id, run: p.run, already: p.already, count: p.count };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Alleen de vorm: een lijst van person-ids of null. Rommel wordt null. */
export function sanitizeAnswers(raw: unknown, n: number): Answers {
	const arr = Array.isArray(raw) ? raw : [];
	return Array.from({ length: n }, (_, i) => {
		const v = arr[i];
		return typeof v === 'string' && UUID.test(v) ? v : null;
	});
}

// ── familie inladen ──────────────────────────────────────────────────────────

export async function setPeople(
	db: RpcClient,
	gameId: string,
	people: SeedPerson[]
): Promise<ChallengeActionResult & { count?: number }> {
	return call(db, 'familie_set_people', { p_game_id: gameId, p_people: people });
}

/** Ontwikkel-seed: de 15 namen met PLACEHOLDER-foto's en -zinnen. */
export async function seedDevPeople(db: RpcClient, gameId: string) {
	return setPeople(db, gameId, DEV_SEED_PEOPLE);
}

/**
 * De echte familie aanmaken (ook in productie): de 15 namen en teams, zonder
 * feiten, met per persoon een formulierlink. Staat er al een familie, dan
 * verandert er niets (verstuurde links blijven geldig).
 */
export async function setupFamily(db: RpcClient, gameId: string) {
	const counts = await peopleCounts(db, [gameId]);
	if ((counts[gameId] ?? 0) > 0) return { ok: true as const, already: true };
	const r = await setPeople(db, gameId, FAMILIE_ROSTER);
	return r.ok ? { ok: true as const, already: false } : r;
}

export async function peopleCounts(
	db: RpcClient,
	gameIds: string[]
): Promise<Record<string, number>> {
	if (!gameIds.length) return {};
	const { data, error } = await db.rpc('familie_people_counts', { p_game_ids: gameIds });
	if (error) throw new Error(`familie_people_counts: ${error.message}`);
	return (data as Record<string, number> | null) ?? {};
}

// ── lezen ────────────────────────────────────────────────────────────────────

export type ChallengeContext = {
	teams: { id: string; slug: string }[];
	people: Person[];
	facts: PersonFact[];
	runs: PastRun[];
};

/** Context voor generate(): feiten al gefilterd (ingevuld gaat voor PLACEHOLDER). */
export async function loadContext(db: RpcClient, gameId: string): Promise<ChallengeContext> {
	const { data, error } = await db.rpc('familie_challenge_context', { p_game_id: gameId });
	if (error) throw new Error(`familie_challenge_context: ${error.message}`);
	const ctx = data as ChallengeContext;
	return { ...ctx, facts: effectiveFacts(ctx.facts) };
}

type RunWithClock = { run: ChallengeRun; server_now: string };

async function getRun(db: RpcClient, gameId: string, runId: string): Promise<RunWithClock | null> {
	const { data, error } = await db.rpc('familie_challenge_get', {
		p_game_id: gameId,
		p_run_id: runId
	});
	if (error) throw new Error(`familie_challenge_get: ${error.message}`);
	return (data as RunWithClock | null) ?? null;
}

/** De run van de lopende beurt, of null. */
export async function currentRun(db: RpcClient, gameId: string): Promise<RunWithClock | null> {
	const { data, error } = await db.rpc('familie_challenge_current', { p_game_id: gameId });
	if (error) throw new Error(`familie_challenge_current: ${error.message}`);
	return (data as RunWithClock | null) ?? null;
}

// ── starten ──────────────────────────────────────────────────────────────────

/**
 * "Bijverdienen": een willekeurige challenge voor het team aan de beurt.
 * De vragen worden hier gemaakt; de database beslist of het mag.
 */
export async function startChallenge(
	db: RpcClient,
	ref: TurnRef,
	opts: {
		rng?: () => number;
		types?: readonly ChallengeType[];
		config?: ChallengeConfig;
	} = {}
): Promise<ChallengeActionResult> {
	if (!UUID.test(ref.gameId) || !UUID.test(ref.teamId) || !Number.isInteger(ref.expectedTurn))
		return { ok: false, reason: 'bad_input' };
	const config = opts.config ?? FAMILIE_CONFIG;
	const ctx = await loadContext(db, ref.gameId);
	const teamIds = ctx.teams.map((t) => t.id);
	if (!teamIds.includes(ref.teamId)) return { ok: false, reason: 'not_your_turn' };

	const members = teamMembership(ctx.people, teamIds).get(ref.teamId) ?? new Set<string>();
	const gen = generateRandom(
		{
			people: ctx.people,
			facts: ctx.facts,
			teamId: ref.teamId,
			members,
			count: teamSize(ctx.people, ref.teamId),
			pastRuns: ctx.runs,
			rng: opts.rng ?? Math.random
		},
		opts.types
	);
	if (!gen) return { ok: false, reason: 'no_people' };

	return call(db, 'familie_challenge_start', {
		p_game_id: ref.gameId,
		p_team_id: ref.teamId,
		p_expected_turn: ref.expectedTurn,
		p_kind: gen.type.kind,
		p_items: gen.items,
		p_seconds: config.challenge.seconden
	});
}

// ── concept en afronden ──────────────────────────────────────────────────────

export async function saveDraft(
	db: RpcClient,
	gameId: string,
	runId: string,
	raw: unknown,
	config: ChallengeConfig = FAMILIE_CONFIG
): Promise<ChallengeActionResult> {
	if (!UUID.test(gameId) || !UUID.test(runId) || !Array.isArray(raw))
		return { ok: false, reason: 'bad_input' };
	return call(db, 'familie_challenge_save_answers', {
		p_game_id: gameId,
		p_run_id: runId,
		p_answers: sanitizeAnswers(raw, raw.length),
		p_grace_seconds: config.challenge.margeSeconden
	});
}

async function finish(
	db: RpcClient,
	run: ChallengeRun,
	answers: Answers,
	via: 'submit' | 'deadline',
	config: ChallengeConfig
): Promise<ChallengeActionResult> {
	const type = challengeType(run.kind);
	if (!type) return { ok: false, reason: 'db_error', detail: `onbekend type ${run.kind}` };
	const verdict = type.judge(run.items, answers);
	return call(db, 'familie_challenge_finish', {
		p_game_id: run.game_id,
		p_run_id: run.id,
		p_answers: answers,
		p_result: verdict,
		p_coins: reward(verdict.correct, verdict.total, config),
		p_via: via,
		p_grace_seconds: config.challenge.margeSeconden
	});
}

/** Afronden met het opgeslagen concept (de tijd is om). */
async function settleRun(
	db: RpcClient,
	gameId: string,
	runId: string,
	config: ChallengeConfig
): Promise<ChallengeActionResult> {
	const got = await getRun(db, gameId, runId);
	if (!got) return { ok: false, reason: 'not_found' };
	if (got.run.state === 'judged') return { ok: true, already: true, run: got.run };
	return finish(
		db,
		got.run,
		sanitizeAnswers(got.run.answers, got.run.items.length),
		'deadline',
		config
	);
}

/**
 * Het team verstuurt. Twee keer versturen verandert niets: de tweede keer
 * komt de bestaande uitkomst terug (already = true). Te laat (na deadline +
 * marge): dan telt het opgeslagen concept, niet deze inzending.
 */
export async function submitChallenge(
	db: RpcClient,
	gameId: string,
	runId: string,
	raw: unknown,
	config: ChallengeConfig = FAMILIE_CONFIG
): Promise<ChallengeActionResult> {
	if (!UUID.test(gameId) || !UUID.test(runId)) return { ok: false, reason: 'bad_input' };
	const got = await getRun(db, gameId, runId);
	if (!got) return { ok: false, reason: 'not_found' };
	if (got.run.state === 'judged') return { ok: true, already: true, run: got.run };

	const r = await finish(db, got.run, sanitizeAnswers(raw, got.run.items.length), 'submit', config);
	if (!r.ok && r.reason === 'expired') return settleRun(db, gameId, runId, config);
	return r;
}

/**
 * Loopt de challenge van deze beurt nog terwijl de tijd (plus marge) om is?
 * Dan nu afronden met het concept. Geeft de afgeronde run, of null.
 */
export async function settleExpired(
	db: RpcClient,
	gameId: string,
	config: ChallengeConfig = FAMILIE_CONFIG
): Promise<ChallengeActionResult | null> {
	const cur = await currentRun(db, gameId);
	if (!cur || cur.run.state !== 'running') return null;
	const lateBy = Date.parse(cur.server_now) - Date.parse(cur.run.deadline_at);
	if (lateBy <= config.challenge.margeSeconden * 1000) return null;
	return settleRun(db, gameId, cur.run.id, config);
}

export async function ackChallenge(
	db: RpcClient,
	gameId: string,
	runId: string
): Promise<ChallengeActionResult> {
	if (!UUID.test(gameId) || !UUID.test(runId)) return { ok: false, reason: 'bad_input' };
	return call(db, 'familie_challenge_ack', { p_game_id: gameId, p_run_id: runId });
}

// ── weergave voor de console ─────────────────────────────────────────────────

/**
 * Wat de console nu moet tonen: de lopende challenge (zonder antwoorden), het
 * resultaat (tot het team het wegtikt), of null. Rondt eerst een verlopen
 * challenge af.
 */
export async function consoleChallenge(
	db: RpcClient,
	gameId: string,
	config: ChallengeConfig = FAMILIE_CONFIG
): Promise<ChallengeView | null> {
	await settleExpired(db, gameId, config);
	const cur = await currentRun(db, gameId);
	if (!cur) return null;
	const { run } = cur;
	if (run.state === 'judged' && run.acknowledged_at) return null;
	const { people } = await loadContext(db, gameId);
	return run.state === 'running'
		? buildPlayView(run, people, cur.server_now)
		: buildResultView(run, people);
}

/**
 * Foto's in een console-weergave vervangen door kortlevende, ondertekende
 * URL's (formulierfoto's in de privé-bucket). PLACEHOLDER-paden blijven gelijk.
 */
export function signChallengeView(
	view: ChallengeView | null,
	secret: string,
	now = Date.now()
): ChallengeView | null {
	if (!view) return view;
	if (view.phase === 'play') return { ...view, items: signItems(view.items, secret, now) };
	return {
		...view,
		items: view.items.map((it) => ({ ...it, display: signItems([it.display], secret, now)[0] }))
	};
}
