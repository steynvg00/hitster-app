// Het dashboard van vóór de nieuwe console, met zijn zeven thema's. Zelfde gegevens en acties als Start.
import { createAdminClient } from '$lib/server/supabase';
import * as start from '../+page.server';
import type { PageServerLoad, PageServerLoadEvent } from './$types';

export const load = (async (event: PageServerLoadEvent) => {
	const db = createAdminClient();
	const [basis, { data: recentActivity }, { data: teams }] = await Promise.all([
		start.load(event as never) as Promise<Exclude<Awaited<ReturnType<typeof start.load>>, void>>,
		db.from('activity_log').select('*').order('created_at', { ascending: false }).limit(10),
		db.from('teams').select('id, display_name, color')
	]);
	return { ...basis, recentActivity: recentActivity ?? [], teams: teams ?? [] };
}) satisfies PageServerLoad;
export const actions = start.actions;
