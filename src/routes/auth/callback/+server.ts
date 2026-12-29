import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createPublicClient } from '$lib/server/supabase';
import { KNAL_COOKIE } from '$lib/inlog3d/roulatie';

export const GET: RequestHandler = async ({ url, cookies }) => {
	const code = url.searchParams.get('code');
	if (code) {
		const supabase = createPublicClient(cookies);
		const { error } = await supabase.auth.exchangeCodeForSession(code);
		// Net ingelogd: het dashboard opent één keer met de ontploffing van het logo.
		if (!error) cookies.set(KNAL_COOKIE, '1', { path: '/', maxAge: 60, httpOnly: false });
	}
	redirect(303, '/admin');
};
