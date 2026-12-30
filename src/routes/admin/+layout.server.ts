import { redirect } from '@sveltejs/kit';
import { dev } from '$app/environment';
import type { LayoutServerLoad } from './$types';
import { KNAL_COOKIE } from '$lib/inlog3d/roulatie';
import { hostProfiel } from '$lib/server/host-profiel';
import { builderAdmin } from '$lib/server/builder/db';
import { listGames } from '$lib/server/builder/kern';
import { createAdminClient } from '$lib/server/supabase';
import { bootstrapSuperAdmins, isWhitelisted, ensureWhitelisted } from '$lib/server/whitelist';

export const load: LayoutServerLoad = async ({ locals, url, cookies }) => {
	// These pages handle their own auth display — skip the guard to avoid redirect loops
	if (url.pathname === '/admin/login' || url.pathname.startsWith('/admin/access-denied')) {
		return {};
	}

	if (!locals.user) {
		redirect(302, '/admin/login');
	}

	await bootstrapSuperAdmins();

	// In dev mode, auto-whitelist the signed-in user so the dev login UX is
	// seamless. ignoreDuplicates: true means existing rows keep their state.
	// This block is tree-shaken out of production builds by Vite.
	if (dev && locals.user?.email) {
		await ensureWhitelisted(locals.user.email);
	}

	const { allowed, isSuperAdmin } = await isWhitelisted(locals.user.email!);
	if (!allowed) {
		redirect(303, '/admin/access-denied');
	}

	// Gezet door /auth/callback; geldt voor precies één keer openen.
	const knal = cookies.get(KNAL_COOKIE) === '1';
	if (knal) cookies.delete(KNAL_COOKIE, { path: '/' });

	// Voor het groene stipje bij Play.
	const [{ count: actief }, hunts] = await Promise.all([
		createAdminClient()
			.from('game_sets')
			.select('id', { count: 'exact', head: true })
			.eq('status', 'active'),
		listGames(builderAdmin(), locals.user.id).catch(() => [])
	]);

	return {
		user: locals.user,
		profiel: hostProfiel(locals.user),
		spelLoopt: (actief ?? 0) > 0 || hunts.some((g) => g.phase === 'bezig'),
		isSuperAdmin,
		knal
	};
};
