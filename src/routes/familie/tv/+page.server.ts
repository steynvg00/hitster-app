import type { PageServerLoad } from './$types';
import { familieAnon } from '$lib/server/familie/db';
import { isUuid } from '$lib/server/familie/access';
import { FAMILIE_CONFIG } from '$lib/familie/config';
import type { TvState } from '$lib/familie/types';

/**
 * TV: leest als anon en UITSLUITEND via familie_tv_state() — een vaste lijst
 * publieke velden. Geen admin-client hier, zodat de TV nooit meer kan zien dan
 * die functie teruggeeft.
 */
export const load: PageServerLoad = async ({ url, depends }) => {
	depends('familie:tv');
	const param = url.searchParams.get('game');
	const gameId = param && isUuid(param) ? param : null;
	const { data, error } = await familieAnon().rpc('familie_tv_state', { p_game_id: gameId });
	return {
		tv: (error ? null : (data as TvState | null)) ?? null,
		error: error?.message ?? null,
		hintsTotal: FAMILIE_CONFIG.hintsTotaal
	};
};
