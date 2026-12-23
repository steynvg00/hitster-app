/**
 * Winterberg · "De verloren schat van Winterberg": de spelregels als pure
 * functies, overgezet uit winterberg/editor/regels.js (het speelbare spel,
 * 2026-12-23). Geen scherm, geen I/O, geen Math.random: wat toeval nodig
 * heeft krijgt een rng mee, zodat de server (crypto) en de bots (vast zaad)
 * dezelfde code draaien.
 *
 * Getallen in DEFAULTS zijn voorlopig, net als in het speelbare spel.
 */

export const BERGEN = ['Kahler Asten', 'Bremberg', 'Sürenberg', 'Poppenberg'] as const;
export type Berg = (typeof BERGEN)[number];

/** De zes schatstukken: drie coördinaten, de oude foto, de sleutel en het graafmiddel. */
export const STUKKEN = ['x', 'y', 'z', 'foto', 'sleutel', 'graaf'] as const;
export type Stuk = (typeof STUKKEN)[number];

export type Regels = {
	/** eerste beurt: aan het startrad draaien (3–6 munten) */
	startrad: boolean;
	startmunten: number;
	/** maximaal aantal stappen per beurt */
	stappen: number;
	pad: number;
	bus: number;
	lift: number;
	loot: number;
	hutGoed: number;
	hutFout: number;
	/** mis graven kost */
	mis: number;
	/** schattegel: A, B, C of '?' (verrassing) */
	schat: 'A' | 'B' | 'C' | '?';
	/** opgegraven kist zonder sleutel: blijft staan voor iedereen, of alleen voor de graver */
	kist: 'iedereen' | 'eigen';
	transport: 'schep' | 'sneeuwscooter';
	/** welke skihut geeft welk schatstuk */
	hutten: Record<Stuk, Berg>;
};

export const DEFAULTS: Regels = {
	startrad: true,
	startmunten: 0,
	stappen: 4,
	pad: 1,
	bus: 1,
	lift: 2,
	loot: 3,
	hutGoed: 3,
	hutFout: 1,
	mis: 2,
	schat: 'A',
	kist: 'iedereen',
	transport: 'schep',
	hutten: {
		x: 'Bremberg',
		y: 'Sürenberg',
		z: 'Poppenberg',
		foto: 'Kahler Asten',
		sleutel: 'Kahler Asten',
		graaf: 'Sürenberg'
	}
};

/** Punten voor de plekken 2–4 (de winnaar is wie de kist opent). */
export const HUT_PUNTEN = { goed: 3, fout: 1 } as const;

// ── het bord ────────────────────────────────────────────────────────────────

export const TILE_TYPES = [
	'start',
	'skihut',
	'rad',
	'kans_groen',
	'kans_goud',
	'dal',
	'speciaal',
	'loot',
	'bus',
	'lokaas'
] as const;
export type TileType = (typeof TILE_TYPES)[number];
export type EdgeType = 'pad' | 'piste' | 'lift' | 'bus';

export type BoardNode = { id: string; name: string; type: TileType; lat: number; lon: number };
export type BoardEdge = { id: string; from: string; to: string; type: EdgeType; label?: string };
export type Board = { nodes: BoardNode[]; edges: BoardEdge[] };

/** Een stap: een echte verbinding, off-piste (Freerider) of de helikopter. */
export type Step = {
	from: string;
	to: string;
	edge: BoardEdge | { id: 'off' | 'heli'; type: 'off' | 'heli' };
};

/** Kandidaat-schattegels (winterberg/schat/voorstel-schat-finale.md) en de juiste vlag. */
export const SCHATTEN = {
	A: { id: 't36_1', vlag: 1, lat: 51.186, lon: 8.5019 },
	B: { id: 't32_3', vlag: 2, lat: 51.18561, lon: 8.51537 },
	C: { id: 't37_2', vlag: 2, lat: 51.1842, lon: 8.49523 }
} as const;

/** Deze secrets hebben een duel nodig; ze doen mee zodra de speciale locaties werken. */
export const ZONDER_DUEL = ['secret-bobbaan-held', 'secret-rodelkoning', 'secret-uitdager'];

