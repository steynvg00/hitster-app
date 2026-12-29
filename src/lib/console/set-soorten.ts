import type { Component } from 'svelte';
import {
	Coins,
	Dices,
	FilePlus2,
	Medal,
	Mountain,
	PartyPopper,
	Sparkles,
	Swords,
	Trophy,
	Zap
} from 'lucide-svelte';
import { setPresets } from '$lib/presets/setPresets';

// Letterlijk opgesomd: een lookup in de hele lucide-namespace trekt alle iconen de bundel in.
const ICONEN: Record<string, unknown> = {
	Coins,
	Dices,
	FilePlus2,
	Medal,
	Mountain,
	PartyPopper,
	Sparkles,
	Swords,
	Trophy,
	Zap
};
const BLANCO = setPresets.find((p) => p.slug === 'custom')!;

/** De soort waarmee een set is begonnen. Zonder soort (oude sets) telt hij als blanco. */
export const soortVan = (slug: string | null) => setPresets.find((p) => p.slug === slug) ?? BLANCO;
export const soortIcoon = (naam: string) =>
	(ICONEN[naam] ?? FilePlus2) as Component<{ size?: number }>;
