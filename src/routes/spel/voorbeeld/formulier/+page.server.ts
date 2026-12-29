import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Dev-only: het intakeformulier met alle 28 veldtypes, zonder database. */
export const load: PageServerLoad = async () => {
	if (!import.meta.env.DEV) error(404, 'Not found');
	return {};
};
