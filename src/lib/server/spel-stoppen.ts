import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '$lib/types/database';
import { getRevealableBattles, resolveBattlesForRecap } from '$lib/server/battle';
import { awardCrownPayout } from '$lib/server/crown';
import { planRecapEntry } from '$lib/recap-flow';

/**
 * Een lopend spel stoppen: van spelen naar recap. De enige plek waar dat gebeurt, of de host nu zelf
 * stopt of de tijd om is, zodat battles en de kroonbonus altijd meetellen. Geeft een foutmelding of null.
 */
export async function stopSpel(db: SupabaseClient<Database>, id: string): Promise<string | null> {
	const { data: set } = await db
		.from('game_sets')
		.select('status, play_state')
		.eq('id', id)
		.maybeSingle();
	if (set?.status !== 'active') return 'Deze set staat niet open.';
	if (set.play_state === 'recap') return 'De recap is al begonnen.';
	if (set.play_state !== 'playing') return 'Het spel is nog niet gestart.';

	// Eerst de battles beslechten, dan pas naar recap: geen scherm mag een recap zien met een open battle.
	// Lukt het niet, dan gaat de recap toch door en valt die battle weg uit de onthulling.
	let fase: 'pending' | 'battle_reveal' = 'pending';
	try {
		await resolveBattlesForRecap(db, id);
		fase = planRecapEntry((await getRevealableBattles(db, id)).length);
	} catch (err) {
		console.error('[stopSpel] battles beslechten lukte niet, recap gaat door', err);
	}

	// Alleen wie de stand echt omzet, betaalt de kroon uit: twee schermen kunnen tegelijk stoppen.
	const { data: gewisseld, error } = await db
		.from('game_sets')
		.update({
			play_state: 'recap',
			recap_state: fase,
			battle_reveal_index: 0,
			ended_at: new Date().toISOString(),
			tv_scherm: null
		})
		.eq('id', id)
		.eq('play_state', 'playing')
		.select('id');
	if (error) return 'Het spel stoppen lukte niet.';
	if (gewisseld?.length) await awardCrownPayout(db, id);
	return null;
}
