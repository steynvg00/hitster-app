/**
 * Bijsturen tijdens een Winterberg-spel. De console zet een ingreep klaar; de iPad past hem toe aan
 * het begin van een beurt, want midden in een beurt staat de stand alleen op de iPad.
 */
export type Soort = 'punten' | 'beloning' | 'beurt' | 'terug';
/**
 * wacht = klaargezet, klaar = toegepast, draai = toegepast en wordt teruggedraaid,
 * uit = teruggedraaid of ingetrokken, mis = kon niet meer.
 */
export type Status = 'wacht' | 'klaar' | 'draai' | 'uit' | 'mis';
export type Ingreep = {
	id: string;
	at: number;
	team: string;
	tekst: string;
	reden: string;
	soort: Soort;
	/** Wat er verandert, en na het toepassen wat er nodig is om het terug te draaien. */
	v: { d?: number; kaart?: string; stuk?: string; was?: string };
	status: Status;
};

/** De zes schatstukken, met de sleutels van het spel (spel/regels.js). */
export const STUKKEN: Record<string, string> = {
	x: 'Coördinaat X',
	y: 'Coördinaat Y',
	z: 'Coördinaat Z',
	foto: 'Oude foto',
	sleutel: 'Sleutel',
	graaf: 'Graafmiddel'
};
