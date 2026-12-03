/**
 * Familie-editie · welke iPad mag de console van welk spel bedienen.
 *
 * De iPad is niet ingelogd: de spelleider opent op de iPad één keer de
 * koppellink (/familie/{id}/console?code=XXXXXX, code uit familie_games). Daarna
 * draagt de iPad een ondertekende cookie met het spel-id. Zelfde HMAC-aanpak
 * als hitster_team ($lib/server/team.ts), maar een eigen cookie: de
 * familie-editie raakt de M!XUP-sessies niet.
 */
import { createHmac, timingSafeEqual } from 'crypto';
import { COOKIE_SECRET } from '$env/static/private';
import type { Cookies } from '@sveltejs/kit';

const COOKIE_NAME = 'familie_console';
const MAX_AGE = 60 * 60 * 24 * 3; // een weekend

function mac(payload: string): string {
	return createHmac('sha256', COOKIE_SECRET).update(`familie:${payload}`).digest('base64url');
}

export function setConsoleCookie(cookies: Cookies, gameId: string): void {
	const payload = `${gameId}.${Date.now()}`;
	cookies.set(COOKIE_NAME, `${payload}.${mac(payload)}`, {
		path: '/familie',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: MAX_AGE,
		secure: process.env.NODE_ENV === 'production'
	});
}

/** Het spel-id waaraan deze iPad gekoppeld is, of null. */
export function consoleGameId(cookies: Cookies): string | null {
	const raw = cookies.get(COOKIE_NAME);
	if (!raw) return null;
	const i = raw.lastIndexOf('.');
	if (i === -1) return null;
	const payload = raw.slice(0, i);
	const given = Buffer.from(raw.slice(i + 1));
	const want = Buffer.from(mac(payload));
	if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
	const j = payload.lastIndexOf('.');
	return j === -1 ? null : payload.slice(0, j);
}

/** Codes vergelijken zonder tijdslek, hoofdletterongevoelig. */
export function codeMatches(given: string | null, expected: string): boolean {
	if (!given) return false;
	const a = Buffer.from(given.trim().toUpperCase());
	const b = Buffer.from(expected.toUpperCase());
	return a.length === b.length && timingSafeEqual(a, b);
}
