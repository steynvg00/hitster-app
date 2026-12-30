import type { ActivityLogRow } from '$lib/types/database';

const NAAM: Record<string, string> = {
	score_reset: 'Score op nul gezet',
	challenge_closed: 'Challenge gesloten',
	team_entry: 'Meegedaan met een tag',
	crown_stolen: 'Kroon veroverd',
	crown_payout: 'Bonus voor de kroon',
	penalty_shot: 'Moet een shot nemen',
	review_approved: 'Antwoord goedgekeurd bij het nakijken'
};

/** Wat er in de activiteit staat, in gewone taal. `teams` zijn de namen per id. */
export function activiteit(a: ActivityLogRow, teams: Record<string, string> = {}): string {
	const p = (a.payload ?? {}) as Record<string, unknown>;
	const wie = (id: unknown) => teams[String(id)] ?? 'een ander team';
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
		case 'lucky_dice':
			return `Gooide ${p.roll ?? '?'} met de dobbelsteen en kreeg die punten`;
		case 'battle_award':
			return `Plek ${p.rank ?? '?'} in de battle`;
		case 'give_a_shot':
			return `Gaf een shot aan ${wie(p.target_team_id)}`;
		case 'freeze':
			return `Bevroor de klok van ${wie(p.target_team_id)}`;
		case 'time_drain':
			return `Pakte tijd af van ${wie(p.target_team_id)}`;
		case 'tap_to_break':
			return `Zette het scherm van ${wie(p.target_team_id)} op slot`;
		case 'shield_block':
			return `Hield een aanval van ${wie(p.source_team_id)} tegen`;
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
