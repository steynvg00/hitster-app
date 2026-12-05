/**
 * Familie-editie (Winterberg) · spelconfiguratie als data.
 *
 * PLACEHOLDER-WAARDEN. Pas ze hier aan; de server leest ze bij elke actie
 * (src/lib/server/familie/turns.ts) en de console toont ze. De database kent
 * deze getallen niet: hij krijgt per actie het bedrag mee en bewaakt alleen
 * volgorde, positie en dat munten niet onder nul gaan.
 */
export const FAMILIE_CONFIG = {
	/** Munten waarmee elk team bij de start in het dorp begint. */
	startCoins: 3,
	/** Kosten per verbindingstype (zie graph.json). */
	kosten: {
		lift: 2,
		bus: 2,
		piste: 0
	},
	/**
	 * Directe bijschrijving zonder opdracht. De console gebruikt dit NIET meer
	 * ("Bijverdienen" start een challenge, zie `challenge` hieronder); alleen de
	 * lokale demo op /familie/voorbeeld en familie_earn (0083) kennen het nog.
	 */
	bijverdienen: 2,
	/**
	 * Challenges ("Bijverdienen"). Eén per beurt, type willekeurig.
	 * Beloning: perGoed per goed antwoord, +bonusAllesGoed als alles goed is,
	 * en nooit minder dan minimum (ook bij alles fout of niets ingevuld).
	 */
	challenge: {
		/** Speeltijd per challenge, in seconden. De deadline staat in de database. */
		seconden: 90,
		perGoed: 1,
		bonusAllesGoed: 1,
		minimum: 1,
		/**
		 * Marge na de deadline voor een inzending die al onderweg was (de
		 * automatische inzending van de iPad bij 0:00). Daarna rondt de server
		 * af met het laatst opgeslagen concept.
		 */
		margeSeconden: 5
	},
	/** Startknooppunt; moet in graph.json bestaan. */
	startNode: 'dorp',
	/** Aantal te vinden hints (console toont x/4). */
	hintsTotaal: 4
} as const;

export type FamilieConfig = typeof FAMILIE_CONFIG;
/** Challenge-instellingen als gewone getallen (tests draaien met een kortere klok). */
export type ChallengeConfig = { challenge: { [K in keyof FamilieConfig['challenge']]: number } };
export type ConnectionType = keyof FamilieConfig['kosten'];
export const CONNECTION_TYPES = Object.keys(FAMILIE_CONFIG.kosten) as ConnectionType[];