const ML = 111320;
const MO = 111320 * Math.cos((51.19 * Math.PI) / 180);
export const meter = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
	Math.hypot((a.lat - b.lat) * ML, (a.lon - b.lon) * MO);

/** Op deze tegels mag je graven. */
export const gewoon = (n: BoardNode) => !['start', 'skihut', 'loot', 'speciaal'].includes(n.type);
export const bergVan = (n: BoardNode): Berg | null =>
	BERGEN.find((b) => n.name.includes(b)) ?? null;

export function kiesSchat(board: Board, keuze: Regels['schat'], rng: () => number) {
	const k = (keuze === '?' ? 'ABC'[Math.floor(rng() * 3)] : keuze) as 'A' | 'B' | 'C';
	const c = SCHATTEN[k];
	let n = board.nodes.find((x) => x.id === c.id && gewoon(x));
	if (!n) n = board.nodes.filter(gewoon).sort((a, b) => meter(a, c) - meter(b, c))[0];
	return { k, id: n.id, vlag: c.vlag };
}

// ── bewegen ─────────────────────────────────────────────────────────────────

/** Een geblokkeerde lift (edge-id) of de hele bus ('bus'), per team nog n rondes. */
export type Block = { e: string; n: Record<number, number> };

export type Mover = { i: number; skill: string | null };

export function dicht(e: Step['edge'], t: Mover, blocks: Block[]): boolean {
	if (t.skill === 'skill-pistenbully') return false;
	return blocks.some(
		(b) => (b.n[t.i] ?? 0) > 0 && (b.e === 'bus' ? e.type === 'bus' : b.e === e.id)
	);
}

/** Kosten van één stap; Infinity = niet toegestaan. gratis = gratis stappen van een rad. */
export function prijs(
	e: Step['edge'],
	t: Mover,
	r: Regels,
	blocks: Block[],
	gratis = false
): number {
	if (dicht(e, t, blocks)) return Infinity;
	const s = t.skill;
	if (e.type === 'bus' && s === 'skill-helikopter') return Infinity;
	if (e.type === 'piste' || e.type === 'off' || e.type === 'heli') return 0;
	// gratis stappen: een lift telt als 2 stappen van het tegoed
	if (gratis) return e.type === 'lift' ? 2 : 1;
	if (e.type === 'lift')
		return Math.max(
			0,
			r.lift - (s === 'skill-vroegboeker' ? 1 : 0) + (s === 'skill-gastekarte' ? 1 : 0)
		);
	if (e.type === 'bus') return s === 'skill-gastekarte' ? 0 : r.bus;
	return r.pad;
}

type Adj = Record<string, [string, BoardEdge][]>;
/** Liften en pistes één kant op; paden en bus twee kanten. */
export function graaf(board: Board): Adj {
	const adj: Adj = {};
	for (const n of board.nodes) adj[n.id] = [];
	for (const e of board.edges) {
		if (!adj[e.from] || !adj[e.to]) continue;
		adj[e.from].push([e.to, e]);
		if (e.type === 'pad' || e.type === 'bus') adj[e.to].push([e.from, e]);
	}
	return adj;
}

export type Reach = {
	/** per bereikbare tegel: [kosten, aantal stappen] */
	best: Record<string, [number, number]>;
	path(id: string): Step[];
};

/**
 * Alle bereikbare tegels binnen budget en maxStap: per aantal stappen de
 * goedkoopste route, zodat een korte dure route niet wegvalt tegen een
 * lange goedkope. `extra` zijn eerste stappen buiten het netwerk (off-piste).
 */
