// Hulpjes voor de pagina van een lopend spel.
import type { PageData } from '../../../../routes/admin/play/[id]/$types';
import type { ScoreBreakdown } from '$lib/types/index.js';

export type Live = NonNullable<PageData['live']>;
export type Challenge = Live['challenges'][number];

/** Hoe ver een team met een challenge is. */
export type Cel =
	| { soort: 'open' }
	| { soort: 'bezig'; rest: number | null }
	| { soort: 'klaar'; punten: number };

export const beurtVan = (l: Live, ch: string, team: string) =>
	l.attempts.find((a) => a.challenge_id === ch && a.team_id === team);
export const inleveringVan = (l: Live, ch: string, team: string) =>
	l.submissions.find((s) => s.challenge_id === ch && s.team_id === team);

export function cel(l: Live, ch: Challenge, team: string, nu: number): Cel {
	const beurt = beurtVan(l, ch.id, team);
	const klaar = inleveringVan(l, ch.id, team);
	if (klaar?.is_final || beurt?.ended_at) return { soort: 'klaar', punten: klaar?.score ?? 0 };
	if (!beurt) return { soort: 'open' };
	const sec = beurt.timer_override_seconds ?? ch.timer_seconds ?? 0;
	if (sec <= 0) return { soort: 'bezig', rest: null };
	const eind = Date.parse(beurt.started_at) + (sec + (l.timeBonuses[beurt.id] ?? 0)) * 1000;
	return { soort: 'bezig', rest: Math.max(0, Math.floor((eind - nu) / 1000)) };
}

/** De challenge waar een team nu op zit. */
export const lopend = (l: Live, team: string) =>
	l.challenges.find((c) => cel(l, c, team, 0).soort === 'bezig') ?? null;
/** Challenges waar een team een beurt of een inlevering op heeft. */
export const terugTeZetten = (l: Live, team: string) =>
	l.challenges.filter((c) => beurtVan(l, c.id, team) || inleveringVan(l, c.id, team));

type Vak = { waarden: [veld: string, antwoord: string, punten: number][] };
type RuweTab = {
	source_answers?: { field_values?: Record<string, unknown>; scored?: Record<string, number> }[];
	breakdown?: ScoreBreakdown;
};

/** De antwoorden van een inlevering, met de opbouw van de punten. Oude vormen geven een lege lijst. */
export function antwoorden(ruw: unknown): { vakken: Vak[]; opbouw: ScoreBreakdown | null } {
	if (!Array.isArray(ruw)) return { vakken: [], opbouw: null };
	const tabs = ruw as RuweTab[];
	return {
		vakken: tabs.flatMap((t) =>
			(Array.isArray(t.source_answers) ? t.source_answers : []).map((a) => ({
				waarden: Object.entries(a.field_values ?? {}).map(([veld, w]): [string, string, number] => [
					veld,
					String(w ?? ''),
					a.scored?.[veld] ?? 0
				])
			}))
		),
		opbouw: tabs[0]?.breakdown ?? null
	};
}

export const VELD: Record<string, string> = {
	artist: 'Artiest',
	title: 'Titel',
	year: 'Jaar',
	vocal_source: 'Bron van de vocal',
	label: 'Label',
	festival: 'Festival',
	grouping: 'Welke fragmenten'
};

/** De opbouw in gewone taal; wat niets doet blijft weg. */
export function opbouwTekst(b: ScoreBreakdown): string[] {
	const keer = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
	const uit = [`${b.base} voor de antwoorden`];
	if (b.difficulty_multiplier !== 1) uit.push(`moeilijkheid keer ${keer(b.difficulty_multiplier)}`);
	if (b.round_multiplier !== 1) uit.push(`telt ${keer(b.round_multiplier)} keer`);
	if (b.comeback_multiplier !== 1) uit.push(`inhaalbonus keer ${keer(b.comeback_multiplier)}`);
	if (b.streak_bonus) uit.push(`${b.streak_bonus} voor de reeks`);
	if (b.speed_bonus) uit.push(`${b.speed_bonus} voor snelheid`);
	if (b.bonus_powerup) uit.push(`${b.bonus_powerup} uit powerups`);
	if (b.powerup_multipliers?.length)
		uit.push(`powerups keer ${b.powerup_multipliers.map(keer).join(' en ')}`);
	if (b.double_down)
		uit.push(
			`Double Down ${b.double_down.hit ? 'gehaald' : 'gemist'}: ${b.double_down.predicted_pct}% voorspeld, ${b.double_down.score_pct}% gehaald, keer ${keer(b.double_down.multiplier)}`
		);
	return uit;
}
