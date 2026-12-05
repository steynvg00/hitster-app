import { fail } from '@sveltejs/kit';
import { dev } from '$app/environment';
import type { Actions, PageServerLoad } from './$types';
import { requireHost, isUuid } from '$lib/server/familie/access';
import { familieAdmin } from '$lib/server/familie/db';
import { createGame, listGames, startGame } from '$lib/server/familie/turns';
import {
	peopleCounts,
	seedDevPeople,
	settleExpired,
	setupFamily
} from '$lib/server/familie/challenges';
import { formOverview, type FormStatus } from '$lib/server/familie/forms';
import { REASON_TEXT, TEAM_SLUGS, type TeamSlug } from '$lib/familie/types';

/**
 * Spelleider: spel aanmaken (vier teams met captain), familie en formulier-
 * links aanmaken, formulieren sluiten = starten, en de links naar console
 * (met koppelcode) en TV.
 *
 * Van de formulieren ziet de spelleider alleen ingevuld ja/nee en de link
 * (formOverview). Nooit een antwoord, ook niet zijn eigen.
 */
export const load: PageServerLoad = async ({ locals, url }) => {
	await requireHost(locals);
	const db = familieAdmin();
	let games;
	try {
		games = await listGames(db);
	} catch (e) {
		// Meestal: migratie 0083 is nog niet gedraaid.
		return {
			games: [],
			people: {} as Record<string, number>,
			forms: {} as Record<string, FormStatus[]>,
			formsError: null as string | null,
			origin: url.origin,
			setupError: String((e as Error).message ?? e),
			challengeError: null as string | null,
			canSeed: dev
		};
	}
	// Challenges (0084): verlopen challenges afronden en tellen wie er is.
	let people: Record<string, number> = {};
	let challengeError: string | null = null;
	try {
		const running = games.filter((g) => g.game.status === 'running');
		const settled = await Promise.all(running.map((g) => settleExpired(db, g.game.id)));
		if (settled.some(Boolean)) games = await listGames(db);
		people = await peopleCounts(
			db,
			games.map((g) => g.game.id)
		);
	} catch (e) {
		challengeError = String((e as Error).message ?? e);
	}
	// Formulieren (0085): alleen ingevuld ja/nee en de link.
	const forms: Record<string, FormStatus[]> = {};
	let formsError: string | null = null;
	try {
		for (const g of games) forms[g.game.id] = await formOverview(db, g.game.id);
	} catch (e) {
		formsError = String((e as Error).message ?? e);
	}
	return {
		games,
		people,
		forms,
		formsError,
		origin: url.origin,
		setupError: null,
		challengeError,
		canSeed: dev
	};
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

	/** De 15 personen en hun formulierlinks aanmaken (zonder feiten). Eén keer. */
	setupFamily: async ({ request, locals }) => {
		await requireHost(locals);
		const gameId = String((await request.formData()).get('game_id') ?? '');
		if (!isUuid(gameId)) return fail(400, { message: REASON_TEXT.bad_input, detail: null });
		const r = await setupFamily(familieAdmin(), gameId);
		if (!r.ok) return fail(409, { message: REASON_TEXT[r.reason], detail: r.detail ?? null });
		return { family: gameId };
	},

	/** Alleen in dev: de 15 namen met PLACEHOLDER-foto's en -zinnen inladen. */
	seedPeople: async ({ request, locals }) => {
		await requireHost(locals);
		if (!dev) return fail(403, { message: 'Alleen in ontwikkeling.', detail: null });
		const gameId = String((await request.formData()).get('game_id') ?? '');
		if (!isUuid(gameId)) return fail(400, { message: REASON_TEXT.bad_input, detail: null });
		const r = await seedDevPeople(familieAdmin(), gameId);
		if (!r.ok) return fail(409, { message: REASON_TEXT[r.reason], detail: r.detail ?? null });
		return { seeded: gameId };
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
