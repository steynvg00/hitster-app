import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '$lib/types/database';
import type { ChallengeResult, SubmissionStatus } from '$lib/types/index.js';
import {
	resolveChallengeFields,
	resolveTabFields,
	fieldMapsFromResolved,
	resolveArtistBonus,
	scoreSubmission,
	standingsAtRoundStart,
	getSourceTracksForTab,
	type TrackData,
	type BonusParams,
	type TabInput,
	type SlotDraft,
	type TabClipData,
	type TabSourceTrackRaw,
	type MashupSourceRaw,
	type ClipRaw
} from '$lib/server/scoring.js';
import {
	awardPowerups,
	loadActiveEffects,
	deriveEffectModifiers,
	consumeEffects,
	type EarnedPowerup
} from '$lib/server/powerups';
import { resurrectionDelta } from '$lib/powerups-meta';
import type { ResurrectionScoreMode } from '$lib/types';
import { maybeTransferCrown } from '$lib/server/crown';
import { maybeResolveBattle } from '$lib/server/battle';
import { getSetStandings } from '$lib/server/randomize';
import { addToTeamScore } from '$lib/server/team-score';

type AdminClient = SupabaseClient<Database>;

export type ScoreAndPersistInput = {
	// Pre-loaded challenge row (both callers already fetch it for their own guards).
	challenge: {
		id: string;
		variant: string;
		points_config: unknown;
		difficulty_rating?: number;
		speed_threshold_seconds?: number | null;
	};
	// Pre-loaded challenge_tabs rows. `fields` (C3b, migration 0068) is the per-tab
	// fields override; NULL/absent → inherit challenge-wide. Both callers select('*').
	tabs: Array<{ id: string; position: number; mashup_id?: string | null; fields?: unknown }>;
	teamId: string;
	playerSetId: string | null;
	// New multi-track shape: Record<tabPosition, SlotDraft[]>. Pass {} for an
	// empty submission (auto-submit backstop) — every field then scores 0.
	draftByTab: Record<string, SlotDraft[]>;
	elapsedSeconds: number | null;
	// DEV one-shot powerup force (interactive path passes the cookie value).
	forcePowerupTypeId?: string;
	// Present ONLY when this submission is a Resurrection retry: the open ticket
	// for (teamId, challenge), as returned by loadResurrectionTicket(). Its
	// presence is what turns the two behaviours below on — the row is UPDATED
	// instead of inserted, and the team score moves by the DIFFERENCE. Both
	// callers (the interactive action and the auto-submit backstop) look the
	// ticket up the same way, so an expired retry settles exactly like a
	// submitted one.
	resurrection?: {
		id: string;
		oldFinal: number;
		scoreMode: ResurrectionScoreMode;
		sourcePowerupId: string | null;
	};
};

export type ScoreAndPersistResult =
	| {
			ok: true;
			submissionId: string;
			scoredResult: Omit<ChallengeResult, 'submissionId' | 'isFinal'> & {
				status: SubmissionStatus;
			};
			earnedPowerups: EarnedPowerup[];
	  }
	| { ok: false; error: string; code?: string };

/**
 * The shared scoring + persistence pipeline for a single team's challenge
 * submission. Extracted from the interactive submit action so the auto-submit
 * backstop can run the SAME pipeline on an empty draft instead of hand-crafting
 * an empty score-0 row that skipped scoring, the insurance floor, streak reset,
 * effect consumption, crown transfer, and powerup earning.
 *
 * In order, exactly as the interactive action did it:
 *   resolve challenge_multiplier → load source tracks/clips/mashups/tracks →
 *   resolve fieldModes/fieldPoints (three-tier) → load team + leader + active
 *   effects → build BonusParams → scoreSubmission (applies the insurance floor)
 *   → insert the is_final submission → update status/end attempt/team score +
 *   streak → maybeTransferCrown → consumeEffects → awardPowerups.
 *
 * Uses the admin client throughout: the interactive path previously inserted via
 * the public client, but the submissions INSERT policy is `with check (true)`
 * (no team-identity enforcement), so the admin insert is observably identical —
 * same row, same columns, same unique-constraint 409 on a duplicate.
 */
