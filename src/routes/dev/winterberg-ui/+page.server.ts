import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/**
 * Dev-only UI-mockups voor de Winterberg-skin (iPad-challenge + TV-spelbord).
 * Bestaat niet in productie — zelfde posture als /dev/winterberg en
 * /dev/design-system. Geen database: vaste fixture-data, geen spellogica.
 */
export const load: PageServerLoad = async () => {
	if (!import.meta.env.DEV) error(404, 'Not found');
	return {};
};
