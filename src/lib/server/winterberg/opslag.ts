/**
 * Opslag van een Winterberg-spel. Het spel bewaart documenten (de stand, de namen, de regels en het
 * bord); elk document is een bouwsteen-stand in de kern (builder_state). Zo is er geen eigen tabel
 * nodig. De console leest en schrijft dezelfde documenten, dus alles staat maar op een plek.
 */
import {
	createGame,
	listGames,
	listResults,
	loadBlockState,
	loadGame,
	saveBlockState,
	setPhase,
	type Phase
} from '$lib/server/builder/kern';
import type { RpcClient } from '$lib/server/builder/rpc';
import {
	BORDEN,
	geldigeRegels,
	KARAKTERS,
	GEHEIM,
	TEAMS,
	type Regels
} from '$lib/winterberg/gegevens';
import { laadIngrepen, laadKamer, laadRegie, maakTv, schrijfRegie, vasteVolgorde } from './regie';
import basis from './indeling.json';
import mijnIndeling from './mijn-indeling.json';

export type Doc = Record<string, string | number | boolean>;
type Json = Record<string, unknown>;

const PADEN = /^(spel\/(huidig|spelers|regels|bord)|layouts\/(wereld|main|voorstel-\d{4}))$/;
export const isPad = (p: unknown): p is string => typeof p === 'string' && PADEN.test(p);
const blok = (pad: string) => pad.replace('/', '.');
const BEHEER = 'winterberg.beheer';

export async function leesDoc(db: RpcClient, gameId: string, pad: string) {
	return loadBlockState<Doc>(db, gameId, blok(pad));
}

/**
 * Leest een blok, past het aan en bewaart het. Schreef iemand anders net iets, dan begint hij
 * opnieuw met die versie. Geeft `wijzig` null terug, dan blijft alles zoals het was.
 */
export async function pasBlokAan<T extends Json>(
	db: RpcClient,
	gameId: string,
	naam: string,
	wijzig: (nu: T | null) => T | null
) {
	for (let poging = 0; ; poging++) {
		const nu = await loadBlockState<T>(db, gameId, naam);
		const nieuw = wijzig(nu?.state ?? null);
		if (!nieuw) return { ok: true as const, version: nu?.version ?? 0 };
		const r = await saveBlockState(db, gameId, naam, nu?.version ?? 0, nieuw);
		if (r.ok || r.reason !== 'conflict' || poging === 7) return r;
	}
}
/** Bewaart de nieuwste versie. Schreef iemand anders net iets, dan telt de laatste. */
const bewaarBlok = (db: RpcClient, gameId: string, naam: string, inhoud: Json) =>
	pasBlokAan(db, gameId, naam, () => inhoud);
export const schrijfDoc = (db: RpcClient, gameId: string, pad: string, doc: Doc) =>
	bewaarBlok(db, gameId, blok(pad), doc);

const uitJson = <T>(tekst: unknown): T | null => {
	try {
		return typeof tekst === 'string' ? (JSON.parse(tekst) as T) : null;
	} catch {
		return null;
	}
};

// ── instellingen ────────────────────────────────────────────────────────────

/** `host` staat erbij omdat de iPad niet is ingelogd, maar het spel wel mag laten beginnen. */
type Beheer = { host: string; uit: string[] };
export type Namen = Record<string, string[]>;
export type Instellingen = {
	namen: Namen;
	regels: Regels;
	bord: string;
	/** Kaarten die uit het spel zijn. */
	uit: string[];
	/** Gaat omhoog als het gekozen bord verandert, zodat een open iPad dat merkt. */
	bordVersie: number;
};

const KAARTEN = new Set([...KARAKTERS, ...GEHEIM].map((k) => k.id));