export async function scoreAndPersistSubmission(
	admin: AdminClient,
	input: ScoreAndPersistInput
): Promise<ScoreAndPersistResult> {
	const { challenge, tabs, teamId, playerSetId, draftByTab, elapsedSeconds } = input;
	const challengeId = challenge.id;
	const variant = challenge.variant;
	const tabIds = tabs.map((t) => t.id);

	// Round multiplier from the set (if the team is playing inside a set).
	let challengeMultiplier = 1;
	if (playerSetId) {
		const { data: sc } = await admin
			.from('set_challenges')
			.select('challenge_multiplier')
			.eq('challenge_id', challengeId)
			.eq('set_id', playerSetId)
			.maybeSingle();
		challengeMultiplier =
			(sc as { challenge_multiplier?: number } | null)?.challenge_multiplier ?? 1;
	}

	const [sourceTracksResult, tabClipsResult] = await Promise.all([
		admin.from('challenge_tab_source_tracks').select('*').in('tab_id', tabIds).order('sort_order'),
		admin.from('challenge_tab_clips').select('*').in('tab_id', tabIds).order('sort_order')
	]);
	const sourceTracks = sourceTracksResult.data ?? [];
	const tabClipRows = tabClipsResult.data ?? [];

	// For mashup: load mashup sources
	const mashupIds =
		variant === 'mashup'
			? [...new Set(tabs.map((t) => t.mashup_id).filter((id): id is string => !!id))]
			: [];
	const { data: mashupSourceRows } = mashupIds.length
		? await admin.from('mashup_sources').select('*').in('mashup_id', mashupIds).order('sort_order')
		: { data: [] };
	const mashupSources: MashupSourceRaw[] = (mashupSourceRows ?? []).map((r) => ({
		id: r.id,
		mashup_id: r.mashup_id,
		track_id: r.track_id,
		sort_order: r.sort_order
	}));

	const clipIds = [...new Set(tabClipRows.map((c) => c.clip_id))];

	// Fetch clips first — fragments derives source tracks from clip.track_id
	const clipsResult = await (clipIds.length
		? admin.from('clips').select('id, track_id').in('id', clipIds)
		: Promise.resolve({ data: [] as { id: string; track_id: string }[] }));
	const clips: ClipRaw[] = (clipsResult.data ?? []).map((c) => ({
		id: c.id,
		track_id: c.track_id
	}));

	const trackIds = [
		...new Set([
			...sourceTracks.map((s) => s.track_id),
			...mashupSources.map((s) => s.track_id),
			...clips.map((c) => c.track_id).filter(Boolean)
		])
	];

	const tracksResult = await (trackIds.length
		? admin.from('tracks').select('*').in('id', trackIds)
		: Promise.resolve({ data: [] as { id: string; [key: string]: unknown }[] }));
	const trackMap = new Map((tracksResult.data ?? []).map((t) => [t.id, t as TrackData]));
	const allTabClipData: TabClipData[] = tabClipRows.map((c) => ({
		id: c.id,
		tabId: c.tab_id,
		clipId: c.clip_id,
		fragmentNumber: c.fragment_number,
		sortOrder: c.sort_order,
		trackId: clips.find((cl) => cl.id === c.clip_id)?.track_id
	}));

	const pcRaw = (challenge.points_config ?? {}) as Record<string, unknown>;

	// Battle mode: een battle-challenge scoort EXACT als een normale (er wordt
	// hieronder niets uitgesteld of overgeslagen) en levert ook geen extra punten
	// op. Het enige battle-specifieke werk is het aanroepen van de resolver zodra
	// alle teams klaar zijn; die rangschikt de opgeslagen submissions.score.
	//
	// De kolom submissions.battle_raw_score werd hier gevuld als sorteersleutel
	// van de verdwenen ladderbonus (base+bonus, pre-multiplier). De ranglijst
	// gebruikt sindsdien submissions.score — het getal dat het team echt kreeg —
	// dus die kolom wordt niet meer geschreven en nergens meer gelezen.
	const isBattle = ((pcRaw.battle ?? {}) as { enabled?: boolean }).enabled === true;

	const { data: vdRow } = await admin
		.from('variant_defaults')
		.select('points_config, streak_config')
		.eq('variant', variant)
		.maybeSingle();
	const variantDefaultPoints = ((vdRow?.points_config as Record<string, unknown> | null)
		?.field_points ?? {}) as Record<string, number>;
	const streakThresholds = ((vdRow?.streak_config as Record<string, unknown> | null)?.thresholds ??
		[]) as Array<{ streak: number; bonus: number }>;

	// Challenge-wide fields — the fallback for tabs without an override, and the
	// scoreSubmission base params. Per-tab resolution (C3b) is attached below via
	// resolveTabFields on each TabInput; with every tab NULL the two are identical.
	const resolvedFields = resolveChallengeFields(variant, pcRaw, variantDefaultPoints);
	const {
		fields: variantFields,
		fieldModes,
		fieldPoints,
		bonusFields
	} = fieldMapsFromResolved(resolvedFields);
	// Per-challenge bonus-artist marking (C1 stuk 1) stays challenge-wide. {} for
	// every challenge that hasn't set one, which is all of them until C1 stuk 2's
	// editor ships.
	const artistBonus = resolveArtistBonus(pcRaw);

	// ── Bonus params ──────────────────────────────────────────────────────
	//
	// `standings` is the set's OWN teams with their current scores, in canonical
	// order (getSetStandings → the set's team_count colors). It feeds two things:
	// the leader score below, and the safety-net position axis, which is handed to
	// awardPowerups further down rather than re-queried there.
	//
	// ── Why this is scoped, and what it fixes ────────────────────────────────
	// This used to be an UNSCOPED `teams.select('score').order(desc).limit(1)` —
	// the highest score in the whole six-row teams table, regardless of which
	// teams were playing. Activating a set only zeroes the SCOPED colors
	// (src/routes/admin/sets/+page.server.ts:187), so on a set with team_count < 6
	// the unused colors keep their totals from a previous, larger set, and that
	// stale total could come back as "the leader".
	//
	// Exactly one thing reads this value: bonusParams.leader_score below, which
	// only ever reaches the comeback multiplier (src/lib/server/scoring.ts:1276).
	// An inflated leader makes `team_score < leader_score * 0.5` easier to satisfy,
	// so the bug handed out the 1.5x comeback bonus to teams that were not actually
	// behind anyone in their own game. The crown does NOT read this — crown.ts
	// resolves the holder from game_sets.crown_holder_team_id and reads that team's
	// score directly, and its battle variant is already `.in('id', teamIds)`.
	//
	// No set → nothing to scope to, so the old unscoped top-1 query stays as the
	// fallback for that path. Both branches produce the same shape, so the reduce
	// below (and its empty-list 0, matching the old `?? 0`) covers both.
	//
	// ── The comeback pair is read on a DIFFERENT basis than the position axis ─
	// `standings` is "right now", which is what the safety net's position axis
	// wants (it is patched with this team's new total further down, so a team that
	// just leapt into the lead is not measured as last).
	//
	// The comeback multiplier needs the opposite: the standings as they stood
	// BEFORE anyone played this challenge, so that submit order cannot change the
	// answer. `scoredThisChallenge` is what makes that reachable — every team's
	// score on THIS challenge, taken back out by standingsAtRoundStart. See that
	// function for why "right now" punished the fastest team.
	const [teamRes, standings, thisChallengeSubs] = await Promise.all([
		admin.from('teams').select('score, current_streak').eq('id', teamId).single(),
		playerSetId
			? getSetStandings(admin, playerSetId)
			: admin
					.from('teams')
					.select('id, score')
					.order('score', { ascending: false })
					.limit(1)
					.then((r) => r.data ?? []),
		admin.from('submissions').select('team_id, score').eq('challenge_id', challengeId)
	]);
	const teamRow = teamRes.data;

	const scoredThisChallenge = new Map<string, number>(
		(thisChallengeSubs.data ?? []).map((s) => [s.team_id, s.score ?? 0])
	);
	const roundStart = standingsAtRoundStart(
		// The submitting team is in `standings` for any real set; the no-set
		// fallback above is a top-1 row that may not include it, so it is added
		// here rather than assumed.
		standings.some((t) => t.id === teamId)
			? standings
			: [...standings, { id: teamId, score: teamRow?.score ?? 0 }],
		scoredThisChallenge
	);
	const leaderScore = roundStart.reduce((max, t) => Math.max(max, t.score), 0);
	const teamScoreAtRoundStart = roundStart.find((t) => t.id === teamId)?.score ?? 0;

	// Load active powerup effects for this team and derive scoring modifiers
	let effectModifiers: ReturnType<typeof deriveEffectModifiers> = {
		extraMultipliers: [],
		insuranceActive: false,
		bonusPoints: 0,
		doubleDownPct: null,
		toConsume: []
	};
	if (playerSetId) {
		const activeEffects = await loadActiveEffects(admin, teamId, playerSetId);
		effectModifiers = deriveEffectModifiers(activeEffects);
	}

	const bonusParams: BonusParams = {
		difficulty_rating: challenge.difficulty_rating ?? 3,
		challenge_multiplier: challengeMultiplier,
		// Both at the start of this challenge — the comeback pair. See above.
		team_score: teamScoreAtRoundStart,
		leader_score: leaderScore,
		current_streak: teamRow?.current_streak ?? 0,
		streak_thresholds: streakThresholds,
		elapsed_seconds: elapsedSeconds,
		speed_threshold_seconds: challenge.speed_threshold_seconds ?? null,
		extraMultipliers: effectModifiers.extraMultipliers,
		insuranceActive: effectModifiers.insuranceActive,
		bonusPoints: effectModifiers.bonusPoints,
		// Not a multiplier — the prediction behind one. scoreSubmission resolves it
		// once it knows this submission's threshold percentage (see computeBreakdown).
		doubleDownPct: effectModifiers.doubleDownPct
	};

	// Build TabInput[] for scoreSubmission using getSourceTracksForTab
	const tabInputs: TabInput[] = tabs.map((tab) => {
		const tabSrcs = getSourceTracksForTab(
			variant,
			{ id: tab.id, mashup_id: tab.mashup_id },
			sourceTracks as TabSourceTrackRaw[],
			mashupSources,
			allTabClipData,
			clips,
			trackMap
		);
		const tabClipItems = allTabClipData.filter((c) => c.tabId === tab.id);
		const playerDraft: SlotDraft[] = draftByTab[String(tab.position)] ?? [{ fieldValues: {} }];
		// C3b: resolve THIS tab's fields (override or inherited-challenge-wide) and
		// attach as fieldMaps. NULL tab (all of them, this batch) → challenge-wide,
		// so scoring is bit-identical.
		const fieldMaps = fieldMapsFromResolved(
			resolveTabFields(
				{ fields: (tab as { fields?: unknown }).fields },
				{ variant, points_config: pcRaw },
				variantDefaultPoints
			)
		);
		return {
			tabId: tab.id,
			tabPosition: tab.position,
			sourceTracks: tabSrcs,
			clips: tabClipItems,
			playerDraft,
			fieldMaps
		};
	});

	const { answersArray, result: scoredResult } = scoreSubmission(
		tabInputs,
		variantFields,
		fieldModes,
		fieldPoints,
		bonusParams,
		bonusFields,
		artistBonus
	);

	const finalScore = scoredResult.breakdown?.final ?? scoredResult.total;

	const submissionRow = {
		challenge_id: challengeId,
		team_id: teamId,
		answers: answersArray as never,
		score: finalScore,
		is_final: true,
		// Migration 0077 — how many fields this team got fully right, out of how many
		// it could have. Written here, on the ONE row literal every submission goes
		// through, which is what makes all three paths correct by construction rather
		// than by three matching edits:
		//   interactive submit — the team's real answers
		//   auto-submit backstop — draftByTab {} scores every field 0, so this lands
		//     0/N (a measured zero), never NULL and never 0/0
		//   Resurrection retry — this row is UPDATEd, so the counts are overwritten
		//     with the retry's own tally, self-correcting exactly like the score
		// Nullish-coalesced to 0 only to satisfy the optional result type; both are
		// always present on a scoreSubmission result.
		fields_correct: scoredResult.fieldsCorrect ?? 0,
		fields_total: scoredResult.fieldsTotal ?? 0
	};

	// ── The retry claim ───────────────────────────────────────────────────────
	// A Resurrection retry settles EXACTLY ONCE. The ticket's consumed_at is the
	// claim, taken by compare-and-swap before a single point moves: a client
	// submit landing at the same moment as the auto-submit backstop both find the
	// ticket, but only one wins the UPDATE, and the loser stops here having
	// changed nothing. This is the guard against booking the difference twice.
	let resurrectionDeltaPoints: number | null = null;
	if (input.resurrection) {
		const { data: claimed } = await admin
			.from('team_effects')
			.update({
				consumed_at: new Date().toISOString(),
				consumed_challenge_id: challengeId
			} as never)
			.eq('id', input.resurrection.id)
			.is('consumed_at', null)
			.select('id');
		if (!claimed?.length) {
			return { ok: false, error: 'This retry has already been settled', code: '23505' };
		}
		resurrectionDeltaPoints = resurrectionDelta(
			input.resurrection.oldFinal,
			finalScore,
			input.resurrection.scoreMode
		);
	}

	// A retry UPDATES the row it re-opened; a first attempt inserts. The row must
	// be reused rather than deleted-and-reinserted because submissions is unique
	// on (challenge_id, team_id) (0001_initial.sql) — and because
	// review_requests.submission_id is ON DELETE CASCADE (0009), so a delete would
	// silently drop a pending review. Writing is_final: true here is what RE-LOCKS
	// the challenge: one Resurrection buys one retry, and the submit action's 409
	// guard reads that same flag.
	const { data: sub, error: subErr } = input.resurrection
		? await admin
				.from('submissions')
				.update(submissionRow as never)
				.eq('challenge_id', challengeId)
				.eq('team_id', teamId)
				.select('id')
				.single()
		: await admin
				.from('submissions')
				.insert(submissionRow as never)
				.select('id')
				.single();

	if (subErr) {
		return { ok: false, error: subErr.message, code: subErr.code };
	}
	if (!sub) return { ok: false, error: 'Submission insert returned no data' };

	const newStreak = scoredResult.total > 0 ? (teamRow?.current_streak ?? 0) + 1 : 0;

	// What this submission adds to the team score. A first attempt adds what it
	// scored. A retry adds the DIFFERENCE against the submission it replaced —
	// booked as one update on the score that already contains the old points, so
	// the old points are never removed and never left standing beside the new
	// ones. There is no rollback anywhere in this path, by construction:
	//
	//   replace   score + (new - old)   40 -> 60 = +20   60 -> 40 = -20
	//   best      score + MAX(0, ...)   40 -> 60 = +20   60 -> 40 =  +0
	//
	// Everything downstream — the streak above, maybeTransferCrown below, and any
	// powerup the retry earns — then reads the corrected total and re-derives
	// itself from it, which is why none of them needs unwinding either.
	const scoreDelta = resurrectionDeltaPoints ?? finalScore;

	// Via addToTeamScore en niet als los getal uit `teamRow`: dat is hierboven
	// gelezen, en een host-correctie die sindsdien binnenkwam zou anders verdwijnen.
	const [scoreRes] = await Promise.all([
		addToTeamScore(admin, teamId, scoreDelta, { current_streak: newStreak }),
		admin
			.from('submissions')
			.update({ status: scoredResult.status } as never)
			.eq('id', sub.id),
		admin
			.from('challenge_attempts')
			.update({ ended_at: new Date().toISOString() })
			.eq('challenge_id', challengeId)
			.eq('team_id', teamId)
	]);
	if (!scoreRes.ok) console.error('[submit] teamscore niet bijgewerkt:', scoreRes.error);
	const newTeamScore = scoreRes.ok ? scoreRes.newScore : (teamRow?.score ?? 0) + scoreDelta;

	// The Resurrection powerup is spent only now, when the retry has actually
	// settled — not at activation, where it went 'active'. consumeEffects does the
	// same for effects it consumes; this ticket is claimed above by CAS instead, so
	// its powerup is closed here.
	if (input.resurrection) {
		if (input.resurrection.sourcePowerupId) {
			await admin
				.from('team_powerups')
				.update({ status: 'consumed' } as never)
				.eq('id', input.resurrection.sourcePowerupId);
		}
		await admin.from('activity_log').insert({
			team_id: teamId,
			challenge_id: challengeId,
			event_type: 'resurrection_settled',
			payload: {
				old_final: input.resurrection.oldFinal,
				new_final: finalScore,
				delta: scoreDelta,
				score_mode: input.resurrection.scoreMode
			}
		} as never);
	}

	// Crown: check if this team overtook the current crown holder. Runs on the
	// corrected total for a retry, exactly as it runs on the new total for a first
	// attempt — which is what makes the crown correct itself without being
	// unwound.
	if (playerSetId) {
		await maybeTransferCrown(admin, playerSetId, teamId, newTeamScore);
	}

	// Consume single-use effects (insurance, single_event_mult, bonus_points)
	if (playerSetId && effectModifiers.toConsume.length > 0) {
		await consumeEffects(admin, effectModifiers.toConsume, challengeId);
	}

	// Powerup earning (v2): the ladder/inverse planner may award MULTIPLE
	// powerups from one submission (x crossed bands = up to x awards).
	let earnedPowerups: EarnedPowerup[] = [];
	if (playerSetId) {
		// Threshold %: bonus-excluded pair (falls back to total/maxTotal when the
		// challenge has no bonus fields, i.e. every existing challenge).
		const thresholdMax = scoredResult.thresholdMax ?? scoredResult.maxTotal ?? 0;
		const thresholdTotal = scoredResult.thresholdTotal ?? scoredResult.total;
		const scorePercent = thresholdMax > 0 ? (thresholdTotal / thresholdMax) * 100 : 0;
		earnedPowerups = await awardPowerups(
			admin,
			teamId,
			playerSetId,
			challengeId,
			scorePercent,
			input.forcePowerupTypeId,
			// The set-scoped standings loaded above for the leader score, reused for
			// the safety net's position axis so it costs no second query — with THIS
			// team's entry advanced to the score it just reached.
			//
			// That patch matters. `standings` was read before the score update, so
			// using it raw would measure a team that just leapt into the lead as
			// still being last, and hand it the safety net. The other teams' scores
			// cannot have moved meaningfully in between, so patching the one entry we
			// know the new value for is both free and the honest reading: the
			// standings as they are now. It also lines the two axes up — the
			// performance axis is read after this submission's row is inserted, so it
			// counts this challenge too.
			standings.map((t) => (t.id === teamId ? { ...t, score: newTeamScore } : t))
		);
	}

	// Battle resolution hook: this team's attempt was just ended above, so if it
	// was the last set-team to finish, rangschik nu (ranglijst + ladderbonus).
	// The timer→auto-submit→ended_at machinery drives this for the auto path too,
	// since the backstop also flows through here. Idempotent (CAS in resolveBattle)
	// and best-effort — a resolution hiccup must never fail the submit itself, and
	// the host "Resolve now" fallback (stuk 2) can always re-trigger it.
	if (isBattle && playerSetId) {
		try {
			await maybeResolveBattle(admin, playerSetId, challengeId);
		} catch {
			/* non-fatal: submit already succeeded; resolution can be re-triggered */
		}
	}

	return { ok: true, submissionId: sub.id, scoredResult, earnedPowerups };
}
