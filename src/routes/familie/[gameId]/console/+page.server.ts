import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad, RequestEvent } from './$types';
import { familieAdmin, familiePhotoSecret } from '$lib/server/familie/db';
import { isUuid, requireConsole } from '$lib/server/familie/access';
import { codeMatches, setConsoleCookie } from '$lib/server/familie/device';
import {
	claimTurn,
	endTurn,
	loadConsoleState,
	makeMove,
	type ActionResult,
	type TurnRef
} from '$lib/server/familie/turns';
import {
	ackChallenge,
	consoleChallenge,
	saveDraft,
	settleExpired,
	signChallengeView,
	startChallenge,
	submitChallenge,
	type ChallengeActionResult
} from '$lib/server/familie/challenges';
import type { ChallengeView } from '$lib/familie/challenges/view';
import { FAMILIE_CONFIG } from '$lib/familie/config';
import { GRAPH, movesFrom } from '$lib/familie/graph';
import { REASON_TEXT, type ConsoleState } from '$lib/familie/types';

/**
 * Team-console op de gedeelde iPad. De server bepaalt alles: wie aan de beurt
 * is, welke zetten er zijn en wat ze kosten. De pagina krijgt alleen het team
 * dat NU aan de beurt is (en geen koppelcode).
 */
export const load: PageServerLoad = async ({ params, url, cookies, locals }) => {
	if (!isUuid(params.gameId)) error(404, 'Spel niet gevonden');
	const db = familieAdmin();

	let state: ConsoleState | null;
	try {
		state = await loadConsoleState(db, params.gameId);
	} catch {
		error(503, 'De familie-tabellen zijn niet bereikbaar (is migratie 0083 gedraaid?).');
	}
	if (!state) error(404, 'Spel niet gevonden');

	// Koppellink van de spelleider: één keer openen op de iPad.
	const code = url.searchParams.get('code');
	if (code !== null) {
		if (!codeMatches(code, state.game.console_code)) error(403, 'Onjuiste koppelcode.');
		setConsoleCookie(cookies, params.gameId);
		redirect(303, url.pathname);
	}
	await requireConsole(locals, cookies, params.gameId);

	// Challenge van deze beurt (rondt een verlopen challenge eerst af; daarna
	// de stand opnieuw, want dat kan munten hebben opgeleverd). Alleen het
	// publieke deel: consoleChallenge() geeft nooit de antwoordsleutel mee.
	let challenge: ChallengeView | null = null;
	let challengeError: string | null = null;
	try {
		// Formulierfoto's alleen als ondertekende, kortlevende URL.
		challenge = signChallengeView(await consoleChallenge(db, params.gameId), familiePhotoSecret());
		state = (await loadConsoleState(db, params.gameId)) ?? state;
	} catch (e) {
		challengeError = 'Challenges zijn niet bereikbaar (is migratie 0084 gedraaid?).';
		console.error('[familie] challenge', e);
	}

	const { game } = state;
	const team = state.teams.find((t) => t.id === game.current_team_id) ?? null;
	const node = team ? GRAPH.nodes.find((n) => n.id === team.position_node) : undefined;

	return {
		game: {
			id: game.id,
			name: game.name,
			status: game.status,
			round: game.round,
			turn_number: game.turn_number,
			turn_claimed: game.turn_claimed,
			turn_moved: game.turn_moved,
			turn_earned: game.turn_earned
		},
		team: team && {
			id: team.id,
			slug: team.slug,
			name: team.name,
			captain_name: team.captain_name,
			position_node: team.position_node,
			coins: team.coins,
			hints_found: team.hints_found
		},
		moves: team ? movesFrom(team.position_node, team.coins) : [],
		positionLabel: node?.label ?? team?.position_node ?? '',
		positionKind: node?.kind ?? 'dorp',
		challenge: game.turn_claimed ? challenge : null,
		challengeError,
		reward: FAMILIE_CONFIG.challenge,
		hintsTotal: FAMILIE_CONFIG.hintsTotaal
	};
};

// ── acties ────────────────────────────────────────────────────────────────────

async function turnRef(event: RequestEvent): Promise<{ ref: TurnRef; form: FormData }> {
	const { params, cookies, locals, request } = event;
	if (!isUuid(params.gameId)) error(404, 'Spel niet gevonden');
	await requireConsole(locals, cookies, params.gameId);
	const form = await request.formData();
	return {
		form,
		ref: {
			gameId: params.gameId,
			teamId: String(form.get('team_id') ?? ''),
			expectedTurn: Number(form.get('expected_turn'))
		}
	};
}

async function challengeForm(event: RequestEvent) {
	const { params, cookies, locals, request } = event;
	if (!isUuid(params.gameId)) error(404, 'Spel niet gevonden');
	await requireConsole(locals, cookies, params.gameId);
	const form = await request.formData();
	let answers: unknown;
	try {
		answers = JSON.parse(String(form.get('answers_json') ?? 'null'));
	} catch {
		answers = null;
	}
	return { gameId: params.gameId, runId: String(form.get('run_id') ?? ''), answers };
}

function answer(r: ActionResult | ChallengeActionResult) {
	if (r.ok) return { ok: true as const };
	const status = r.reason === 'db_error' ? 500 : r.reason === 'bad_input' ? 400 : 409;
	return fail(status, { reason: r.reason, message: REASON_TEXT[r.reason] });
}

export const actions: Actions = {
	claim: async (event) => {
		const { ref } = await turnRef(event);
		return answer(await claimTurn(familieAdmin(), ref));
	},
	move: async (event) => {
		const { ref, form } = await turnRef(event);
		const edgeId = String(form.get('edge') ?? '');
		return answer(await makeMove(familieAdmin(), { ...ref, edgeId }));
	},
	/** Bijverdienen = een willekeurige challenge starten (één keer per beurt). */
	earn: async (event) => {
		const { ref } = await turnRef(event);
		return answer(await startChallenge(familieAdmin(), ref));
	},
	/** Concept opslaan (fetch bij elke keuze). Na de deadline: weigering, geen ramp. */
	challengeDraft: async (event) => {
		const { gameId, runId, answers } = await challengeForm(event);
		return answer(await saveDraft(familieAdmin(), gameId, runId, answers));
	},
	/** Versturen; ook de automatische inzending bij 0:00. Idempotent. */
	challengeSubmit: async (event) => {
		const { gameId, runId, answers } = await challengeForm(event);
		return answer(await submitChallenge(familieAdmin(), gameId, runId, answers));
	},
	/** Resultaatscherm weggetikt. */
	challengeAck: async (event) => {
		const { gameId, runId } = await challengeForm(event);
		return answer(await ackChallenge(familieAdmin(), gameId, runId));
	},
	endTurn: async (event) => {
		const { ref } = await turnRef(event);
		const db = familieAdmin();
		// Een verlopen challenge eerst afronden; een lopende blokkeert (database).
		await settleExpired(db, ref.gameId);
		const r = await endTurn(db, ref);
		// Dubbele tik of retry: de beurt is al door. Geen foutmelding; de pagina
		// laadt opnieuw en toont het doorgeefscherm van het volgende team.
		if (!r.ok && r.reason === 'stale') return { ok: true as const, stale: true };
		return answer(r);
	}
};
