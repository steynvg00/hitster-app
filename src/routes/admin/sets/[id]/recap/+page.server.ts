import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Oude link: het hele spel staat nu op een pagina in Play.
export const load: PageServerLoad = ({ params }) => redirect(302, `/admin/play/${params.id}`);
