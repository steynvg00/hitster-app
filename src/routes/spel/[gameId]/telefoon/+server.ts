import { error, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isUuid } from '$lib/server/builder/rpc';
import { miniLink } from '$lib/winterberg/gegevens';

/** Korte link voor telefoons die meedoen aan een minigame. */
export const GET: RequestHandler = ({ params, url }) => {
	if (!isUuid(params.gameId)) error(404, 'Dit spel bestaat niet');
	redirect(302, miniLink(params.gameId, 'telefoon', url.searchParams.has('test')));
};
