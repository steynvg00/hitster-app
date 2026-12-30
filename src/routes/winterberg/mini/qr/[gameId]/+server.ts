import { error } from '@sveltejs/kit';
import { renderSVG } from 'uqr';
import type { RequestHandler } from './$types';
import { isUuid } from '$lib/server/builder/rpc';

/** De QR-code op het grote scherm: telefoons doen hiermee mee aan de minigame. */
export const GET: RequestHandler = ({ params, url }) => {
	if (!isUuid(params.gameId)) error(404, 'Dit spel bestaat niet');
	return new Response(renderSVG(`${url.origin}/spel/${params.gameId}/telefoon`), {
		headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=3600' }
	});
};
