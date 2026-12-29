import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { builderAnon } from '$lib/server/builder/db';
import { isUuid } from '$lib/server/builder/rpc';
import { tvState } from '$lib/server/builder/kern';
import { toClientSpin, type SpinRowLike } from '$lib/builder/rad/rows';

/**
 * TV: leest als anon en UITSLUITEND via builder_tv_state() (vaste lijst
 * publieke velden, migratie 0083) en builder_spin_latest() (0084). Geen
 * admin-client hier, zodat de TV nooit meer ziet dan die functies teruggeven.
 */
export const load: PageServerLoad = async ({ params, depends }) => {
	if (!isUuid(params.gameId)) error(404, 'Spel niet gevonden');
	depends('builder:tv');
	const anon = builderAnon();
	let tv = null;
	let spin = null;
	try {
		tv = await tvState(anon, params.gameId);
		const sp = await anon.rpc('builder_spin_latest', { p_game_id: params.gameId });
		spin = !sp.error && sp.data ? toClientSpin(sp.data as SpinRowLike) : null;
	} catch (e) {
		console.error('[builder] tv', e instanceof Error ? e.message : '');
	}
	return { gameId: params.gameId, tv, spin };
};
