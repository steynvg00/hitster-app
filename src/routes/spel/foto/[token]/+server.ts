import type { RequestHandler } from './$types';
import { builderPhotoStore, builderSecret } from '$lib/server/builder/db';
import { servePhoto } from '$lib/server/builder/photos';

/**
 * Een formulierfoto, alleen met een geldige, niet-verlopen ondertekening
 * (src/lib/server/builder/photos.ts). Anders 403. De URL bevat alleen de
 * willekeurige objectnaam, een vervaltijd en de handtekening.
 */
export const GET: RequestHandler = async ({ params }) =>
	servePhoto(params.token, { store: builderPhotoStore(), secret: builderSecret() });
