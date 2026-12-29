import type { Uitslag } from '$lib/server/uitslagen';

export const STAND: Record<Uitslag['stand'], [tekst: string, kleur: string]> = {
	bezig: ['Spel loopt', 'aan'],
	gepauzeerd: ['Gepauzeerd', 'let-op'],
	afgelopen: ['Afgelopen', '']
};
export const punten = (n: number) => `${n} ${n === 1 ? 'punt' : 'punten'}`;
export const dag = (iso: string | null) =>
	iso
		? new Date(iso).toLocaleDateString('nl-NL', {
				day: 'numeric',
				month: 'long',
				...(new Date(iso).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' })
			})
		: 'Datum onbekend';
export function duur(minuten: number): string {
	const u = Math.floor(minuten / 60);
	const m = minuten % 60;
	if (!u) return `${m} ${m === 1 ? 'minuut' : 'minuten'}`;
	return `${u} uur${m ? ` en ${m} ${m === 1 ? 'minuut' : 'minuten'}` : ''}`;
}

/** Van oude potjes zijn soms geen punten bewaard; die tellen niet mee bij wie wint. */
export const heeftPunten = (u: Uitslag) => u.teams.some((t) => t.score > 0);

export const winnaars = (u: Uitslag) =>
	u.stand === 'afgelopen' ? u.teams.filter((t) => t.plek === 1 && t.score > 0) : [];

/** Een zin over hoe het ervoor staat of afliep. */
export function zin(u: Uitslag): string {
	const [een, twee] = u.teams;
	if (!een?.score) return u.stand === 'afgelopen' ? 'Geen punten bewaard' : 'Nog geen punten';
	const eerste = u.teams.filter((t) => t.plek === 1);
	if (u.stand === 'afgelopen')
		return eerste.length > 1
			? `Gelijkspel tussen ${eerste.map((t) => t.naam).join(' en ')}`
			: `${een.naam} won met ${punten(een.score)}`;
	return twee?.score === een.score
		? `${een.naam} en ${twee.naam} staan gelijk`
		: `${een.naam} staat voor met ${punten(een.score)}`;
}

export type Vriend = {
	naam: string;
	gespeeld: number;
	gewonnen: number;
	keren: { uitslag: Uitslag; teamId: string }[];
};
const sleutel = (naam: string) => naam.trim().toLowerCase();

/** Iedereen die meedeed, wie het vaakst won eerst. Dezelfde naam telt als dezelfde vriend. */
export function vrienden(uitslagen: Uitslag[]): Vriend[] {
	const m = new Map<string, Vriend>();
	for (const u of uitslagen.filter(heeftPunten)) {
		const w = winnaars(u);
		const gehad = new Set<string>();
		for (const t of u.teams)
			for (const n of t.spelers) {
				const k = sleutel(n);
				if (!k || gehad.has(k)) continue;
				gehad.add(k);
				const v = m.get(k) ?? { naam: n.trim(), gespeeld: 0, gewonnen: 0, keren: [] };
				m.set(k, v);
				v.keren.push({ uitslag: u, teamId: t.id });
				if (u.stand !== 'afgelopen') continue;
				v.gespeeld++;
				if (w.some((x) => x.id === t.id)) v.gewonnen++;
			}
	}
	return [...m.values()].sort(
		(a, b) =>
			b.gewonnen - a.gewonnen || a.gespeeld - b.gespeeld || a.naam.localeCompare(b.naam, 'nl')
	);
}
export const zelfde = (a: string, b: string) => sleutel(a) === sleutel(b);
