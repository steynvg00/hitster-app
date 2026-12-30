import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { builderAdmin } from '$lib/server/builder/db';
import { laadInstellingen } from '$lib/server/winterberg/opslag';
import { magBord } from '$lib/server/winterberg/sleutel';
import wereld from '$lib/server/winterberg/wereld.html?raw';

/**
 * De wereld, het bord en het spel. De pagina is letterlijk die van het artifact "Winterberg leeft";
 * hier komen alleen de eigen kopie van three.js en de koppeling met de app (koppeling.js) erin.
 * De route staat in dezelfde map als de bestanden, zodat hun relatieve paden blijven kloppen.
 */
const CDN = /https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\/(?:[\w-]+\/)*/g;
const KOP = '<script src="assets.js"></script>';
const PAGINA = wereld.replace(CDN, 'vendor/');
if (!PAGINA.includes(KOP))
	throw new Error('wereld.html is veranderd: koppeling.js past er niet in');

export const GET: RequestHandler = async ({ params, cookies, locals }) => {
	const { gameId } = params;
	if (!(await magBord(cookies, locals, gameId)))
		error(403, 'Deze link werkt niet. Vraag de spelleider om de link naar het bord.');
	const inst = await laadInstellingen(builderAdmin(), gameId);
	const json = JSON.stringify({ spel: gameId, ...inst }).replace(/</g, '\\u003c');
	const erbij = `<script type="application/json" id="app-spel">${json}</script>
<script src="vendor/RoomEnvironment.js"></script><script src="koppeling.js"></script>
${KOP}`;
	return new Response(
		PAGINA.replace(KOP, () => erbij),
		{ headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }
	);
};
