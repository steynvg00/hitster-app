import { fail } from '@sveltejs/kit';
import type { Actions } from './$types';
import { isAvatar, NAAM_MAX } from '$lib/console/avatars';
import { createPublicClient } from '$lib/server/supabase';

export const actions: Actions = {
	bewaar: async ({ request, cookies, locals }) => {
		if (!locals.user) return fail(401, { error: 'Log opnieuw in.' });
		const fd = await request.formData();
		const naam = String(fd.get('naam') ?? '')
			.trim()
			.slice(0, NAAM_MAX);
		const avatar = fd.get('avatar');
		if (!naam) return fail(400, { error: 'Vul een naam in.' });
		if (!isAvatar(avatar)) return fail(400, { error: 'Kies een avatar uit de lijst.' });

		// Met de sessie van de host zelf, dus niemand kan hiermee het profiel van een ander veranderen.
		const { error } = await createPublicClient(cookies).auth.updateUser({
			data: { mixup_naam: naam, mixup_avatar: avatar }
		});
		if (error) return fail(500, { error: 'Bewaren lukte niet. Probeer het nog een keer.' });
		return { bewaard: true };
	}
};
