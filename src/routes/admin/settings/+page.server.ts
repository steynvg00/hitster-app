import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminClient } from '$lib/server/supabase';
import { DEFAULT_FIELD_MAX, VARIANT_FIELDS } from '$lib/server/scoring';

type Config = { field_points?: Record<string, number> } | null;

export const load: PageServerLoad = async ({ parent, locals }) => {
	const db = createAdminClient();
	const { isSuperAdmin } = await parent();
	const [{ data: rijen }, { data: hosts }] = await Promise.all([
		db.from('variant_defaults').select('variant, points_config'),
		isSuperAdmin
			? db.from('host_whitelist').select('id, email, is_super_admin').order('added_at')
			: { data: null }
	]);
	const mijn = locals.user?.email?.toLowerCase();
	return {
		punten: Object.entries(VARIANT_FIELDS).map(([soort, velden]) => {
			const p = (rijen?.find((r) => r.variant === soort)?.points_config as Config)?.field_points;
			return {
				soort,
				velden: velden.map((v) => [v, p?.[v] ?? DEFAULT_FIELD_MAX[v] ?? 5] as [string, number])
			};
		}),
		/** Alleen een beheerder ziet wie er mag inloggen. */
		hosts: hosts
			?.map((h) => ({ ...h, jij: h.email.toLowerCase() === mijn }))
			.sort((a, b) => Number(b.jij) - Number(a.jij))
	};
};

export const actions: Actions = {
	/** Alleen de punten; de bonus voor reeksen en de uitleg blijven staan. */
	punten: async ({ request }) => {
		const db = createAdminClient();
		const fd = await request.formData();
		const soort = String(fd.get('soort') ?? '');
		if (!Object.hasOwn(VARIANT_FIELDS, soort)) return fail(400, { error: 'Onbekende soort.' });
		const field_points: Record<string, number> = {};
		for (const v of VARIANT_FIELDS[soort]) {
			const n = Number(fd.get(`punten_${v}`));
			if (!Number.isInteger(n) || n < 0 || n > 100)
				return fail(400, { error: 'Vul een heel getal van 0 tot en met 100 in.' });
			field_points[v] = n;
		}
		const { data: nu } = await db
			.from('variant_defaults')
			.select('points_config')
			.eq('variant', soort)
			.maybeSingle();
		const points_config = { ...((nu?.points_config as Config) ?? {}), field_points };
		const { error } = await db
			.from('variant_defaults')
			.upsert({ variant: soort, points_config }, { onConflict: 'variant' });
		if (error) return fail(500, { error: 'Bewaren lukte niet.' });
		return { success: true };
	}
};
