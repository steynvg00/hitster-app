/**
 * Familie-editie · register van challengetypes en de beloning.
 *
 * Een nieuw type: maak een ChallengeType (zie types.ts) en zet het in
 * CHALLENGE_TYPES. De rest (starten, opslaan, deadline, beoordelen, TV) is
 * type-onafhankelijk.
 */
import { FAMILIE_CONFIG, type ChallengeConfig } from '../config.ts';
import { personSelectChallenge } from './person-select.ts';
import type { ChallengeType, GenerateContext, StoredItem } from './types.ts';

export const wieIsDit = personSelectChallenge({
	kind: 'wie-is-dit',
	title: 'Wie is dit?',
	prompt: 'Kies bij elke foto wie het is. Elke naam mag één keer.',
	factKind: 'photo'
});

export const wieZeiDit = personSelectChallenge({
	kind: 'wie-zei-dit',
	title: 'Wie zei dit?',
	prompt: 'Kies bij elke zin wie hem zei. Elke naam mag één keer.',
	factKind: 'quote'
});

export const CHALLENGE_TYPES: readonly ChallengeType[] = [wieIsDit, wieZeiDit];

export function challengeType(kind: string): ChallengeType | null {
	return CHALLENGE_TYPES.find((t) => t.kind === kind) ?? null;
}

/** Titel voor TV en console; onbekend type → het type zelf. */
export function challengeTitle(kind: string): string {
	return challengeType(kind)?.title ?? kind;
}

/**
 * Willekeurig type, maar alleen uit de types die met deze familie iets kunnen
 * maken. null: geen enkel type kan (bijvoorbeeld: nog geen familie ingeladen).
 */
export function generateRandom(
	ctx: GenerateContext,
	types: readonly ChallengeType[] = CHALLENGE_TYPES
): { type: ChallengeType; items: StoredItem[] } | null {
	const pool = [...types];
	while (pool.length) {
		const i = Math.floor(ctx.rng() * pool.length);
		const [type] = pool.splice(i, 1);
		const items = type.generate(ctx);
		if (items && items.length) return { type, items };
	}
	return null;
}

/** Munten voor een uitslag: per goed, bonus bij alles goed, nooit onder het minimum. */
export function reward(
	correct: number,
	total: number,
	config: ChallengeConfig = FAMILIE_CONFIG
): number {
	const c = config.challenge;
	const earned = correct * c.perGoed + (total > 0 && correct === total ? c.bonusAllesGoed : 0);
	return Math.max(c.minimum, earned);
}
