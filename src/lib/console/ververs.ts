import { invalidateAll } from '$app/navigation';
import { navigating } from '$app/state';

/**
 * Ververst de pagina na een live bericht. Niet als je net naar een andere pagina gaat: SvelteKit
 * breekt die stap dan af, en je blijft bijvoorbeeld na "Open voor spelers" op de setpagina staan.
 */
export const ververs = async () => {
	if (!navigating.to) await invalidateAll();
};
