import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminClient } from '$lib/server/supabase';
import { laadSets } from '$lib/server/sets-lijst';
import { setPresets } from '$lib/presets/setPresets';
import { LAATST_COOKIE, laatstUit } from '$lib/console/spellen';

export const load: PageServerLoad = async ({ cookies }) => {
	const sets = await laadSets(createAdminClient());
	const laatst = laatstUit(cookies.get(LAATST_COOKIE))
		.flatMap((id) => sets.find((s) => s.id === id) ?? [])
		.slice(0, 3);
	return { laatst, nieuwste: sets.slice(0, 3) };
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
