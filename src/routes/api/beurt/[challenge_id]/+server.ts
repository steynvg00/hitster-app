import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient } from '$lib/server/supabase';
import { attemptEndsAt, loadTimeBonuses } from '$lib/server/attempt-deadline';

/**
 * De stand van de eigen beurt: welke poging, afgelopen of niet, hoeveel tijd nog.
 *
 * De telefoon hoort dit normaal via realtime, maar een vergrendelde of even
 * weggevallen telefoon mist die berichten en krijgt ze niet alsnog. Hiermee
 * vraagt hij het na. `remainingMs` is een duur en geen tijdstip, zodat een
 * telefoon met een verkeerde klok toch goed aftelt.
 */
export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.teamId) error(401, 'Geen team');
	const db = createAdminClient();

	const [attemptRes, challengeRes] = await Promise.all([
		db
			.from('challenge_attempts')
			.select('id, team_id, challenge_id, started_at, ended_at, timer_override_seconds')
			.eq('challenge_id', params.challenge_id)
			.eq('team_id', locals.teamId)
			.maybeSingle(),
		db.from('challenges').select('timer_seconds').eq('id', params.challenge_id).maybeSingle()
	]);
	// Een leesfout is iets anders dan "geen beurt": dat laatste stuurt de telefoon
	// terug naar het startscherm.
	if (attemptRes.error || challengeRes.error) error(503, 'Even niet te lezen');

	const attempt = attemptRes.data;
	const headers = { 'cache-control': 'no-store' };
	if (!attempt) return json({ attemptId: null, ended: false, remainingMs: null }, { headers });

	const bonus = (await loadTimeBonuses(db, [attempt])).get(attempt.id) ?? 0;
	const endsAt = attemptEndsAt(attempt, challengeRes.data?.timer_seconds, bonus);
	return json(
		{
			attemptId: attempt.id,
			ended: attempt.ended_at !== null,
			remainingMs: endsAt === null ? null : endsAt - Date.now()
		},
		{ headers }
	);
};
