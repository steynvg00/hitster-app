import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { builderAdmin } from '$lib/server/builder/db';
import { isUuid, type RpcClient } from '$lib/server/builder/rpc';
import { loadGame } from '$lib/server/builder/kern';
import { applySpin, restAngleOf, spinWheel, type SpinReason } from '$lib/server/builder/spins';
import { setupFor } from '$lib/builder/registry';

/**
 * Het rad, bediend door de host (ingelogd). De server kiest de uitslag; de
 * pagina krijgt de raderen uit de opzet van het spel, de rusthoeken en het
 * team dat nu aan de beurt is (snapshot.beurt).
 *
 * ?rad=<id> kiest het rad (later doet het bord dat). ?test=1 toont tabs.
 */
async function game(db: RpcClient, gameId: string, user: { id: string } | null | undefined) {
	if (!isUuid(gameId)) error(404, 'Spel niet gevonden');
	if (!user) redirect(303, '/admin/login');
	let state;
	try {
		state = await loadGame(db, user.id, gameId);
	} catch (e) {
		console.error('[builder] rad', e instanceof Error ? e.message : '');
		error(503, 'Het rad is niet bereikbaar (zijn migraties 0083 en 0084 gedraaid?).');
	}
	if (!state) error(404, 'Spel niet gevonden');
	const setup = setupFor(state.game);
	if (!setup || !Object.keys(setup.raderen).length) error(404, 'Dit spel heeft geen rad.');
	const beurt = state.game.snapshot?.beurt;
	const team = state.teams.find((t) => t.id === beurt) ?? null;
	return { state, setup, team };
}

export const load: PageServerLoad = async ({ params, url, locals }) => {
	const db = builderAdmin();
	const { setup, team } = await game(db, params.gameId, locals.user);
	const raderen = Object.values(setup.raderen);
	const want = url.searchParams.get('rad') ?? '';
	const wheelId = setup.raderen[want] ? want : raderen[0].id;
	const rest: Record<string, number> = {};
	for (const w of raderen) rest[w.id] = await restAngleOf(db, params.gameId, w.id);
	return {
		gameId: params.gameId,
		setupId: setup.id,
		themeId: setup.themeId,
		wheelId,
		rest,
		allowPick: url.searchParams.get('test') === '1',
		team: team && { id: team.id, name: team.name }
	};
};

const MESSAGE: Record<SpinReason, string> = {
	busy: 'Het rad draait nog. Even wachten.',
	stale: 'Er draaide net iemand anders. Probeer het nog eens.',
	not_found: 'Het spel loopt niet (meer).',
	bad_input: 'Dat ging mis. Probeer het nog eens.',
	db_error: 'Draaien lukte niet. Probeer het nog eens.'
};

export const actions: Actions = {
	spin: async ({ params, locals, request }) => {
		const db = builderAdmin();
		const { setup, team } = await game(db, params.gameId, locals.user);
		const form = await request.formData();
		const wheel = setup.raderen[String(form.get('wheel') ?? '')];
		if (!wheel) return fail(400, { message: 'Onbekend rad.' });
		// Het team komt van de server (wie nu aan de beurt is), nooit uit het formulier.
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

	apply: async ({ params, locals, request }) => {
		const db = builderAdmin();
		const { setup } = await game(db, params.gameId, locals.user);
		const form = await request.formData();
		const id = String(form.get('spin_id') ?? '');
		if (!isUuid(id)) return fail(400, { message: 'Onbekende draai.' });
		// De effecten (munten, stappen, wissels) komen met de spelregels van het
		// speltype. Tot dan wordt de draai alleen als toegepast gemarkeerd.
		const r = await applySpin(db, id, setup.raderen, {}, params.gameId);
		if (!r.ok)
			return fail(r.reason === 'db_error' ? 500 : 404, { message: 'Toepassen lukte niet.' });
		return { applied: r.first };
	}
};
