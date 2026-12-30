import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad, PageServerLoadEvent } from './$types';
import type { SetData } from '$lib/components/console/set/types';
import { createAdminClient } from '$lib/server/supabase';
import { TEAM_COLOR_ORDER } from '$lib/server/randomize';
import { parseBattleConfig } from '$lib/battle-ranking';
import { getRevealableBattles, resolveBattle } from '$lib/server/battle';
import { planBattleReveal, planTeamRevealState } from '$lib/recap-flow';
import { clearCrownAndPowerups } from '$lib/server/reset';
import { laadUitslagen, standOmTeBewaren } from '$lib/server/uitslagen';
import { laadTv } from '$lib/server/tv-stand';
import { laadIngrepen, laadSpelLive } from '$lib/server/spel-live';
import { laadRecap } from '$lib/server/recap';
import { SCHERMEN_VAN, faseVan } from '$lib/console/tv';
import {
	adjustTeamScore,
	grantExtraTime,
	grantPowerup,
	resetTeamChallenge,
	type HostActor
} from '$lib/server/host-tools';
import * as set from '../../sets/[id]/+page.server';

type Db = ReturnType<typeof createAdminClient>;

async function laadKamer(db: Db, id: string, teamCount: number) {
	const [{ data: teams }, { data: spelers }] = await Promise.all([
		db
			.from('teams')
			.select('id, color, display_name')
			.in('color', TEAM_COLOR_ORDER.slice(0, teamCount)),
		db
			.from('players')
			.select('id, display_name, photo_url, team_id')
			.eq('set_id', id)
			.order('created_at')
	]);
	return {
		teams: (teams ?? []).sort(
			(a, b) => TEAM_COLOR_ORDER.indexOf(a.color) - TEAM_COLOR_ORDER.indexOf(b.color)
		),
		spelers: spelers ?? []
	};
}

// Wat er op deze pagina staat hangt af van waar het spel is: instellen, wachtkamer, spel of recap.
export const load = (async (event: PageServerLoadEvent) => {
	event.depends('live:spel');
	const db = createAdminClient();
	const { data: gameSet } = await db
		.from('game_sets')
		.select('*')
		.eq('id', event.params.id)
		.maybeSingle();
	if (!gameSet) redirect(302, '/admin/play');
	const fase = faseVan(gameSet);
	const voor = fase === 'dicht' || fase === 'joining';

	const [
		tv,
		ingesteld,
		kamer,
		live,
		recap,
		ingrepen,
		activiteit,
		{ count: nakijken },
		{ data: open }
	] = await Promise.all([
		laadTv(db, gameSet),
		voor ? (set.load(event as never) as Promise<SetData>) : null,
		fase === 'joining' ? laadKamer(db, gameSet.id, gameSet.team_count) : null,
		fase === 'playing' ? laadSpelLive(db, gameSet) : null,
		fase === 'recap' ? laadRecap(db, gameSet) : null,
		voor ? [] : laadIngrepen(db, gameSet.team_count),
		voor
			? []
			: db
					.from('activity_log')
					.select('*')
					.order('created_at', { ascending: false })
					.limit(12)
					.then((r) => r.data ?? []),
		db.from('review_requests').select('id', { count: 'exact', head: true }).eq('resolved', false),
		db.from('game_sets').select('id, name').eq('status', 'active').neq('id', gameSet.id).limit(1)
	]);
	const vorige =
		fase === 'dicht' ? (await laadUitslagen(db)).filter((u) => u.id === gameSet.id) : [];
	return {
		gameSet,
		fase,
		tv,
		ingesteld,
		kamer,
		live,
		recap,
		ingrepen,
		activiteit,
		vorige,
		nakijken: nakijken ?? 0,
		/** Er kan maar een set tegelijk open staan. */
		andere: open?.[0] ?? null
	};
}) satisfies PageServerLoad;

/**
 * Wie de ingreep doet. Uit de ingelogde host-sessie, niet uit het formulier —
 * een client mag nooit kunnen kiezen wiens naam er in het log komt.
 *
 * Deze route valt onder de /admin-layoutguard, dus locals.user is hier gevuld.
 * De fallback bestaat alleen voor de dev-sessie zonder Supabase-login.
 */
