import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/**
 * Dev-only. Zonder parameters: een klikbare lokale demo van de beurtflow
 * (staat in het geheugen van de pagina, $lib/familie/demo-engine). Met
 * ?team=…&scherm=console|gereisd|blut|doorgeven|tv: vaste schermen voor
 * scripts/shoot-familie.mjs. Geen database, geen acties, niet in productie.
 */
export const load: PageServerLoad = async () => {
	if (!import.meta.env.DEV) error(404, 'Not found');
	return {};
};
