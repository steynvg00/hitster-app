import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireHost, isUuid } from '$lib/server/familie/access';
import { familieAdmin } from '$lib/server/familie/db';
import { createGame, listGames, startGame } from '$lib/server/familie/turns';
import { REASON_TEXT, TEAM_SLUGS, type TeamSlug } from '$lib/familie/types';

/**
 * Spelleider: spel aanmaken (vier teams met captain), starten, en de links
 * naar console (met koppelcode) en TV.
 */
export const load: PageServerLoad = async ({ locals, url }) => {
	await requireHost(locals);
	try {
		const games = await listGames(familieAdmin());
		return { games, origin: url.origin, setupError: null as string | null };
	} catch (e) {
		// Meestal: migratie 0083 is nog niet gedraaid.
		return { games: [], origin: url.origin, setupError: String((e as Error).message ?? e) };
	}
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		await requireHost(locals);
		const form = await request.formData();
		const captains: Partial<Record<TeamSlug, string>> = {};
		for (const slug of TEAM_SLUGS) captains[slug] = String(form.get(`captain_${slug}`) ?? '');
		const r = await createGame(familieAdmin(), {
			name: String(form.get('name') ?? ''),
			captains,
			createdBy: locals.user?.id ?? null
		});
		if (!r.ok) return fail(400, { message: REASON_TEXT[r.reason], detail: r.detail ?? null });
		return { created: r.gameId ?? null };
	},

	start: async ({ request, locals }) => {
		await requireHost(locals);
		const gameId = String((await request.formData()).get('game_id') ?? '');
		if (!isUuid(gameId)) return fail(400, { message: REASON_TEXT.bad_input, detail: null });
		const r = await startGame(familieAdmin(), gameId);
		if (!r.ok) return fail(409, { message: REASON_TEXT[r.reason], detail: r.detail ?? null });
		return { started: gameId };
	}
};
