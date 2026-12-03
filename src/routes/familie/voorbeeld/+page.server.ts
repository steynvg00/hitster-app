import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/**
 * Dev-only voorbeeld van console, doorgeefscherm en TV met vaste data — voor
 * screenshots zolang migratie 0083 nog niet in Supabase staat. Gebruikt
 * dezelfde componenten als de echte routes; geen database, geen acties.
 *
 *   /familie/voorbeeld?team=kahler-asten|bremberg|surenberg|poppenberg
 *                     &scherm=console|gereisd|blut|doorgeven|tv
 */
export const load: PageServerLoad = async () => {
	if (!import.meta.env.DEV) error(404, 'Not found');
	return {};
};
