import type { RequestHandler } from './$types';
import { builderMediaStore, builderSecret } from '$lib/server/builder/db';
import { serveMedia } from '$lib/server/builder/media';

/**
 * Een spraakopname uit het formulier, alleen met een geldige, niet-verlopen
 * ondertekening (src/lib/server/builder/media.ts). Anders 403.
 */
export const GET: RequestHandler = async ({ params }) =>
	serveMedia(params.token, { store: builderMediaStore(), secret: builderSecret() });
