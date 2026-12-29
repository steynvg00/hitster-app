export type SetPreset = {
	slug: string;
	name: string;
	/** In de naam van een nieuwe set; leeg voor een blanco set. */
	naam: string;
	description: string;
	icon: string;
	status: 'ready' | 'coming_soon';
	defaults?: {
		team_count?: number;
		total_timer_seconds?: number | null;
		powerups_enabled?: boolean;
		powerup_mode?: 'threshold' | 'token_shop';
		powerup_config?: object;
	};
};

export const setPresets: SetPreset[] = [
	{
		slug: 'normal',
		name: 'Gewoon',
		naam: 'gewoon',
		description: 'Het spel zonder powerups',
		icon: 'Sparkles',
		status: 'ready',
		defaults: { powerups_enabled: false }
	},
	{
		slug: 'party',
		name: 'Feest',
		naam: 'feest',
		description: 'Willekeurige powerups bij goede scores',
		icon: 'PartyPopper',
		status: 'ready',
		defaults: {
			powerups_enabled: true,
			powerup_mode: 'threshold',
			powerup_config: { thresholds_percent: [25, 50, 75] }
		}
	},
	{
		slug: 'token_shop',
		name: 'Token shop',
		naam: 'token shop',
		description: 'Verdien tokens en koop powerups',
		icon: 'Coins',
		status: 'ready',
		defaults: {
			powerups_enabled: true,
			powerup_mode: 'token_shop',
			powerup_config: {
				starting_tokens: 0,
				per_correct_challenge: 1,
				streak_bonuses: [
					{ streak: 3, bonus: 2 },
					{ streak: 5, bonus: 5 }
				],
				time_tick_minutes: null,
				tokens_per_tick: 1
			}
		}
	},
	{
		slug: 'quick_game',
		name: 'Snel potje',
		naam: 'snel potje',
		description: 'Een kwartier, met ongeveer 5 challenges',
		icon: 'Zap',
		status: 'ready',
		defaults: { powerups_enabled: false, total_timer_seconds: 900 }
	},
	{
		slug: 'marathon',
		name: 'Marathon',
		naam: 'marathon',
		description: 'Een uur, alle soorten, 15 of meer challenges',
		icon: 'Mountain',
		status: 'ready',
		defaults: {
			powerups_enabled: true,
			powerup_mode: 'threshold',
			total_timer_seconds: 3600
		}
	},
	{
		slug: 'battles',
		name: 'Battles',
		naam: 'battles',
		description: 'Team tegen team, het eerste goede antwoord wint',
		icon: 'Swords',
		status: 'coming_soon'
	},
	{
		slug: 'tournament',
		name: 'Toernooi',
		naam: 'toernooi',
		description: 'Afvallen tot er een team over is',
		icon: 'Trophy',
		status: 'coming_soon'
	},
	{
		slug: 'competition',
		name: 'Competitie',
		naam: 'competitie',
		description: 'Meerdere spellen over meerdere avonden',
		icon: 'Medal',
		status: 'coming_soon'
	},
	{
		slug: 'chaos',
		name: 'Chaos',
		naam: 'chaos',
		description: 'Elke ronde gebeurt er iets onverwachts',
		icon: 'Dices',
		status: 'coming_soon'
	},
	{
		slug: 'custom',
		name: 'Blanco',
		naam: '',
		description: 'Begin leeg en stel alles zelf in',
		icon: 'FilePlus2',
		status: 'ready',
		defaults: {}
	}
];
