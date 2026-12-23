import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { familieAdmin } from '$lib/server/familie/db';
import { isUuid, requireConsole } from '$lib/server/familie/access';
import { loadConsoleState } from '$lib/server/familie/turns';
import { applySpin, restAngleOf, spinWheel, type SpinReason } from '$lib/server/builder/spins';
import { FAMILIE_SETUP } from '$lib/builder/registry';

/**
 * Het rad op de team-iPad. De server kiest de uitslag; de pagina krijgt de
 * configs van de raderen, de rusthoeken en het team dat nu aan de beurt is.
 *
 * ?rad=gewoon|groen|goud kiest het rad (later doet het bord dat: de tegel
 * waarop het team landt). ?test=1 toont tabs om te wisselen.
 */
export const load: PageServerLoad = async ({ params, url, cookies, locals }) => {
	if (!isUuid(params.gameId)) error(404, 'Spel niet gevonden');
	await requireConsole(locals, cookies, params.gameId);
	const db = familieAdmin();
	const raderen = Object.values(FAMILIE_SETUP.raderen);
	const want = url.searchParams.get('rad') ?? 'gewoon';
	const wheelId = FAMILIE_SETUP.raderen[want] ? want : raderen[0].id;

	let state;
	const rest: Record<string, number> = {};
	try {
		state = await loadConsoleState(db, params.gameId);
		for (const w of raderen) rest[w.id] = await restAngleOf(db, params.gameId, w.id);
	} catch (e) {
		console.error('[builder] rad', e);
		error(503, 'Het rad is niet bereikbaar (is migratie 0086 gedraaid?).');
	}
	if (!state) error(404, 'Spel niet gevonden');
	const team = state.teams.find((t) => t.id === state.game.current_team_id) ?? null;

	return {
		gameId: params.gameId,
		themeId: FAMILIE_SETUP.themeId,
		wheelId,
		rest,
		allowPick: url.searchParams.get('test') === '1',
		team: team && { id: team.id, name: team.name }
	};
};

const MESSAGE: Record<SpinReason, string> = {
	busy: 'Het rad draait nog. Even wachten.',
	stale: 'Er draaide net iemand anders. Probeer het nog eens.',
	not_found: 'Spel niet gevonden.',
	bad_input: 'Dat ging mis. Probeer het nog eens.',
	db_error: 'Draaien lukte niet. Probeer het nog eens.'
};

export const actions: Actions = {
	spin: async ({ params, cookies, locals, request }) => {
		if (!isUuid(params.gameId)) error(404, 'Spel niet gevonden');
		await requireConsole(locals, cookies, params.gameId);
		const form = await request.formData();
		const wheel = FAMILIE_SETUP.raderen[String(form.get('wheel') ?? '')];
		if (!wheel) return fail(400, { message: 'Onbekend rad.' });
		const db = familieAdmin();
		// Het team komt van de server (wie nu aan de beurt is), nooit uit het formulier.
		const state = await loadConsoleState(db, params.gameId).catch(() => null);
		const team = state?.teams.find((t) => t.id === state.game.current_team_id) ?? null;
		const r = await spinWheel(db, {
			gameId: params.gameId,
			wheel,
			teamId: team?.id ?? null,
			teamLabel: team?.name ?? null,
			power: Number(form.get('power'))
		});
		if (!r.ok) return fail(r.reason === 'busy' ? 409 : 500, { message: MESSAGE[r.reason] });
		return { spin: r.spin };
	},

	apply: async ({ params, cookies, locals, request }) => {
		if (!isUuid(params.gameId)) error(404, 'Spel niet gevonden');
		await requireConsole(locals, cookies, params.gameId);
		const form = await request.formData();
		const id = String(form.get('spin_id') ?? '');
		if (!isUuid(id)) return fail(400, { message: 'Onbekende draai.' });
		// De effecten (munten, stappen, wissels) komen met de Winterberg-spelregels.
		// Tot dan wordt de draai alleen als toegepast gemarkeerd.
		const r = await applySpin(familieAdmin(), id, FAMILIE_SETUP.raderen, {});
		if (!r.ok) return fail(r.reason === 'db_error' ? 500 : 404, { message: 'Toepassen lukte niet.' });
		return { applied: r.first };
	}
};