export async function laadInstellingen(db: RpcClient, gameId: string): Promise<Instellingen> {
	const [namen, regels, bord, beheer] = await Promise.all([
		leesDoc(db, gameId, 'spel/spelers'),
		leesDoc(db, gameId, 'spel/regels'),
		leesDoc(db, gameId, 'spel/bord'),
		loadBlockState<Beheer>(db, gameId, BEHEER)
	]);
	const n = uitJson<Namen>(namen?.state.namen) ?? {};
	const gekozen = String(bord?.state.bord ?? 'wereld');
	const b = gekozen in BORDEN ? gekozen : 'wereld';
	return {
		namen: Object.fromEntries(
			TEAMS.map((t) => [t.naam, Array.isArray(n[t.naam]) ? n[t.naam].map(String) : []])
		),
		regels: geldigeRegels(uitJson(regels?.state.regels)),
		bord: b,
		uit: beheer?.state.uit ?? [],
		bordVersie: (await leesDoc(db, gameId, `layouts/${b}`))?.version ?? 0
	};
}

/** De instellingen zoals de iPad ze krijgt, met de startvolgorde van de puzzel. */
export async function laadVoorIpad(db: RpcClient, gameId: string) {
	const [inst, regie] = await Promise.all([laadInstellingen(db, gameId), laadRegie(db, gameId)]);
	return { ...inst, volgorde: vasteVolgorde(regie) };
}

export const schrijfNamen = (db: RpcClient, gameId: string, namen: Namen) =>
	schrijfDoc(db, gameId, 'spel/spelers', { namen: JSON.stringify(namen), t: Date.now() });
const PER_TEAM = 12;
/** Zet een naam bij een team, als die er nog niet staat. */
export const pasNamenAan = (db: RpcClient, gameId: string, team: string, naam: string) =>
	pasBlokAan<Doc>(db, gameId, blok('spel/spelers'), (nu) => {
		const namen = uitJson<Namen>(nu?.namen) ?? {};
		const l = (namen[team] ?? []).filter(Boolean);
		if (l.includes(naam) || l.length >= PER_TEAM) return null;
		return { namen: JSON.stringify({ ...namen, [team]: [...l, naam] }), t: Date.now() };
	});
export const schrijfRegels = (db: RpcClient, gameId: string, regels: Regels) =>
	schrijfDoc(db, gameId, 'spel/regels', { regels: JSON.stringify(regels), t: Date.now() });
export const schrijfKaarten = (db: RpcClient, host: string, gameId: string, uit: string[]) =>
	bewaarBlok(db, gameId, BEHEER, {
		host,
		uit: uit.filter((k) => KAARTEN.has(k))
	} satisfies Beheer);

// ── het bord ────────────────────────────────────────────────────────────────

type Punt = {
	id: string;
	name: string;
	type: string;
	spel?: string;
	wijze?: string;
	[k: string]: unknown;
};
type Indeling = { nodes: Punt[]; [k: string]: unknown };
export type Locatie = { id: string; naam: string; spel: string; wijze: 'duel' | 'lijst' };

/** Het bord zoals het spel het ziet: de bewaarde versie, anders de versie die meekomt. */
async function laadIndeling(db: RpcClient, gameId: string, bord: string): Promise<Indeling | null> {
	const doc = await leesDoc(db, gameId, `layouts/${bord}`);
	const l = uitJson<Indeling>(doc?.state.layout);
	if (l?.nodes) return l;
	if (bord === 'wereld') return structuredClone(basis) as Indeling;
	return null;
}

const isLocatie = (n: Punt) =>
	n.type === 'speciaal' || (n.type === 'skihut' && (!!n.spel || /kahler/i.test(n.name)));

export async function laadLocaties(db: RpcClient, gameId: string, bord: string) {
	const l = await laadIndeling(db, gameId, bord);
	return (l?.nodes ?? []).filter(isLocatie).map(
		(n): Locatie => ({
			id: n.id,
			naam: n.name,
			spel: n.spel ?? 'open',
			wijze: (n.wijze ?? (n.type === 'skihut' ? 'lijst' : 'duel')) === 'lijst' ? 'lijst' : 'duel'
		})
	);
}

