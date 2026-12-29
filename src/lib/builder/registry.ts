/**
 * Game builder · register van bouwstenen en opzetten.
 *
 * Een bouwsteen = een config-controle (hier, puur TypeScript, ook bruikbaar op
 * de server en in bots) plus schermen (Svelte, elders). Hij zegt ook wat zijn
 * uitslag is en welke host-ingrepen er bij hem mogen.
 *
 * Een spel staat in de database (builder_games.setup, migratie 0083). Daarin
 * verwijst `opzet` naar een opzet hieronder: thema + vaste stukken die (nog)
 * in code wonen, zoals de raderen van Winterberg.
 */
import type { RadConfig } from './rad/types.ts';
import { validateRad } from './rad/spin.ts';
import { WINTERBERG_RADEREN } from './rad/winterberg.ts';

/** Waar een bouwsteen in de bouwer staat. */
export type BlockGroup = 'voorbereiding' | 'speelbaar' | 'beloning' | 'regels' | 'schermen';

/** Wat een bouwsteen als uitslag teruggeeft (builder_log.result). */
export type UitslagKind = 'winnaar' | 'ranglijst' | 'goedfout' | 'optie' | 'niets';

/** De ingrepen uit builder_host_ingreep (migratie 0083). */
export type IngreepKind = 'punten' | 'beloning' | 'tijd' | 'terugzetten' | 'beurt' | 'terugdraaien';

export type BlockType = 'rad' | 'intake';

export type BlockDef = {
	type: BlockType;
	label: string;
	group: BlockGroup;
	uitslag: UitslagKind;
	/** welke ingrepen de console bij dit moment aanbiedt */
	ingrepen: readonly IngreepKind[];
	/** null = goed, anders de reden */
	validate(config: unknown): string | null;
};

export const BLOCKS: Record<BlockType, BlockDef> = {
	rad: {
		type: 'rad',
		label: 'Rad',
		group: 'speelbaar',
		uitslag: 'optie',
		// Een draai ligt vast zodra hij gedraaid is; terugzetten = opnieuw laten draaien.
		ingrepen: ['punten', 'beloning', 'terugzetten', 'beurt', 'terugdraaien'],
		validate: (c) => validateRad(c as RadConfig)
	},
	intake: {
		type: 'intake',
		label: 'Intakeformulier',
		group: 'voorbereiding',
		uitslag: 'niets',
		// Voor het spel ingevuld: tijdens het spel valt er niets bij te sturen.
		ingrepen: [],
		// De velden controleert intake/fields.ts (validateIntake).
		validate: () => null
	}
};

export type GameSetup = {
	id: string;
	themeId: string;
	raderen: Record<string, RadConfig>;
};

export const GAME_SETUPS: Record<string, GameSetup> = {
	winterberg: { id: 'winterberg', themeId: 'winterberg', raderen: WINTERBERG_RADEREN }
};

/** De opzet bij een spel: setup.opzet, anders het speltype, anders geen. */
export function setupFor(game: { type: string; setup: Record<string, unknown> }): GameSetup | null {
	const id = typeof game.setup?.opzet === 'string' ? game.setup.opzet : game.type;
	return GAME_SETUPS[id] ?? null;
}
