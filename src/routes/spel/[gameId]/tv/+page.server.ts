import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { builderAdmin, builderAnon } from '$lib/server/builder/db';
import { isUuid } from '$lib/server/builder/rpc';
import { tvState } from '$lib/server/builder/kern';
import { laadTv } from '$lib/server/winterberg/regie';
import { toClientSpin, type SpinRowLike } from '$lib/builder/rad/rows';

/**
 * TV: leest als anon en UITSLUITEND via builder_tv_state() (vaste lijst
 * publieke velden, migratie 0083) en builder_spin_latest() (0084). Zo ziet de TV
 * nooit meer dan die functies teruggeven.
 *
 * Winterberg heeft een eigen TV. Die krijgt alleen wat laadTv() samenstelt: namen,
 * munten en tegels, nooit de plek van de schat of de kaarten van de teams.
 */
export const load: PageServerLoad = async ({ params, depends }) => {
	if (!isUuid(params.gameId)) error(404, 'Spel niet gevonden');
	depends('builder:tv');
	let hunt = null;
	try {
		hunt = await laadTv(builderAdmin(), params.gameId);
	} catch (e) {
		console.error('[winterberg] tv', e instanceof Error ? e.message : '');
		error(503, 'De tv krijgt even geen verbinding. Ververs de pagina.');
	}
	if (hunt) return { gameId: params.gameId, hunt, tv: null, spin: null };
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
	return { gameId: params.gameId, hunt: null, tv, spin };
};
