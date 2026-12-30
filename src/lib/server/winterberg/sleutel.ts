/**
 * Toegang tot het spelbord. De iPad van de teams heeft geen login: die opent een link met een
 * sleutel, en houdt daarna een koekje. De sleutel is een handtekening over het spel, dus er staat
 * niets extra's in de database en hij is niet te raden.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { builderAdmin, builderSecret } from '$lib/server/builder/db';
import { loadGame } from '$lib/server/builder/kern';
import { isUuid } from '$lib/server/builder/rpc';

const DAGEN = 30;
const koekje = (gameId: string) => `wb_bord_${gameId}`;

export const bordSleutel = (gameId: string) =>
	createHmac('sha256', builderSecret())
		.update(`winterberg-bord.${gameId.toLowerCase()}`)
		.digest('base64url');

export function sleutelKlopt(gameId: string, sleutel: string | null | undefined): boolean {
	const a = Buffer.from(bordSleutel(gameId));
	const b = Buffer.from(sleutel ?? '');
	return a.length === b.length && timingSafeEqual(a, b);
}

export function zetBordKoekje(cookies: Cookies, gameId: string) {
	cookies.set(koekje(gameId), bordSleutel(gameId), {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: 60 * 60 * 24 * DAGEN,
		secure: process.env.NODE_ENV === 'production'
	});
}

/** Mag dit toestel bij het bord? Met het koekje, of als ingelogde host van dit spel. */
export async function magBord(
	cookies: Cookies,
	locals: App.Locals,
	gameId: string
): Promise<boolean> {
	if (!isUuid(gameId)) return false;
	if (sleutelKlopt(gameId, cookies.get(koekje(gameId)))) return true;
	return !!locals.user && !!(await loadGame(builderAdmin(), locals.user.id, gameId));
}