function actorOf(locals: App.Locals): HostActor {
	return { id: locals.user?.id ?? null, email: locals.user?.email ?? null };
}

/** Het nummer waarmee een herhaald verzoek te herkennen is; zie Bijsturen.svelte. */
function verzoekId(fd: FormData): string | null {
	const id = fd.get('request_id');
	return typeof id === 'string' && id ? id.slice(0, 200) : null;
}

/** Extra tijd voor elk team dat nu met een challenge bezig is. */
async function tijdVoorAlle(
	db: Db,
	setId: string,
	seconds: number,
	reason: string,
	actor: HostActor,
	requestId: string | null
) {
	const { data: rijen } = await db
		.from('set_challenges')
		.select('challenge_id')
		.eq('set_id', setId);
	const { data: bezig } = await db
		.from('challenge_attempts')
		.select('team_id, challenge_id')
		.in(
			'challenge_id',
			(rijen ?? []).map((r) => r.challenge_id)
		)
		.is('ended_at', null);
	if (!bezig?.length) return fail(400, { error: 'Er is nu geen team met een challenge bezig.' });
	const uit = await Promise.all(
		bezig.map((b) =>
			grantExtraTime(db, {
				teamId: b.team_id,
				setId,
				challengeId: b.challenge_id,
				seconds,
				reason,
				actor,
				requestId: requestId && `${requestId}:${b.challenge_id}`
			})
		)
	);
	const mis = uit.filter((u) => !u.ok);
	if (mis.length === uit.length) return fail(400, { error: mis[0].ok ? '' : mis[0].error });
	const gelukt = uit.length - mis.length;
	return {
		success: true,
		message: `${gelukt} ${gelukt === 1 ? 'team kreeg' : 'teams kregen'} ${seconds} seconden erbij${mis.length ? `, bij ${mis.length} lukte het niet` : ''}.`
	};
}

