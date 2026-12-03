import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// /familie heeft (nog) geen eigen startpagina: de spelleider begint hier.
export const load: PageServerLoad = async () => {
	redirect(303, '/familie/spelleider');
};
