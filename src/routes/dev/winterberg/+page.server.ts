import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/**
 * Dev-only stijlmockups voor de Winterberg-skin. Bestaat niet in productie —
 * zelfde posture als /dev/design-system, /api/dev/state en DevNav.svelte.
 * Geen database: alle schermen draaien op vaste fixture-data.
 */
export const load: PageServerLoad = async () => {
	if (!import.meta.env.DEV) error(404, 'Not found');
	return {};
};
