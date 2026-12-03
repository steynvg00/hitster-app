/**
 * Familie-editie · wie mag wat.
 *
 *   spelleider   ingelogde host op de whitelist (zelfde regel als /admin)
 *   console      de iPad die aan DIT spel gekoppeld is (cookie), of de spelleider
 *   tv           iedereen, maar alleen via familie_tv_state()
 */
import { error, redirect } from '@sveltejs/kit';
import type { Cookies } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { isWhitelisted, ensureWhitelisted } from '$lib/server/whitelist';
import { consoleGameId } from './device';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(v: string): boolean {
	return UUID.test(v);
}

export async function isHost(locals: App.Locals): Promise<boolean> {
	const email = locals.user?.email;
	if (!email) return false;
	if (dev) await ensureWhitelisted(email);
	return (await isWhitelisted(email)).allowed;
}

/** Voor de spelleider-pagina: inloggen en whitelist, net als /admin. */
export async function requireHost(locals: App.Locals): Promise<void> {
	if (!locals.user) redirect(302, '/admin/login');
	if (!(await isHost(locals))) redirect(303, '/admin/access-denied');
}

/** Voor de console en zijn acties. */
export async function requireConsole(
	locals: App.Locals,
	cookies: Cookies,
	gameId: string
): Promise<void> {
	if (consoleGameId(cookies) === gameId) return;
	if (await isHost(locals)) return;
	error(403, 'Deze iPad is niet aan dit spel gekoppeld. Open de koppellink van de spelleider.');
}
