/**
 * Game builder · het rad: config en draai.
 *
 * Het rad zelf voert geen effecten uit. Het levert het gekozen vak; het spel
 * past het effect toe met een eigen handler per `effect.kind`. Zo kan elk
 * spel eigen effecten aanleveren (munten, stappen, kaart wisselen, …).
 */

/** Een effect is data. `kind` kiest de handler van het spel, de rest zijn parameters. */
export type Effect = { kind: string } & Record<string, string | number | boolean>;

export type Segment = {
	/** uniek binnen het rad */
	id: string;
	/** groot op het vak, bv. "+2" of "Secret" */
	label: string;
	/** klein onder het label, bv. "munten" */
	sub?: string;
	/** pad naar een icoon (PNG/SVG) */
	icon?: string;
	/** titel van de uitslag, bv. "Bobslee-turbo" */
	title: string;
	/** uitleg bij de uitslag */
	text: string;
	/** extra regel bij de uitslag */
	note?: string;
	/** vakkleur en tekstkleur; anders de afwisselende kleuren van het rad */
	fill?: string;
	ink?: string;
	effect: Effect;
	/**
	 * Gewicht (standaard 1). Het vak wordt in verhouding even GROOT getekend
	 * als zijn kans: wat je ziet is wat je krijgt.
	 */
	weight?: number;
};

export type RadConfig = {
	id: string;
	name: string;
	/** één regel onder de naam */
	sub?: string;
	segments: Segment[];
	/** afwisselende vakkleuren [vulling, tekst] voor vakken zonder eigen kleur */
	palette: [string, string][];
	/** rand: [licht, donker] */
	rim: [string, string];
	/** pinnen op de rand en de naaf */
	peg: string;
	/** tekst op de naaf */
	hub?: string;
};

/**
 * Eén draai. Dit is ook precies het realtime-bericht naar de TV (een rij in
 * builder_spins): iPad en TV spelen met deze getallen dezelfde animatie af.
 * Hoeken in graden, met de klok mee; 0 = vak-begin van segment 0 onder de wijzer.
 */
export type Spin = {
	id: string;
	gameId: string;
	wheelId: string;
	teamId: string | null;
	teamLabel: string | null;
	segmentId: string;
	startAngle: number;
	endAngle: number;
	durationMs: number;
	/** ISO-tijd van de server */
	startedAt: string;
	appliedAt: string | null;
};
