import { CHALLENGE_TYPES, type ChallengeType } from '$lib/variants';

/** De soorten challenges, met de naam van het logo dat spelers zien. */
export const SOORTEN: Record<ChallengeType, { naam: string; uitleg: string }> = {
	standard: { naam: 'Hitster', uitleg: 'Artiest, titel en jaar raden' },
	anthem: { naam: 'Anthems', uitleg: 'Festival, artiest, titel en jaar raden' },
	label: { naam: 'Icons', uitleg: 'Label, artiest, titel en jaar raden' },
	mashup: { naam: 'Mashups', uitleg: 'Horen welke nummers door elkaar lopen' },
	fragments: { naam: 'Fragments', uitleg: 'Bij elk stukje het nummer noemen' },
	effects: { naam: 'Effects', uitleg: 'Raden terwijl er een effect op het geluid zit' }
};
export const soortNaam = (v: string) =>
	(CHALLENGE_TYPES as readonly string[]).includes(v) ? SOORTEN[v as ChallengeType].naam : v;
