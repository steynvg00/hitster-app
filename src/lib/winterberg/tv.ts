/** Wat er bij Winterberg op de tv staat. De tv-pagina en de console gebruiken allebei dit bestand. */
import type { Phase } from '$lib/server/builder/kern';
import { minigame } from './gegevens';

export type HuntScherm =
	| 'welkom'
	| 'mee'
	| 'intro'
	| 'vlucht'
	| 'bord'
	| 'stand'
	| 'podium'
	| 'zwart'
	| `mini-${string}`;

const NAAM: Record<string, string> = {
	welkom: 'Titelscherm',
	mee: 'Wachtkamer',
	intro: 'Intro',
	vlucht: 'Invlucht',
	bord: 'Spelbord',
	stand: 'Tussenstand',
	podium: 'Podium',
	zwart: 'Zwart'
};
export const vanMini = (s: HuntScherm) => (s.startsWith('mini-') ? minigame(s.slice(5)) : null);
export const schermNaam = (s: HuntScherm, fase: Phase) =>
	s === 'mee' && fase !== 'klaar' && fase !== 'open'
		? 'Meedoen'
		: (vanMini(s)?.naam ?? NAAM[s] ?? '');

const LOOPT: readonly HuntScherm[] = [
	'bord',
	'stand',
	'podium',
	'welkom',
	'mee',
	'intro',
	'vlucht',
	'zwart'
];
/** Wat de host per moment kan kiezen. Het eerste scherm komt vanzelf. */
export const SCHERMEN: Record<Phase, readonly HuntScherm[]> = {
	klaar: ['welkom'],
	open: ['mee', 'welkom', 'intro', 'zwart'],
	bezig: LOOPT,
	gepauzeerd: LOOPT,
	afgelopen: ['podium', 'stand', 'welkom', 'zwart']
};
/** Een film speelt een keer en maakt dan plaats voor het scherm dat vanzelf komt. */
export const isFilm = (s: HuntScherm) => s === 'intro' || s === 'vlucht';

export const magScherm = (s: string, fase: Phase): s is HuntScherm =>
	SCHERMEN[fase].some((k) => k === s) ||
	(SCHERMEN[fase] === LOOPT && !!vanMini(s as HuntScherm)?.beeld);

/** De keuze van de host, zolang het spel in dezelfde fase is. */
export type Keuze = { scherm: string; fase: Phase } | null;
type Waar = { fase: Phase; keuze: Keuze; stand: { klaar: boolean } | null };

/** Het scherm dat vanzelf komt. Is de schat gevonden, dan is dat het podium. */
export const vanzelf = (w: Waar): HuntScherm =>
	SCHERMEN[w.fase] === LOOPT && w.stand?.klaar ? 'podium' : SCHERMEN[w.fase][0];
const loopt = (f: Phase) => f === 'bezig' || f === 'gepauzeerd';
export const huntScherm = (w: Waar): HuntScherm => {
	const k = w.keuze;
	const zelfde = k && (k.fase === w.fase || (loopt(k.fase) && loopt(w.fase)));
	return zelfde && magScherm(k.scherm, w.fase) ? k.scherm : vanzelf(w);
};

export type HuntTv = {
	id: string;
	naam: string;
	fase: Phase;
	keuze: Keuze;
	join: 'qr' | 'nfc';
	/** Hoeveel namen er bij de teams staan. */
	verwacht: number;
	spelers: { id: string; naam: string }[];
	/** Teamnamen in de volgorde waarin ze spelen; leeg zolang die niet vaststaat. */
	volgorde: string[];
	/** Bewust klein: de plek van de schat en de kaarten van de teams horen nooit op de tv. */
	stand: {
		ronde: number;
		beurt: string;
		klaar: boolean;
		winnaar: string | null;
		teams: { naam: string; munten: number; tegel: string }[];
	} | null;
};

/** De teams van hoog naar laag. Wie de schat vond staat altijd bovenaan. */
export function rangen<T extends { naam: string; munten: number }>(
	teams: T[],
	winnaar: string | null
): (T & { plek: number })[] {
	const voor = (a: T, b: T) =>
		Number(b.naam === winnaar) - Number(a.naam === winnaar) || b.munten - a.munten;
	return teams
		.toSorted(voor)
		.map((t) => ({ ...t, plek: 1 + teams.filter((x) => voor(x, t) < 0).length }));
}
export const munten = (n: number) => `${n} ${n === 1 ? 'munt' : 'munten'}`;