export function bereik(
	board: Board,
	van: string,
	budget: number,
	maxStap: number,
	prijsVan: (e: Step['edge']) => number,
	extra: [string, Step['edge']][] = []
): Reach {
	const adj = graaf(board);
	type Cell = { c: number; f: string; e: Step['edge'] };
	const lagen: Record<string, Cell | { c: number }>[] = [{ [van]: { c: 0 } }];
	for (let h = 0; h < maxStap; h++) {
		const nu = lagen[h];
		const nx: Record<string, Cell> = {};
		for (const id in nu)
			for (const [to, e] of h === 0 ? [...(adj[id] ?? []), ...extra] : (adj[id] ?? [])) {
				const c = nu[id].c + prijsVan(e);
				if (c > budget) continue;
				if (!nx[to] || c < nx[to].c) nx[to] = { c, f: id, e };
			}
		lagen.push(nx);
	}
	const best: Record<string, [number, number]> = {};
	lagen.forEach((l, h) => {
		for (const id in l)
			if (id !== van && (!best[id] || l[id].c < best[id][0])) best[id] = [l[id].c, h];
	});
	return {
		best,
		path(id) {
			const p: Step[] = [];
			if (!best[id]) return p;
			let h = best[id][1];
			let c = id;
			while (h > 0) {
				const s = lagen[h][c] as Cell;
				p.unshift({ from: s.f, to: c, edge: s.e });
				c = s.f;
				h--;
			}
			return p;
		}
	};
}

/** Freerider: hooguit 3 tegels binnen 400 m zonder directe verbinding. */
export function offpiste(board: Board, van: string): [string, Step['edge']][] {
	const me = board.nodes.find((n) => n.id === van);
	if (!me) return [];
	const nb = new Set((graaf(board)[van] ?? []).map((a) => a[0]));
	return board.nodes
		.filter((n) => n.id !== van && !nb.has(n.id) && meter(n, me) <= 400)
		.sort((a, b) => meter(a, me) - meter(b, me))
		.slice(0, 3)
		.map((n) => [n.id, { id: 'off', type: 'off' }]);
}

// ── secrets (avontuur): nagekeken aan het eind van elke eigen beurt ──────────

export type SecretCtx = {
	tegel: BoardNode;
	busTotaal: number;
	coins: number;
	loots: number;
	bezocht: string[];
	ev: { bus: number; hutEerste?: string; hutGoed?: boolean };
	berg: string;
};

export const SECRET_REGELS: Record<
	string,
	{ munt: number; ster: number; ok: (v: SecretCtx) => boolean }
> = {
	'secret-langlaufer': { munt: 3, ster: 1, ok: (v) => /langlauf/i.test(v.tegel.name) },
	'secret-bushopper': { munt: 3, ster: 1, ok: (v) => v.busTotaal > 0 && v.ev.bus >= v.busTotaal },
	'secret-thuisberg': { munt: 2, ster: 3, ok: (v) => v.ev.hutEerste === v.berg },
	'secret-schatjager': { munt: 2, ster: 2, ok: (v) => v.loots >= 2 },
	'secret-gelukszoeker': { munt: 3, ster: 1, ok: (v) => v.tegel.type === 'kans_goud' },
	'secret-verkenner': {
		munt: 2,
		ster: 2,
		ok: (v) => v.bezocht.includes('Herrlohkopf') && v.bezocht.includes('Kappe')
	},
	'secret-spaarvarken': { munt: 0, ster: 2, ok: (v) => v.coins >= 10 },
	'secret-huttenprofi': { munt: 3, ster: 2, ok: (v) => !!v.ev.hutGoed }
};

/** Sabotage en eenmalige skills: te spelen in je eigen beurt vóór je beweegt. */
export const SPEELBAAR = [
	'secret-lift-kapot',
	'secret-busstaking',
	'secret-sneeuwstorm',
	'secret-zakkenroller',
	'secret-verkeerde-bordjes',
	'skill-helikopter',
	'skill-gps-tracker'
];

// ── uitslag ─────────────────────────────────────────────────────────────────

export type Punten = { hut: number; ster: number; loot: number };
export const punten = (p: Punten) => p.hut + p.ster + p.loot;

/** Winnaar eerst, dan punten, dan munten. */
export function uitslag<T extends { i: number; punten: Punten; coins: number }>(
	teams: T[],
	winnaar: number | null
): T[] {
	return [...teams].sort(
		(a, b) =>
			Number(b.i === winnaar) - Number(a.i === winnaar) ||
			punten(b.punten) - punten(a.punten) ||
			b.coins - a.coins
	);
}
