import { redirect } from '@sveltejs/kit';
import type { PageServerLoad, PageServerLoadEvent } from './$types';
import type { PageData as PodiumData } from '../podium/$types';
import { createAdminClient } from '$lib/server/supabase';
import { laadTv } from '$lib/server/tv-stand';
import { faseVan } from '$lib/console/tv';
import * as podium from '../podium/+page.server';

// De tv: een link die je een keer opent en die daarna vanzelf met het spel meeloopt.
export const load = (async (event: PageServerLoadEvent) => {
	event.depends('tv:stand');
	const db = createAdminClient();
	const { data: set } = await db
		.from('game_sets')
		.select('*')
		.eq('id', event.params.id)
		.maybeSingle();
	if (!set) redirect(302, '/');
	const recap = faseVan(set) === 'recap';
	const [tv, ceremonie] = await Promise.all([
		laadTv(db, set),
		recap ? (podium.load(event as never) as Promise<PodiumData>) : null
	]);
	return { tv, ceremonie };
}) satisfies PageServerLoad;