export async function zetLocatie(
	db: RpcClient,
	gameId: string,
	bord: string,
	id: string,
	spel: string,
	wijze: 'duel' | 'lijst'
) {
	const l = await laadIndeling(db, gameId, bord);
	const n = l?.nodes.find((x) => x.id === id && isLocatie(x));
	if (!l || !n) return { ok: false as const, reason: 'not_found' as const };
	n.spel = spel;
	n.wijze = wijze;
	return schrijfDoc(db, gameId, `layouts/${bord}`, {
		layout: JSON.stringify(l),
		updated: new Date().toISOString()
	});
}

// ── maken en kopiëren ───────────────────────────────────────────────────────

export async function maakSpel(db: RpcClient, host: string, naam: string) {
	const r = await createGame(db, {
		host,
		type: 'winterberg',
		name: naam,
		theme: 'winterberg',
		setup: { opzet: 'winterberg' },
		teams: TEAMS.map((t) => ({ slug: t.slug, name: t.naam, color: t.kleur }))
	});
	if (!r.ok) return r;
	const w = await Promise.all([
		schrijfKaarten(db, host, r.game_id, []),
		schrijfDoc(db, r.game_id, 'layouts/main', {
			layout: JSON.stringify(mijnIndeling),
			updated: new Date().toISOString()
		})
	]);
	return w.find((x) => !x.ok) ?? r;
}

/** Een nieuw spel met hetzelfde bord, dezelfde regels, kaarten en namen. De stand gaat niet mee. */
export async function kopieerSpel(db: RpcClient, host: string, gameId: string) {
	const oud = await loadGame(db, host, gameId);
	if (!oud) return { ok: false as const, reason: 'not_found' as const };
	const r = await maakSpel(db, host, `${oud.game.name} (kopie)`.slice(0, 80));
	if (!r.ok || !('game_id' in r)) return r;
	const paden = [
		'spel/spelers',
		'spel/regels',
		'spel/bord',
		...Object.keys(BORDEN).map((b) => `layouts/${b}`)
	];
	const [inst, regie, ...docs] = await Promise.all([
		laadInstellingen(db, gameId),
		laadRegie(db, gameId),
		...paden.map((p) => leesDoc(db, gameId, p))
	]);
	const w = await Promise.all([
		schrijfKaarten(db, host, r.game_id, inst.uit),
		schrijfRegie(db, r.game_id, { join: regie.join, volg: regie.volg }),
		...docs.flatMap((d, i) => (d ? [schrijfDoc(db, r.game_id, paden[i], d.state)] : []))
	]);
	return w.find((x) => !x.ok) ?? r;
}

// ── de stand ────────────────────────────────────────────────────────────────

type SpelState = {
	t: number;
	klaar: boolean;
	turn: number;
	round: number;
	schat?: { winnaar?: number };
	nieuws?: string[];
	pot?: { id: string }[];
	teams: { i: number; n: string; at: string; coins: number; stuk?: Record<string, boolean> }[];
};
export type Stand = {
	ronde: number;
	/** Naam van het team dat aan de beurt is. */
	beurt: string;
	klaar: boolean;
	winnaar: string | null;
	bijgewerkt: number;
	/** In de volgorde waarin ze spelen. */
	teams: { naam: string; munten: number; stukken: string[]; tegel: string }[];
	/** Wat er gebeurde, het nieuwste eerst. */
	nieuws: string[];
	/** Karakterkaarten die nog geen team heeft. */
	pot: string[];
};

export async function laadStand(db: RpcClient, gameId: string): Promise<Stand | null> {
	const doc = await leesDoc(db, gameId, 'spel/huidig');
	const s = uitJson<SpelState>(doc?.state.state);
	if (!s?.teams?.length) return null;
	return {
		ronde: s.round,
		beurt: s.teams[s.turn]?.n ?? '',
		klaar: s.klaar,
		winnaar: s.klaar ? (s.teams.find((t) => t.i === s.schat?.winnaar)?.n ?? null) : null,
		bijgewerkt: s.t,
		teams: s.teams.map((t) => ({
			naam: t.n,
			munten: t.coins,
			stukken: Object.keys(t.stuk ?? {}).filter((k) => t.stuk?.[k]),
			tegel: t.at
		})),
		nieuws: (s.nieuws ?? []).slice(-6).reverse(),
		pot: (s.pot ?? []).map((k) => k.id)
	};
}

