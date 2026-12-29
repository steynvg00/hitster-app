import type { Action } from 'svelte/action';
import { stil } from './rustig.svelte';

/**
 * Muislicht en kantelen voor alle tegels binnen dit vlak. Eén luisteraar voor de hele pagina, want de
 * rand van een tegel licht ook op als de muis er vlak naast zit. Doet niets bij aanraking.
 */
export const licht: Action<HTMLElement> = (vlak) => {
	let kantel: HTMLElement | null = null;
	let klok: ReturnType<typeof setTimeout>;

	function plat() {
		if (!kantel) return;
		clearTimeout(klok);
		kantel.classList.remove('live');
		for (const p of ['--rx', '--ry', '--px', '--py']) kantel.style.removeProperty(p);
		kantel = null;
	}
	function beweeg(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		const kaarten = vlak.querySelectorAll<HTMLElement>('[data-kaart]');
		if (!kaarten.length) return;
		// eerst alles meten, dan pas schrijven
		const plekken = [...kaarten].map((k) => k.parentElement!.getBoundingClientRect());
		kaarten.forEach((k, i) => {
			k.style.setProperty('--mx', `${e.clientX - plekken[i].left}px`);
			k.style.setProperty('--my', `${e.clientY - plekken[i].top}px`);
		});
		vlak.classList.add('muis');

		const doel = (e.target as Element).closest<HTMLElement>('[data-kantel]');
		const kaart = doel?.querySelector<HTMLElement>('[data-kaart]') ?? null;
		if (kaart !== kantel) plat();
		if (!kaart || stil()) return;
		const r = doel!.getBoundingClientRect();
		const x = ((e.clientX - r.left) / r.width) * 2 - 1;
		const y = ((e.clientY - r.top) / r.height) * 2 - 1;
		const sterk = r.width > 620 ? 0.35 : 1;
		kaart.style.setProperty('--ry', `${x * 7 * sterk}deg`);
		kaart.style.setProperty('--rx', `${-y * 6 * sterk}deg`);
		kaart.style.setProperty('--px', String(x));
		kaart.style.setProperty('--py', String(y));
		if (!kantel) {
			kantel = kaart;
			klok = setTimeout(() => kaart.classList.add('live'), 200);
		}
	}
	function weg() {
		vlak.classList.remove('muis');
		plat();
	}
	vlak.addEventListener('pointermove', beweeg);
	vlak.addEventListener('pointerleave', weg);
	return {
		destroy() {
			clearTimeout(klok);
			vlak.removeEventListener('pointermove', beweeg);
			vlak.removeEventListener('pointerleave', weg);
		}
	};
};
