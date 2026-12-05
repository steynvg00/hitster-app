import type { RequestHandler } from './$types';
import { familiePhotoSecret, familiePhotoStore } from '$lib/server/familie/db';
import { servePhoto } from '$lib/server/familie/photos';

/**
 * Een formulierfoto, alleen met een geldige, niet-verlopen ondertekening
 * (src/lib/server/familie/photos.ts). Anders 403. De URL bevat alleen de
 * willekeurige objectnaam, een vervaltijd en de handtekening.
 */
export const GET: RequestHandler = async ({ params }) =>
	servePhoto(params.token, { store: familiePhotoStore(), secret: familiePhotoSecret() });
