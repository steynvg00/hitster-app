import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { builderAdmin } from '$lib/server/builder/db';
import { isUuid } from '$lib/server/builder/rpc';
import { laadTv } from '$lib/server/winterberg/regie';

/** Wat de tv van een Winterberg-spel laat zien. Los van de pagina, zodat een hapering hem niet weghaalt. */
export const GET: RequestHandler = async ({ params }) => {
	const tv = isUuid(params.gameId) ? await laadTv(builderAdmin(), params.gameId) : null;
	if (!tv) error(404, 'Dit spel bestaat niet');
	return json(tv, { headers: { 'cache-control': 'no-store' } });
};
