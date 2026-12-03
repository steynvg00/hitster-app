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
	/** Wat "Bijverdienen" oplevert. Placeholder: direct, zonder opdracht. */
	bijverdienen: 2,
	/** Startknooppunt; moet in graph.json bestaan. */
	startNode: 'dorp',
	/** Aantal te vinden hints (console toont x/4). */
	hintsTotaal: 4
} as const;

export type FamilieConfig = typeof FAMILIE_CONFIG;
export type ConnectionType = keyof FamilieConfig['kosten'];
export const CONNECTION_TYPES = Object.keys(FAMILIE_CONFIG.kosten) as ConnectionType[];
