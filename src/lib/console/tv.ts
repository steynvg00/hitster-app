/** Waar een set is. `dicht` is: nog niet open voor spelers. */
export type Fase = 'dicht' | 'joining' | 'playing' | 'recap';
export const faseVan = (s: { status: string; play_state: string | null }): Fase =>
	s.status !== 'active' ? 'dicht' : ((s.play_state ?? 'joining') as Fase);

export type TvScherm = 'titel' | 'intro' | 'mee' | 'klok' | 'stand' | 'podium' | 'zwart';
export const TV_NAAM: Record<TvScherm, string> = {
	titel: 'Titelscherm',
	intro: 'Intro',
	mee: 'Wachtkamer',
	klok: 'Klok en voortgang',
	stand: 'Tussenstand',
	podium: 'Podium',
	zwart: 'Zwart'
};

/** Wat de tv per moment kan laten zien. Het eerste scherm komt vanzelf. */
export const SCHERMEN_VAN: Record<Fase, readonly TvScherm[]> = {
	dicht: ['titel'],
	joining: ['mee', 'titel', 'intro', 'zwart'],
	playing: ['klok', 'stand', 'podium', 'titel', 'intro', 'zwart'],
	recap: ['podium', 'titel', 'intro', 'zwart']
};

type SetStand = { status: string; play_state: string | null; tv_scherm?: string | null };

/** Het scherm dat nu op de tv hoort. Een keuze van een vorig moment telt niet meer. */
export function tvScherm(s: SetStand): TvScherm {
	const kan = SCHERMEN_VAN[faseVan(s)];
	return kan.find((k) => k === s.tv_scherm) ?? kan[0];
}

/** De intro speelt een keer en maakt dan plaats voor het scherm dat vanzelf komt. */
export const naIntro = (s: SetStand): TvScherm => SCHERMEN_VAN[faseVan(s)][0];

export type TvTeam = {
	id: string;
	naam: string;
	kleur: string;
	/** Aantal challenges dat af is. */
	af: number;
	/** null als de host de scores verborgen houdt. */
	punten: number | null;
	plek: number;
};
/** Alles wat een tv-scherm nodig heeft. Dit gaat naar een pagina zonder inlog. */
export type TvStand = {
	set: {
		id: string;
		name: string;
		status: string;
		play_state: string | null;
		tv_scherm: string | null;
	};
	joinVia: 'qr' | 'nfc';
	speeltijd: number | null;
	/** Tijdstip waarop de speeltijd om is, alleen als het spel loopt. */
	eind: number | null;
	challenges: number;
	verwacht: number | null;
	teams: TvTeam[];
	spelers: { id: string; naam: string; foto: string | null }[];
	verborgen: boolean;
	/** Klok van de server, want die van de tv kan achterlopen. */
	nu: number;
};

export const klokTekst = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** De seconden die op de klok staan; null zonder tijdslimiet. */
export const opDeKlok = (tv: TvStand, nu: number): number | null =>
	tv.eind ? Math.max(0, Math.ceil((tv.eind - nu) / 1000)) : tv.speeltijd;
