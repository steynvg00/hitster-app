import type { ActivityLogRow } from '$lib/types/database';

const NAAM: Record<string, string> = {
	score_reset: 'Score op nul gezet',
	challenge_closed: 'Challenge gesloten',
	team_entry: 'Meegedaan met een tag',
	crown_stolen: 'Kroon veroverd',
	crown_payout: 'Bonus voor de kroon'
};

/** Wat er in de activiteit staat, in gewone taal. */
export function activiteit(a: ActivityLogRow): string {
	const p = (a.payload ?? {}) as Record<string, unknown>;
	const reden = p.reason ? `: ${p.reason}` : '';
	switch (a.event_type) {
		case 'challenge_submit':
			return p.challenge_title
				? `${p.challenge_title} ingeleverd, ${p.score ?? 0} punten`
				: 'Challenge ingeleverd';
		case 'score_adjustment': {
			const n = Number(p.delta ?? 0);
			return `Score aangepast (${n >= 0 ? '+' : ''}${n})${reden}`;
		}
		case 'attempt_reset':
			return `Challenge teruggezet (${-Number(p.score_deducted ?? 0) || 0} punten)${reden}`;
		case 'host_powerup_granted':
			return `${p.powerup_name ?? 'Powerup'} gekregen van de host${reden}`;
		case 'host_time_granted':
			return `${p.seconds ?? '?'} seconden erbij${reden}`;
		default:
			return NAAM[a.event_type] ?? a.event_type.replace(/_/g, ' ');
	}
}

/** Vandaag alleen de tijd, daarvoor met de dag erbij. */
export function wanneer(iso: string): string {
	const d = new Date(iso);
	const tijd = d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
	return d.toDateString() === new Date().toDateString()
		? tijd
		: `${d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })} ${tijd}`;
}