/** Brengt het spel op gang vanuit elke fase, ook als de host de console niet open heeft. */
export async function zetBezig(db: RpcClient, host: string, gameId: string) {
	const fase = (await loadGame(db, host, gameId))?.game.phase;
	if (!fase) return { ok: false as const, reason: 'not_found' as const };
	if (fase === 'bezig') return { ok: true as const };
	if (fase === 'klaar') {
		const r = await setPhase(db, host, gameId, 'open');
		if (!r.ok) return r;
	}
	return setPhase(db, host, gameId, 'bezig');
}

/** De host van een Winterberg-spel, voor pagina's zonder login. Null als het spel niet bestaat. */
export async function hostVan(db: RpcClient, gameId: string): Promise<string | null> {
	return (await loadBlockState<Beheer>(db, gameId, BEHEER))?.state.host ?? null;
}

/** De iPad heeft een beurt bewaard: dan is het spel bezig. */
export async function naBeurt(db: RpcClient, gameId: string, doc: Doc) {
	if (uitJson<SpelState>(doc.state)?.klaar) return;
	const host = await hostVan(db, gameId);
	if (host) await zetBezig(db, host, gameId);
}

// ── lijsten ─────────────────────────────────────────────────────────────────

export type HuntRegel = {
	id: string;
	naam: string;
	fase: Phase;
	laatst: string;
	/** Bijvoorbeeld "Ronde 3, Bremberg is aan de beurt". */
	uitleg: string;
};

export async function laadHunts(db: RpcClient, host: string): Promise<HuntRegel[]> {
	const [spellen, uitslagen] = await Promise.all([listGames(db, host), listResults(db, host)]);
	return Promise.all(
		spellen
			.filter((g) => g.type === 'winterberg')
			.map(async (g) => {
				const loopt = g.phase === 'bezig' || g.phase === 'gepauzeerd';
				const s = loopt ? await laadStand(db, g.id) : null;
				const u = uitslagen.find((x) => x.game_id === g.id);
				const won = u?.finished && u.teams.find((t) => t.team_id === u.winner_team_id)?.name;
				return {
					id: g.id,
					naam: g.name,
					fase: g.phase,
					laatst: g.last_activity_at,
					uitleg: s?.klaar
						? `${s.winnaar ?? 'Een team'} heeft de schat gevonden`
						: s
							? `Ronde ${s.ronde}, ${s.beurt} is aan de beurt`
							: won
								? `${won} vond de schat`
								: 'Winterberg, 4 teams'
				};
			})
	);
}

/** Alles wat de pagina's in Create en Play laten zien. Null als het spel niet van deze host is. */
export async function laadHunt(db: RpcClient, host: string, gameId: string) {
	const spel = await loadGame(db, host, gameId);
	if (!spel || spel.game.type !== 'winterberg') return null;
	const [inst, stand, regie, kamer, ingrepen] = await Promise.all([
		laadInstellingen(db, gameId),
		laadStand(db, gameId),
		laadRegie(db, gameId),
		laadKamer(db, gameId),
		laadIngrepen(db, gameId)
	]);
	const locaties = await laadLocaties(db, gameId, inst.bord);
	return {
		id: spel.game.id,
		naam: spel.game.name,
		fase: spel.game.phase,
		teams: spel.teams.map((t) => ({ id: t.id, naam: t.name })),
		...inst,
		stand,
		locaties,
		regie,
		kamer,
		ingrepen,
		tv: maakTv(spel.game, inst.namen, stand, regie, kamer)
	};
}
export type HuntData = NonNullable<Awaited<ReturnType<typeof laadHunt>>>;
