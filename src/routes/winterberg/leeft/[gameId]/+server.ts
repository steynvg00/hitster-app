import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { builderAdmin } from '$lib/server/builder/db';
import { isUuid } from '$lib/server/builder/rpc';
import { hostVan, laadInstellingen, laadVoorIpad, leesDoc } from '$lib/server/winterberg/opslag';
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

function pagina(gegevens: object, koppeling: string) {
	const json = JSON.stringify(gegevens).replace(/</g, '\\u003c');
	const erbij = `<script type="application/json" id="app-spel">${json}</script>
<script src="vendor/RoomEnvironment.js"></script><script src="${koppeling}"></script>
${KOP}`;
	return new Response(
		PAGINA.replace(KOP, () => erbij),
		{ headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }
	);
}

/** `?tv` geeft het meekijkbord voor de tv: zonder login, zonder spel en alleen met de indeling.
 * `?test=…` opent een onderdeel om te proberen, zonder iets te bewaren (koppeling-test.js). */
export const GET: RequestHandler = async ({ params, url, cookies, locals }) => {
	const { gameId } = params;
	if (url.searchParams.has('tv')) {
		const db = builderAdmin();
		if (!isUuid(gameId) || !(await hostVan(db, gameId))) error(404, 'Dit spel bestaat niet');
		const { bord } = await laadInstellingen(db, gameId);
		const layout = (await leesDoc(db, gameId, `layouts/${bord}`))?.state.layout ?? null;
		return pagina({ spel: gameId, bord, layout }, 'koppeling-tv.js');
	}
	if (!(await magBord(cookies, locals, gameId)))
		error(403, 'Deze link werkt niet. Vraag de spelleider om de link naar het bord.');
	const db = builderAdmin();
	const inst = await laadVoorIpad(db, gameId);
	const test = url.searchParams.get('test');
	if (test !== null) {
		const layout = (await leesDoc(db, gameId, `layouts/${inst.bord}`))?.state.layout ?? null;
		return pagina({ spel: gameId, ...inst, layout, test: test || 'menu' }, 'koppeling-test.js');
	}
	return pagina({ spel: gameId, ...inst }, 'koppeling.js');
};
