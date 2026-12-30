import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { builderAdmin } from '$lib/server/builder/db';
import {
	isPad,
	laadVoorIpad,
	leesDoc,
	naBeurt,
	schrijfDoc,
	type Doc
} from '$lib/server/winterberg/opslag';
import { laadIngrepen, meldGedaan, type Gedaan } from '$lib/server/winterberg/regie';
import { magBord } from '$lib/server/winterberg/sleutel';

const MAX = 1_000_000;

/** `?pad=spel/huidig` geeft dat document; zonder pad de instellingen uit de console. */
export const GET: RequestHandler = async ({ params, url, cookies, locals }) => {
	if (!(await magBord(cookies, locals, params.gameId))) error(403, 'Geen toegang');
	const db = builderAdmin();
	const pad = url.searchParams.get('pad');
	const kop = { headers: { 'cache-control': 'no-store' } };
	if (url.searchParams.has('ingrepen')) {
		const l = await laadIngrepen(db, params.gameId);
		// de oudste eerst, zodat ze in de volgorde van de host worden toegepast
		return json(l.filter((i) => i.status === 'wacht' || i.status === 'draai').reverse(), kop);
	}
	if (pad === null) return json(await laadVoorIpad(db, params.gameId), kop);
	if (!isPad(pad)) error(400, 'Onbekend document');
	return json({ data: (await leesDoc(db, params.gameId, pad))?.state ?? null }, kop);
};

/** De iPad meldt welke ingrepen hij heeft toegepast. */
export const POST: RequestHandler = async ({ params, request, cookies, locals }) => {
	if (!(await magBord(cookies, locals, params.gameId))) error(403, 'Geen toegang');
	const l: unknown = await request.json().catch(() => null);
	if (!Array.isArray(l) || l.length > 60) error(400, 'Geen geldige lijst');
	const gedaan = l.map((g): Gedaan => {
		const { d, kaart, stuk, was } = g?.v ?? {};
		return {
			id: String(g?.id),
			van: g?.van === 'draai' ? 'draai' : 'wacht',
			ok: g?.ok === true,
			v: {
				...(Number.isFinite(d) && { d: Number(d) }),
				...(typeof kaart === 'string' && { kaart: kaart.slice(0, 60) }),
				...(typeof stuk === 'string' && { stuk: stuk.slice(0, 20) }),
				...(typeof was === 'string' && { was: was.slice(0, 40) })
			}
		};
	});
	const r = await meldGedaan(builderAdmin(), params.gameId, gedaan);
	if (!r.ok) error(r.reason === 'not_found' ? 410 : 503, 'Bewaren lukte niet');
	return json({ ok: true });
};

const isDoc = (d: unknown): d is Doc =>
	!!d &&
	typeof d === 'object' &&
	!Array.isArray(d) &&
	Object.values(d).every((v) => ['string', 'number', 'boolean'].includes(typeof v));

export const PUT: RequestHandler = async ({ params, url, request, cookies, locals }) => {
	if (!(await magBord(cookies, locals, params.gameId))) error(403, 'Geen toegang');
	const pad = url.searchParams.get('pad');
	if (!isPad(pad)) error(400, 'Onbekend document');
	const tekst = await request.text();
	if (tekst.length > MAX) error(413, 'Te groot');
	let doc: unknown;
	try {
		doc = JSON.parse(tekst);
	} catch {
		error(400, 'Geen geldig document');
	}
	if (!isDoc(doc)) error(400, 'Geen geldig document');
	const db = builderAdmin();
	const r = await schrijfDoc(db, params.gameId, pad, doc);
	// de kern bewaart niets meer in een spel dat is afgerond
	if (!r.ok) error(r.reason === 'not_found' ? 410 : 503, 'Bewaren lukte niet');
	if (pad === 'spel/huidig') await naBeurt(db, params.gameId, doc);
	return json({ versie: r.version });
};
