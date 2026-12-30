import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Dev-only: het rad op iPad en TV naast elkaar, zonder database. */
export const load: PageServerLoad = async () => {
	if (!import.meta.env.DEV) error(404, 'Not found');
	return {};
};
