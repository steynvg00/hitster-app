import type { User } from '@supabase/supabase-js';
import { isAvatar, NAAM_MAX, STANDAARD_AVATAR } from '$lib/console/avatars';

export type HostProfiel = { naam: string; avatar: string };

/**
 * Naam en avatar van de host in de console. Ze staan in de metadata van het account, onder eigen
 * sleutels: `full_name` en `avatar_url` komen van Google en worden bij elke login overschreven.
 */
export function hostProfiel(user: User | null): HostProfiel {
	const meta = user?.user_metadata ?? {};
	const eigen = typeof meta.mixup_naam === 'string' ? meta.mixup_naam.trim() : '';
	const google = typeof meta.full_name === 'string' ? meta.full_name.trim() : '';
	return {
		naam: (eigen || google || user?.email?.split('@')[0] || 'Host').slice(0, NAAM_MAX),
		avatar: isAvatar(meta.mixup_avatar) ? meta.mixup_avatar : STANDAARD_AVATAR
	};
}
