import type { PageServerLoad } from './$types';
import { familieAnon, familiePhotoSecret } from '$lib/server/familie/db';
import { signItems } from '$lib/server/familie/photos';
import { isUuid } from '$lib/server/familie/access';
import { FAMILIE_CONFIG } from '$lib/familie/config';
import type { TvChallenge, TvState } from '$lib/familie/types';
import { toClientSpin, type SpinRowLike } from '$lib/builder/rad/rows';

/**
 * TV: leest als anon en UITSLUITEND via familie_tv_state() — een vaste lijst
 * publieke velden. Geen admin-client hier, zodat de TV nooit meer kan zien dan
 * die functie teruggeeft. Formulierfoto's (`store:<naam>`) worden hier
 * ondertekend (alleen het geheim, geen database-toegang).
 */
export const load: PageServerLoad = async ({ url, depends }) => {
	depends('familie:tv');
	const param = url.searchParams.get('game');
	const gameId = param && isUuid(param) ? param : null;
	const anon = familieAnon();
	const [{ data, error }, ch] = await Promise.all([
		anon.rpc('familie_tv_state', { p_game_id: gameId }),
		// Lopende challenge, zonder antwoorden (vaste veldenlijst in 0084).
		anon.rpc('familie_tv_challenge', { p_game_id: gameId })
	]);
	const tv = (error ? null : (data as TvState | null)) ?? null;
	// Laatste draai aan het rad (0086), voor een TV die midden in een draai laadt.
	let spin = null;
	if (tv?.game_id) {
		const sp = await anon.rpc('builder_spin_latest', { p_game_id: tv.game_id });
		spin = !sp.error && sp.data ? toClientSpin(sp.data as SpinRowLike) : null;
	}
	const raw = (ch.error ? null : (ch.data as TvChallenge | null)) ?? null;
	const challenge = raw && { ...raw, items: signItems(raw.items, familiePhotoSecret()) };
	return {
		tv,
		// Alleen als hij bij het getoonde spel en de lopende beurt hoort.
		challenge:
			tv &&
			challenge &&
			challenge.game_id === tv.game_id &&
			challenge.turn_number === tv.turn_number
				? challenge
				: null,
		error: error?.message ?? ch.error?.message ?? null,
		hintsTotal: FAMILIE_CONFIG.hintsTotaal,
		spin
	};
};
