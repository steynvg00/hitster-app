import { error, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isUuid } from '$lib/server/builder/rpc';
import { magBord, sleutelKlopt, zetBordKoekje } from '$lib/server/winterberg/sleutel';

/** De link voor de iPad van de teams. De sleutel gaat in een koekje, zodat hij niet in beeld blijft. */
export const GET: RequestHandler = async ({ params, url, cookies, locals }) => {
	const { gameId } = params;
	if (!isUuid(gameId)) error(404, 'Dit spel bestaat niet');
	if (sleutelKlopt(gameId, url.searchParams.get('sleutel'))) zetBordKoekje(cookies, gameId);
	else if (!(await magBord(cookies, locals, gameId)))
		error(403, 'Deze link werkt niet. Vraag de spelleider om de link naar het bord.');
	redirect(303, `/winterberg/leeft/${gameId}`);
};
