import type { SetRegel } from '$lib/server/sets-lijst';
import { soortVan } from './set-soorten';

const aantal = (n: number, een: string, meer: string) => `${n} ${n === 1 ? een : meer}`;
export const setTekst = (s: SetRegel) =>
	`${aantal(s.team_count, 'team', 'teams')}, ${aantal(s.challenge_count, 'challenge', 'challenges')}, ${soortVan(s.preset_slug).name}`;

const FASE: Record<string, [string, string]> = {
	joining: ['Wachtkamer open', 'let-op'],
	playing: ['Spel loopt', 'aan'],
	recap: ['Recap', 'let-op']
};
export const setPil = (
	s: Pick<SetRegel, 'status' | 'play_state'>
): [tekst: string, kleur: string] =>
	s.status === 'active' ? (FASE[s.play_state ?? 'joining'] ?? FASE.joining) : ['Niet actief', ''];
