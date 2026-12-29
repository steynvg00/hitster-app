import type { IcoonNaam } from './iconen';

export type MenuItem = { href: string; label: string; icoon: IcoonNaam };

/** Het menu van de console. Profiel staat er los onder, want dat is een avatar en geen icoon. */
export const MENU: readonly MenuItem[] = [
	{ href: '/admin', label: 'Start', icoon: 'home' },
	{ href: '/admin/sets', label: 'Create', icoon: 'maak' },
	{ href: '/admin/play', label: 'Play', icoon: 'play' },
	{ href: '/admin/bibliotheek', label: 'Bibliotheek', icoon: 'list' },
	{ href: '/admin/resultaten', label: 'Resultaten', icoon: 'kroon' },
	{ href: '/admin/settings', label: 'Instellingen', icoon: 'set' }
];
export const PROFIEL = '/admin/profiel';

/** Bij welke knop van het menu hoort een pagina? De eerste regel die past, telt. */
const HOORT_BIJ: readonly [RegExp, string][] = [
	[/^\/admin\/sets\/[^/]+\/(lobby|recap)/, '/admin/play'],
	[/^\/admin\/sets/, '/admin/sets'],
	[/^\/admin\/(play|live|teams|review)/, '/admin/play'],
	[/^\/admin\/(bibliotheek|challenges|tracks|nfc-tags|pools|mashups)/, '/admin/bibliotheek'],
	[/^\/admin\/bouwstenen/, '/admin/sets'],
	[/^\/admin\/resultaten/, '/admin/resultaten'],
	[/^\/admin\/(settings|variant-defaults|whitelist|oud)/, '/admin/settings'],
	[/^\/admin\/profiel/, PROFIEL]
];

export function actieveKnop(pad: string): string {
	return HOORT_BIJ.find(([r]) => r.test(pad))?.[1] ?? '/admin';
}

/** De bibliotheek heeft een pagina per tabblad. */
export const BIBLIOTHEEK: readonly MenuItem[] = [
	{ href: '/admin/challenges', label: 'Challenges', icoon: 'star' },
	{ href: '/admin/tracks', label: 'Muziek', icoon: 'music' },
	{ href: '/admin/nfc-tags', label: 'NFC-tags', icoon: 'tag' },
	{ href: '/admin/pools', label: 'Antwoorden', icoon: 'list' }
];

/** Waar de terugknop in het menu naartoe gaat. Geen terugknop op de pagina's uit het menu zelf. */
export function terugVan(pad: string): { href: string; label: string } | null {
	if (pad.startsWith('/admin/sets/spel/')) return { href: '/admin/sets', label: 'Create' };
	const set = pad.match(/^(\/admin\/sets\/[^/]+)\/.+/);
	if (set) return { href: set[1], label: 'de set' };
	if (pad.startsWith('/admin/sets/')) return { href: '/admin/sets/spel/mixter', label: 'M!XTER' };
	const kaal = pad.replace(/\/$/, '');
	if (BIBLIOTHEEK.some((b) => b.href === kaal)) return null;
	if (kaal === '/admin' || kaal === PROFIEL || MENU.some((m) => m.href === kaal)) return null;
	const DIEPER: Record<string, string> = {
		challenges: 'Challenges',
		tracks: 'Muziek',
		'variant-defaults': 'Punten'
	};
	const diep = kaal.match(/^\/admin\/(challenges|tracks|variant-defaults)\/.+/);
	if (diep) return { href: `/admin/${diep[1]}`, label: DIEPER[diep[1]] };
	const knop = actieveKnop(kaal);
	return { href: knop, label: MENU.find((m) => m.href === knop)?.label ?? 'Start' };
}
