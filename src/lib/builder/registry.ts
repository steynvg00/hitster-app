/**
 * Game builder · register van componenten en spellen.
 *
 * Een component-type = een config-controle (hier, puur TypeScript, ook bruikbaar
 * op de server en in bots) plus een iPad-view en een optionele TV-view
 * (views.ts, Svelte). Een spel = een thema + een lijst componenten met config.
 *
 * Voor nu staan de spellen in code. Een game-builder-UI kan later dezelfde
 * vorm uit de database laden; de componenten merken het verschil niet.
 */
import type { RadConfig } from './rad/types.ts';
import { validateRad } from './rad/spin.ts';
import { WINTERBERG_RADEREN } from './rad/winterberg.ts';

export type ComponentType = 'rad' | 'intake';

export type ComponentDef = {
	type: ComponentType;
	label: string;
	/** null = goed, anders de reden */
	validate(config: unknown): string | null;
};

export const COMPONENT_TYPES: Record<ComponentType, ComponentDef> = {
	rad: {
		type: 'rad',
		label: 'Rad',
		validate: (c) => validateRad(c as RadConfig)
	},
	intake: {
		type: 'intake',
		label: 'Intakeformulier',
		// Wordt gezet door intake/fields.ts (voorkomt een import-kringloop).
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

/** Welke opzet een familie-spel gebruikt. Nu altijd Winterberg. */
export const FAMILIE_SETUP: GameSetup = GAME_SETUPS.winterberg;
