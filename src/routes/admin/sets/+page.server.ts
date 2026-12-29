import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminClient } from '$lib/server/supabase';
import { setPresets } from '$lib/presets/setPresets';

export const load: PageServerLoad = async () => {
	const db = createAdminClient();
	const [{ data: sets }, { data: challenges }, { data: spelers }] = await Promise.all([
		db
			.from('game_sets')
			.select('id, name, description, status, play_state, team_count, preset_slug, created_at')
			.order('created_at', { ascending: false }),
		db.from('set_challenges').select('set_id'),
		db.from('players').select('set_id').not('set_id', 'is', null)
	]);
	const tel = (rijen: { set_id: string | null }[] | null) => {
		const n: Record<string, number> = {};
		for (const r of rijen ?? []) if (r.set_id) n[r.set_id] = (n[r.set_id] ?? 0) + 1;
		return n;
	};
	const nChallenges = tel(challenges);
	const nSpelers = tel(spelers);
	return {
		sets: (sets ?? []).map((s) => ({
			...s,
			challenge_count: nChallenges[s.id] ?? 0,
			player_count: nSpelers[s.id] ?? 0
		}))
	};
};

export const actions: Actions = {
	createFromPreset: async ({ request, locals }) => {
		const db = createAdminClient();
		const formData = await request.formData();
		const slug = formData.get('slug') as string;
		const preset = setPresets.find((p) => p.slug === slug);
		if (!preset || preset.status !== 'ready') {
			return fail(400, { error: 'Deze soort kun je nog niet kiezen.' });
		}

		const insertData = {
			name: preset.naam ? `Nieuwe set (${preset.naam})` : 'Nieuwe set',
			status: 'inactive' as const,
			play_state: 'joining' as const,
			team_count: preset.defaults?.team_count ?? 6,
			total_timer_seconds: preset.defaults?.total_timer_seconds ?? null,
			powerups_enabled: preset.defaults?.powerups_enabled ?? false,
			powerup_mode: preset.defaults?.powerup_mode ?? ('threshold' as const),
			powerup_config: (preset.defaults?.powerup_config ?? {
				thresholds_percent: [25, 50, 75]
			}) as never,
			preset_slug: preset.slug,
			created_by: locals.user?.id ?? null
		};

		const { data, error } = await db.from('game_sets').insert(insertData).select('id').single();

		if (error || !data) return fail(500, { error: error?.message ?? 'De set maken lukte niet.' });

		redirect(303, `/admin/sets/${data.id}`);
	}
};
