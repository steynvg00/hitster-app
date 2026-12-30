import { fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { createAdminClient } from '$lib/server/supabase';
import { addToTeamScore } from '$lib/server/team-score';

export const load: PageServerLoad = async () => {
	const db = createAdminClient();

	// Load unresolved review requests with related data
	const { data: requests, error } = await db
		.from('review_requests')
		.select('*')
		.eq('resolved', false)
		.order('created_at', { ascending: true });

	if (error || !requests) {
		return { requests: [], loadError: 'Het laden lukte niet. Ververs de pagina.' };
	}

	if (requests.length === 0) return { requests: [], loadError: null };

	// Hydrate with submission + team + challenge data
	const submissionIds = [...new Set(requests.map((r) => r.submission_id))];
	const { data: submissions } = await db
		.from('submissions')
		.select('id, team_id, challenge_id, answers, score, status')
		.in('id', submissionIds);

	const teamIds = [...new Set((submissions ?? []).map((s) => s.team_id))];
	const challengeIds = [...new Set((submissions ?? []).map((s) => s.challenge_id))];

	const [teamsResult, challengesResult] = await Promise.all([
		db.from('teams').select('id, display_name, color').in('id', teamIds),
		db.from('challenges').select('id, title, variant, points_config').in('id', challengeIds)
	]);

	// Build lookup maps
	const subMap = new Map((submissions ?? []).map((s) => [s.id, s]));
	const teamMap = new Map((teamsResult.data ?? []).map((t) => [t.id, t]));
	const challengeMap = new Map((challengesResult.data ?? []).map((c) => [c.id, c]));

	const enriched = requests.map((rr) => {
		const sub = subMap.get(rr.submission_id);
		const team = sub ? teamMap.get(sub.team_id) : null;
		const challenge = sub ? challengeMap.get(sub.challenge_id) : null;

		const submitted = ingevuld(sub?.answers, rr.field_name, rr.track_id);

		return {
			...rr,
			teamName: team?.display_name ?? 'Onbekend team',
			teamColor: team?.color ?? '',
			challengeTitle: challenge?.title ?? 'Onbekende challenge',
			submitted,
			currentScore: sub?.score ?? 0
		};
	});

	return { requests: enriched, loadError: null };
};

type Nummer = { track?: string | null; waarden?: Record<string, string | number> };

/**
 * Wat een team bij dit veld invulde. Een inlevering heeft tabs met per tab een of meer nummers; oudere
 * rijen zijn een lijst nummers of een plat object. Hoort het verzoek bij een nummer dat niet te vinden
 * is, dan staan hier alle antwoorden op dit veld.
 */
function ingevuld(antwoorden: unknown, veld: string, track: string | null): string {
	const nummers: Nummer[] = Array.isArray(antwoorden)
		? antwoorden.flatMap((tab) =>
				(Array.isArray(tab?.source_answers) ? tab.source_answers : [tab]).map(
					(a: Record<string, unknown>) => ({
						track: a?.matched_source_track_id ?? a?.track_id,
						waarden: a?.field_values
					})
				)
			)
		: antwoorden && typeof antwoorden === 'object'
			? [{ waarden: antwoorden as Nummer['waarden'] }]
			: [];
	const precies = track ? nummers.filter((n) => n.track === track) : [];
	return (precies.length ? precies : nummers)
		.map((n) => String(n.waarden?.[veld] ?? '').trim())
		.filter(Boolean)
		.join(' / ');
}

type Db = ReturnType<typeof createAdminClient>;

/**
 * Zet een verzoek op afgehandeld en zegt of dat hier gebeurde. Tikken twee hosts tegelijk, dan telt er
 * maar een: anders krijgt het team de punten dubbel.
 */
async function pak(db: Db, id: string) {
	const { data } = await db
		.from('review_requests')
		.update({ resolved: true })
		.eq('id', id)
		.eq('resolved', false)
		.select('submission_id, field_name')
		.maybeSingle();
	return data;
}
const AL = 'Dit antwoord is al nagekeken.';

export const actions: Actions = {
	approve: async ({ request }) => {
		const db = createAdminClient();
		const data = await request.formData();
		const requestId = String(data.get('request_id') ?? '');
		const punten = Number.parseInt(String(data.get('award_points')), 10) || 0;
		if (!requestId) return fail(400, { error: 'Kies een antwoord.' });
		if (punten < 0 || punten > 100)
			return fail(400, { error: 'Geef een aantal punten van 0 tot en met 100.' });

		const verzoek = await pak(db, requestId);
		if (!verzoek) return fail(409, { error: AL });

		// Twee velden van dezelfde inlevering kunnen tegelijk goedgekeurd worden, dus de score alleen
		// schrijven als hij nog is wat we lazen.
		let sub: { score: number | null; team_id: string; challenge_id: string } | null = null;
		for (let poging = 0; poging < 5 && !sub; poging++) {
			const { data: nu } = await db
				.from('submissions')
				.select('score, team_id, challenge_id')
				.eq('id', verzoek.submission_id)
				.maybeSingle();
			if (!nu) break;
			const schrijf = db
				.from('submissions')
				.update({ score: (nu.score ?? 0) + punten, status: 'review_approved' })
				.eq('id', verzoek.submission_id);
			const { data: gelukt } = await (
				nu.score === null ? schrijf.is('score', null) : schrijf.eq('score', nu.score)
			).select('id');
			if (gelukt?.length) sub = nu;
		}
		if (!sub) {
			await db.from('review_requests').update({ resolved: false }).eq('id', requestId);
			return fail(500, { error: 'Goedkeuren lukte niet. Probeer het nog eens.' });
		}
		if (punten > 0) {
			const geboekt = await addToTeamScore(db, sub.team_id, punten);
			if (!geboekt.ok)
				return fail(500, {
					error:
						'Het antwoord is goedgekeurd, maar de punten kwamen niet bij het team. Geef ze via Bijsturen.'
				});
		}
		await db.from('activity_log').insert({
			event_type: 'review_approved',
			team_id: sub.team_id,
			challenge_id: sub.challenge_id,
			payload: {
				field_name: verzoek.field_name,
				award_points: punten,
				submission_id: verzoek.submission_id
			}
		});
		return { success: true };
	},

	reject: async ({ request }) => {
		const db = createAdminClient();
		const requestId = String((await request.formData()).get('request_id') ?? '');
		if (!requestId) return fail(400, { error: 'Kies een antwoord.' });
		const verzoek = await pak(db, requestId);
		if (!verzoek) return fail(409, { error: AL });
		// een ander veld van deze inlevering kan al goedgekeurd zijn; dat blijft zo
		await db
			.from('submissions')
			.update({ status: 'review_rejected' })
			.eq('id', verzoek.submission_id)
			.neq('status', 'review_approved');
		return { success: true };
	}
};
