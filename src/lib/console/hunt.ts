import type { Phase } from '$lib/server/builder/kern';

/** De tekst en kleur van de pil bij een Winterberg-spel. */
export const HUNT_PIL: Record<Phase, [tekst: string, kleur: string]> = {
	klaar: ['Niet actief', ''],
	open: ['Open', 'let-op'],
	bezig: ['Spel loopt', 'aan'],
	gepauzeerd: ['Gestopt en bewaard', 'let-op'],
	afgelopen: ['Gespeeld', '']
};
export const huntLoopt = (f: Phase) => f === 'bezig' || f === 'gepauzeerd';