// De instellingen zijn dezelfde als in Create, dus ook dezelfde acties.
export const actions = {
	...(set.actions as unknown as Actions),

	// ── Wachtkamer ────────────────────────────────────────────────────────────
	leegWachtkamer: async ({ params }) => {
		const db = createAdminClient();
		await db.from('players').update({ set_id: null, team_id: null }).eq('set_id', params.id);
		return { success: true };
	},

	movePlayer: async ({ request, params }) => {
		const db = createAdminClient();
		const formData = await request.formData();
		const player_id = formData.get('player_id') as string | null;
		const team_id = formData.get('team_id') as string | null;

		if (!player_id || !team_id) return fail(400, { error: 'Kies een team.' });

		// Verify player belongs to this set
		const { data: player } = await db
			.from('players')
			.select('set_id')
			.eq('id', player_id)
			.maybeSingle();

		if (player?.set_id !== params.id)
			return fail(403, { error: 'Deze speler zit niet meer in de wachtkamer.' });

		await db.from('players').update({ team_id }).eq('id', player_id);
		return { success: true };
	},

	// ── Tijdens het spel ──────────────────────────────────────────────────────
	/** Welk scherm de tv laat zien. Leeg is: de tv volgt het spel weer. */
	zetTv: async ({ request, params }) => {
		const db = createAdminClient();
		const scherm = String((await request.formData()).get('scherm') ?? '');
		const { data: gs } = await db
			.from('game_sets')
			.select('status, play_state')
			.eq('id', params.id)
			.maybeSingle();
		if (!gs) return fail(404, { error: 'Deze set bestaat niet meer.' });
		if (scherm && !SCHERMEN_VAN[faseVan(gs)].some((s) => s === scherm))
			return fail(400, { error: 'Dit scherm hoort niet bij dit moment.' });
		const { error } = await db
			.from('game_sets')
			.update({ tv_scherm: scherm || null })
			.eq('id', params.id);
		if (error) return fail(500, { error: 'De tv omzetten lukte niet.' });
		return { success: true };
	},

	/** Vijf minuten erbij op de speeltijd, door de start op te schuiven: de instelling blijft zo. */
	meerTijd: async ({ params }) => {
		const db = createAdminClient();
		const { data: gs } = await db
			.from('game_sets')
			.select('play_state, status, started_at, total_timer_seconds')
			.eq('id', params.id)
			.maybeSingle();
		if (gs?.status !== 'active' || gs.play_state !== 'playing' || !gs.started_at)
			return fail(400, { error: 'Het spel loopt niet.' });
		if (!gs.total_timer_seconds) return fail(400, { error: 'Dit spel heeft geen tijdslimiet.' });
		const { error } = await db
			.from('game_sets')
			.update({ started_at: new Date(new Date(gs.started_at).getTime() + 300_000).toISOString() })
			.eq('id', params.id)
			.eq('started_at', gs.started_at);
		if (error) return fail(500, { error: 'De tijd verlengen lukte niet.' });
		return { success: true };
	},

	toggleScoresHidden: async ({ params }) => {
		const db = createAdminClient();
		const { data: gs } = await db
			.from('game_sets')
			.select('scores_hidden')
			.eq('id', params.id)
			.maybeSingle();
		if (!gs) return fail(404, { error: 'Deze set bestaat niet meer.' });
		await db.from('game_sets').update({ scores_hidden: !gs.scores_hidden }).eq('id', params.id);
		return { success: true };
	},

	// ── Host-ingrepen ─────────────────────────────────────────────────────────
	//
	// Vier dunne wrappers om $lib/server/host-tools. De logica staat daar zodat
	// hij zonder database te controleren is (tests/bots/verify-host-tools.ts);
	// hier blijft alleen over wat een action moet doen: formulier lezen, de
	// ingelogde host als `actor` meegeven, en de uitkomst als bericht teruggeven.
	//
	// De reden is bij alle vier verplicht en wordt in host-tools afgedwongen, niet
	// hier — dan kan één van de vier hem niet stilletjes overslaan.

	adjustScore: async ({ request, locals, params }) => {
		const db = createAdminClient();
		const fd = await request.formData();
		const teamId = fd.get('team_id') as string;
		const setId = params.id;
		const delta = Number.parseInt(fd.get('delta') as string, 10);
		const reason = (fd.get('reason') as string) ?? '';
		if (!teamId) return fail(400, { error: 'Kies eerst een team.' });
		const { data: gs } = await db
			.from('game_sets')
			.select('play_state, recap_reveal_index')
			.eq('id', setId)
			.maybeSingle();
		if (gs?.play_state === 'recap' && gs.recap_reveal_index)
			return fail(400, { error: 'De onthulling is al begonnen, dus de stand ligt vast.' });

		const res = await adjustTeamScore(db, {
			teamId,
			setId,
			delta,
			reason,
			actor: actorOf(locals),
			requestId: verzoekId(fd)
		});
		if (!res.ok) return fail(400, { error: res.error });
		const teken = res.newScore - res.oldScore >= 0 ? '+' : '';
		return {
			success: true,
			message:
				`De score is nu ${res.newScore} (${teken}${res.newScore - res.oldScore})` +
				(res.clamped ? '. Lager dan 0 kan niet.' : '')
		};
	},

	grantPowerup: async ({ request, locals, params }) => {
		const db = createAdminClient();
		const fd = await request.formData();
		const teamId = fd.get('team_id') as string;
		const setId = params.id;
		const typeId = fd.get('powerup_type_id') as string;
		const reason = (fd.get('reason') as string) ?? '';
		if (!teamId || !typeId) return fail(400, { error: 'Kies een team en een powerup.' });

		const res = await grantPowerup(db, {
			teamId,
			setId,
			typeId,
			reason,
			actor: actorOf(locals),
			requestId: verzoekId(fd)
		});
		if (!res.ok) return fail(400, { error: res.error });
		return {
			success: true,
			message:
				res.gedrag === 'in_voorraad'
					? 'Powerup staat in de voorraad van het team.'
					: res.activated
						? 'Powerup is direct afgegaan.'
						: 'Powerup gegeven, maar hij ging niet af. Kijk bij Activiteit.'
		};
	},

	grantExtraTime: async ({ request, locals, params }) => {
		const db = createAdminClient();
		const fd = await request.formData();
		const teamId = fd.get('team_id') as string;
		const setId = params.id;
		const challengeId = fd.get('challenge_id') as string;
		const seconds = Number.parseInt(fd.get('seconds') as string, 10);
		const reason = (fd.get('reason') as string) ?? '';
		if (teamId === 'alle')
			return tijdVoorAlle(db, setId, seconds, reason, actorOf(locals), verzoekId(fd));
		if (!teamId || !challengeId) return fail(400, { error: 'Kies een team en een challenge.' });

		const res = await grantExtraTime(db, {
			teamId,
			setId,
			challengeId,
			seconds,
			reason,
			actor: actorOf(locals),
			requestId: verzoekId(fd)
		});
		if (!res.ok) return fail(400, { error: res.error });
		return {
			success: true,
			message: `${res.seconds} seconden erbij op de telefoons van het team.`
		};
	},

	resetTeamAttempt: async ({ request, locals, params }) => {
		const db = createAdminClient();
		const fd = await request.formData();
		const teamId = fd.get('team_id') as string;
		const setId = params.id;
		const challengeId = fd.get('challenge_id') as string;
		const reason = (fd.get('reason') as string) ?? '';
		if (!teamId || !challengeId) return fail(400, { error: 'Kies een team en een challenge.' });

		const res = await resetTeamChallenge(db, {
			teamId,
			setId,
			challengeId,
			reason,
			actor: actorOf(locals)
		});
		if (!res.ok) return fail(400, { error: res.error });
		return {
			success: true,
			message:
				`Teruggezet. Er zijn ${res.pointsDeducted} punten af, de score is nu ${res.newScore}` +
				(res.powerupsRevoked > 0
					? `, en ${res.powerupsRevoked} ongebruikte powerup${res.powerupsRevoked === 1 ? ' is' : 's zijn'} weg`
					: '') +
				'.'
		};
	},

	// Battle mode (stuk 2): the host's absentee fallback. The auto-hook in
	// scoreAndPersistSubmission only resolves once EVERY set-team has an ended
	// attempt — a team that never scanned the challenge blocks it on purpose. This
	// is the real, host-auth-gated production action (this route is under the
	// /admin layout guard) calling the SAME resolveBattle the auto-hook and the
	// dev-only /api/dev/battle-resolve harness endpoint both use — one engine,
	// three callers.
	resolveBattleNow: async ({ request, params }) => {
		const db = createAdminClient();
		const data = await request.formData();
		const setId = params.id;
		const challengeId = data.get('challenge_id') as string | null;
		if (!challengeId) return fail(400, { error: 'Kies een challenge.' });

		const { data: ch } = await db
			.from('challenges')
			.select('points_config')
			.eq('id', challengeId)
			.maybeSingle();
		const { enabled } = parseBattleConfig(ch?.points_config);
		if (!enabled) return fail(400, { error: 'Dit is geen battle.' });

		const { data: sc } = await db
			.from('set_challenges')
			.select('battle_resolved_at')
			.eq('set_id', setId)
			.eq('challenge_id', challengeId)
			.maybeSingle();
		if ((sc as { battle_resolved_at?: string | null } | null)?.battle_resolved_at) {
			return fail(400, { error: 'Deze battle is al beslecht.' });
		}

		const { count } = await db
			.from('submissions')
			.select('*', { count: 'exact', head: true })
			.eq('challenge_id', challengeId);
		if (!count)
			return fail(400, { error: 'Er is nog niets ingeleverd, dus er valt niets te beslechten.' });

		const result = await resolveBattle(db, setId, challengeId);
		if (!result.resolved) return fail(409, { error: 'Deze battle is al beslecht.' });
		return { success: true, message: 'De battle is beslecht.' };
	},

	// ── Recap ─────────────────────────────────────────────────────────────────
	// Reveal the next thing: a battle while in the battle_reveal phase, otherwise
	// the next team (lowest unranked).
	reveal: async ({ params }) => {
		const db = createAdminClient();

		const { data: gameSet } = await db
			.from('game_sets')
			.select(
				'id, status, team_count, recap_ranking, recap_reveal_index, recap_state, battle_reveal_index'
			)
			.eq('id', params.id)
			.maybeSingle();

		if (!gameSet || !gameSet.recap_state)
			return fail(400, { error: 'De recap is nog niet begonnen.' });

		// ── Battle reveal phase (stuk 3b) ───────────────────────────────────────
		// Handled entirely before the team cascade and always early-returns, so the
		// team-reveal logic below (and every recap_reveal_index site that reads it)
		// is reached only once this phase has handed over — untouched by battles.
		if (gameSet.recap_state === 'battle_reveal') {
			const battles = await getRevealableBattles(db, params.id);
			const step = planBattleReveal(gameSet.battle_reveal_index ?? 0, battles.length);

			if (step.kind === 'battle') {
				// Still battles to show: advance the battle counter, hold the phase.
				await db
					.from('game_sets')
					.update({ battle_reveal_index: step.battleRevealIndex })
					.eq('id', params.id);
				return {
					success: true,
					revealedBattleIndex: step.battleRevealIndex - 1,
					battlesTotal: battles.length
				};
			}

			// The click after the last battle: hand over to the team cascade.
			// recap_reveal_index is deliberately NOT written here — it is already 0
			// and the existing cascade must start from exactly where it always did.
			await db.from('game_sets').update({ recap_state: 'revealing' }).eq('id', params.id);
			return { success: true, phase: 'revealing' };
		}

		// Staat de volgorde nog niet vast, dan nu: de laatste plek eerst.
		let ranking = (gameSet.recap_ranking ?? []) as string[];
		if (ranking.length === 0) ranking = (await laadRecap(db, gameSet)).rankedTeams.map((t) => t.id);

		const newIndex = (gameSet.recap_reveal_index ?? 0) + 1;
		if (newIndex > ranking.length) return fail(400, { error: 'Alle teams zijn al onthuld.' });

		// The last team's reveal ends the recap — planTeamRevealState makes the dead
		// 'complete' state real (see its docstring: the player surfaces already read
		// it, nothing ever wrote it). Takes the already-computed newIndex, so the
		// index arithmetic above is untouched.
		const nextState = planTeamRevealState(newIndex, ranking.length);

		await db
			.from('game_sets')
			.update({
				recap_ranking: ranking as never,
				recap_reveal_index: newIndex,
				recap_state: nextState
			})
			.eq('id', params.id);

		return { success: true, revealedIndex: newIndex - 1, complete: nextState === 'complete' };
	},

	/** De avond afsluiten: de eindstand bewaren zoals het podium hem liet zien, en de set dichtdoen. */
	endAndReset: async ({ params }) => {
		const db = createAdminClient();
		const setId = params.id;

		// Crown/powerup hygiene via the shared helper — a finished set must not
		// leak crown or powerup state into its next activation. Scores and
		// submissions are deliberately preserved (the thanks page reads them).
		const { data: gs } = await db
			.from('game_sets')
			.select('id, team_count, play_state')
			.eq('id', setId)
			.maybeSingle();
		if (gs?.play_state !== 'recap') return fail(400, { error: 'De recap is nog niet begonnen.' });
		const { rankedTeams } = await laadRecap(db, gs);
		const stand = await standOmTeBewaren(db, setId);
		const errors = await clearCrownAndPowerups(
			db,
			setId,
			rankedTeams.map((t) => t.id),
			'endAndReset'
		);
		if (errors.length > 0) return fail(500, { error: `Afronden lukte niet: ${errors.join('; ')}` });

		await Promise.all([
			db.from('players').update({ set_id: null, team_id: null }).eq('set_id', setId),
			db
				.from('game_sets')
				.update({
					status: 'inactive',
					play_state: 'joining',
					started_at: null,
					tv_scherm: null,
					...(stand.length ? { last_results: stand as never } : {}),
					// 'pending' / [] — NULL here violates the CHECK constraints
					// (see CLAUDE.md reset-SQL note); the old null values were a bug.
					recap_state: 'pending',
					recap_ranking: [] as never,
					recap_reveal_index: 0,
					battle_reveal_index: 0,
					assignment_slots: [] as never,
					assignment_index: 0
				})
				.eq('id', setId)
		]);

		redirect(303, '/admin/play');
	}
} satisfies Actions;
