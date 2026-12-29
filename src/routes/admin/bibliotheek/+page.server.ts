import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { BIBLIOTHEEK } from '$lib/console/nav';

// De bibliotheek bestaat uit tabbladen, en opent op het eerste.
export const load: PageServerLoad = () => redirect(307, BIBLIOTHEEK[0].href);
