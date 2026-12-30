import { fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { createAdminClient } from '$lib/server/supabase';
import { clearCrownAndPowerups } from '$lib/server/reset';
import { TEAM_COLOR_ORDER } from '$lib/server/randomize';
import { adjustTeamScore } from '$lib/server/host-tools';

export const load: PageServerLoad = async () => {
	const db = createAdminClient();

	const [teamsResult, subsResult] = await Promise.all([
		db.from('teams').select('id, color, display_name, score, photo_url'),
		db.from('submissions').select('team_id')
	]);

	const teams = teamsResult.data ?? [];
	const subs = subsResult.data ?? [];

	const subCount: Record<string, number> = {};
	for (const s of subs) {
		subCount[s.team_id] = (subCount[s.team_id] ?? 0) + 1;
	}

	return {
		teams: teams
			.map((t) => ({ ...t, submissionCount: subCount[t.id] ?? 0 }))
			.sort((a, b) => TEAM_COLOR_ORDER.indexOf(a.color) - TEAM_COLOR_ORDER.indexOf(b.color))
	};
};

/** De set die open staat. In de recap ligt de volgorde vast zodra het eerste team onthuld is. */
async function openSpel(db: ReturnType<typeof createAdminClient>) {
	const { data } = await db
		.from('game_sets')
		.select('id, play_state, recap_reveal_index')
		.eq('status', 'active')
		.limit(1);
	const s = data?.[0];
	return {
		id: s?.id ?? null,
		vast: s?.play_state === 'recap' && (s.recap_reveal_index ?? 0) > 0
	};
}
const VAST = 'De eindstand wordt al onthuld, dus de punten liggen vast.';

export const actions: Actions = {
	adjustScore: async ({ request, locals }) => {
		const db = createAdminClient();
		const data = await request.formData();
		const team_id = String(data.get('team_id') ?? '');
		const delta = Number.parseInt(String(data.get('delta')), 10);
		if (!team_id || !delta)
			return fail(400, { error: 'Vul in hoeveel punten erbij of eraf gaan.' });
		const set = await openSpel(db);
		if (set.vast) return fail(400, { error: VAST });
		const res = await adjustTeamScore(db, {
			teamId: team_id,
			setId: set.id,
			delta,
			reason: String(data.get('reason') ?? ''),
			actor: { id: locals.user?.id ?? null, email: locals.user?.email ?? null }
		});
		if (!res.ok) return fail(400, { error: res.error });
		return { success: true };
	},

	resetScore: async ({ request }) => {
		const db = createAdminClient();
		const team_id = String((await request.formData()).get('team_id') ?? '');
		if (!team_id) return fail(400, { error: 'Kies een team.' });
		if ((await openSpel(db)).vast) return fail(400, { error: VAST });

		const { data: team } = await db.from('teams').select('score').eq('id', team_id).single();
		const { error } = await db.from('teams').update({ score: 0 }).eq('id', team_id);
		if (error) return fail(500, { error: 'De score op nul zetten lukte niet.' });
		await db.from('activity_log').insert({
			event_type: 'score_reset',
			team_id,
			payload: { old_score: team?.score ?? 0, reason: 'manual reset by host' }
		});
		return { success: true };
	},

	updateDisplayName: async ({ request }) => {
		const db = createAdminClient();
		const data = await request.formData();

		const team_id = data.get('team_id') as string;
		const display_name = (data.get('display_name') as string)?.trim();

		if (!team_id || !display_name) return fail(400, { error: 'Vul een teamnaam in.' });

		const { error } = await db.from('teams').update({ display_name }).eq('id', team_id);
		if (error) return fail(500, { error: 'Bewaren lukte niet.' });
		return { success: true };
	},

	resetEverything: async () => {
		const db = createAdminClient();

		// Active set ids — crown/powerup/effect clearing is scoped to these,
		// matching the documented soft-reset SQL (CLAUDE.md) but narrowed to
		// active sets rather than every game_sets row ever created.
		const { data: activeSets } = await db.from('game_sets').select('id').eq('status', 'active');
		const activeSetIds = (activeSets ?? []).map((s) => s.id);

		await Promise.all([
			db.from('submissions').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
			db.from('review_requests').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
			db.from('activity_log').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
			db.from('challenge_attempts').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
			db
				.from('teams')
				.update({
					score: 0,
					current_streak: 0,
					held_powerups: [] as never,
					last_threshold_crossed: 0
				} as never)
				.neq('id', '00000000-0000-0000-0000-000000000000')
		]);

		// Crown/powerup hygiene via the shared helper, per active set.
		// teamIds: [] — the global teams update above already zeroed the
		// powerup fields for every team.
		const errors: string[] = [];
		for (const setId of activeSetIds) {
			errors.push(...(await clearCrownAndPowerups(db, setId, [], 'resetEverything')));
		}
		if (errors.length > 0) return fail(500, { error: `Wissen lukte niet: ${errors.join('; ')}` });

		await db
			.from('challenges')
			.update({ status: 'active', is_active: true })
			.neq('status', 'active');

		return { success: true };
	},

	uploadPhoto: async ({ request }) => {
		const db = createAdminClient();
		const formData = await request.formData();
		const teamId = formData.get('team_id') as string | null;
		const file = formData.get('photo') as File | null;

		if (!teamId) return fail(400, { error: 'Kies een team.' });
		if (!file || file.size === 0) return fail(400, { error: 'Kies een foto.' });
		if (!file.type.startsWith('image/')) return fail(400, { error: 'Dit is geen foto.' });
		if (file.size > 2 * 1024 * 1024)
			return fail(400, { error: 'De foto is te groot. Hij mag 2 MB zijn.' });

		const ext = file.name.split('.').pop() ?? 'jpg';
		const path = `${teamId}.${ext}`;

		const { error: uploadErr } = await db.storage
			.from('team-photos')
			.upload(path, file, { contentType: file.type, upsert: true });

		if (uploadErr) return fail(500, { error: 'De foto bewaren lukte niet.' });

		const { data: urlData } = db.storage.from('team-photos').getPublicUrl(path);
		const photo_url = urlData.publicUrl;

		const { error: updateErr } = await db
			.from('teams')
			.update({ photo_url } as never)
			.eq('id', teamId);
		if (updateErr) return fail(500, { error: 'De foto bewaren lukte niet.' });

		return { success: true };
	}
};
