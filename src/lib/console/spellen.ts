import type { IcoonNaam } from './iconen';

/** De spellen van M!XUP. Alleen M!XTER is al speelbaar in de app. */
export const SPELLEN = {
	mixter: {
		naam: 'M!XTER',
		uitleg: 'Raad het nummer, scan de borden',
		kleur: '#ff5bbd',
		icoon: 'music',
		speelbaar: true
	},
	hunt: {
		naam: 'Treasure Hunt',
		uitleg: 'Reis over het bord en vind de schat',
		kleur: '#ffb865',
		icoon: 'map',
		speelbaar: false
	},
	matrix: {
		naam: 'The Matr!x of Madness',
		uitleg: 'Vriendenweekend 2027 in vijf chapters',
		kleur: '#00e5ff',
		icoon: 'film',
		speelbaar: false
	}
} as const satisfies Record<
	string,
	{ naam: string; uitleg: string; kleur: string; icoon: IcoonNaam; speelbaar: boolean }
>;
export type SpelNaam = keyof typeof SPELLEN;
export const isSpel = (s: string): s is SpelNaam => Object.hasOwn(SPELLEN, s);

/** Koekje met de sets die de host het laatst bekeek, nieuwste eerst. */
export const LAATST_COOKIE = 'mixup_laatst';
export const laatstUit = (c: string | undefined) =>
	(c ?? '').split('.').filter(Boolean).slice(0, 6);
export function onthoudSet(id: string) {
	const nu = document.cookie
		.split('; ')
		.find((c) => c.startsWith(`${LAATST_COOKIE}=`))
		?.split('=')[1];
	const l = [id, ...laatstUit(nu).filter((x) => x !== id)].slice(0, 6);
	document.cookie = `${LAATST_COOKIE}=${l.join('.')}; path=/admin; max-age=31536000; samesite=lax`;
}
