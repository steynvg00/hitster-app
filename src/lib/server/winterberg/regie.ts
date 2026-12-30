/**
 * De regie van een Winterberg-spel: wat er op de tv staat, wie er in de wachtkamer is, de
 * startvolgorde en het bijsturen. Net als de rest zijn het bouwsteen-standen in de kern.
 */
import { loadBlockState, loadGame, type GameRow } from '$lib/server/builder/kern';
import type { RpcClient } from '$lib/server/builder/rpc';
import type { Ingreep } from '$lib/winterberg/bijsturen';
import { TEAMS } from '$lib/winterberg/gegevens';
import type { HuntTv, Keuze } from '$lib/winterberg/tv';
import { hostVan, laadInstellingen, laadStand, pasBlokAan, type Namen, type Stand } from './opslag';

const REGIE = 'winterberg.regie';
const KAMER = 'winterberg.kamer';
const INGREPEN = 'winterberg.ingrepen';

// ── regie ───────────────────────────────────────────────────────────────────

export type Regie = {
	keuze: Keuze;
	join: 'qr' | 'nfc';
	/** Bepaalt de host de startvolgorde met de puzzel? Zo niet, dan trekt de iPad hem. */
	volg: boolean;
	/** Teamnamen op volgorde, leeg zolang die niet vaststaat. */
	volgorde: string[];
};
const REGIE_LEEG: Regie = { keuze: null, join: 'qr', volg: true, volgorde: [] };

export async function laadRegie(db: RpcClient, gameId: string): Promise<Regie> {
	return { ...REGIE_LEEG, ...(await loadBlockState<Regie>(db, gameId, REGIE))?.state };
}
export const schrijfRegie = (db: RpcClient, gameId: string, nieuw: Partial<Regie>) =>
	pasBlokAan<Regie>(db, gameId, REGIE, (nu) => ({ ...REGIE_LEEG, ...nu, ...nieuw }));

export const isVolgorde = (l: string[]) =>
	l.length === TEAMS.length && TEAMS.every((t) => l.includes(t.naam));
/** De vastgelegde volgorde voor de iPad; leeg betekent dat het spel zelf trekt. */
export const vasteVolgorde = (r: Regie) => (r.volg && isVolgorde(r.volgorde) ? r.volgorde : []);

// ── wachtkamer ──────────────────────────────────────────────────────────────

export type Binnen = { id: string; naam: string; team: string };
type Kamer = { spelers: Binnen[] };
const VOL = 40;

export const laadKamer = async (db: RpcClient, gameId: string): Promise<Binnen[]> =>
	(await loadBlockState<Kamer>(db, gameId, KAMER))?.state.spelers ?? [];

/** Een telefoon komt binnen. Kiest die later een andere naam, dan vervangt dat de vorige. */
export async function komBinnen(db: RpcClient, gameId: string, s: Binnen) {
	let vol = false;
	const r = await pasBlokAan<Kamer>(db, gameId, KAMER, (nu) => {
		// dezelfde naam in hetzelfde team is dezelfde persoon op een ander toestel
		const rest = (nu?.spelers ?? []).filter(
			(x) => x.id !== s.id && !(x.naam === s.naam && x.team === s.team)
		);
		vol = rest.length >= VOL;
		return vol ? null : { spelers: [...rest, s] };
	});
	return vol ? { ok: false as const, reason: 'wrong_phase' as const } : r;
}
export const gaWeg = (db: RpcClient, gameId: string, id: string) =>
	pasBlokAan<Kamer>(db, gameId, KAMER, (nu) =>
		nu?.spelers.some((x) => x.id === id) ? { spelers: nu.spelers.filter((x) => x.id !== id) } : null
	);
export const zetInTeam = (db: RpcClient, gameId: string, id: string, team: string) =>
	pasBlokAan<Kamer>(db, gameId, KAMER, (nu) =>
		nu ? { spelers: nu.spelers.map((x) => (x.id === id ? { ...x, team } : x)) } : null
	);
export const leegKamer = (db: RpcClient, gameId: string) =>
	pasBlokAan<Kamer>(db, gameId, KAMER, (nu) => (nu?.spelers.length ? { spelers: [] } : null));

// ── bijsturen ───────────────────────────────────────────────────────────────

type Lijst = { lijst: Ingreep[] };
const BEWAAR = 60;

export const laadIngrepen = async (db: RpcClient, gameId: string): Promise<Ingreep[]> =>
	(await loadBlockState<Lijst>(db, gameId, INGREPEN))?.state.lijst ?? [];

/** Hetzelfde nummer nog een keer telt niet dubbel. */
export const zetKlaar = (db: RpcClient, gameId: string, i: Ingreep) =>
	pasBlokAan<Lijst>(db, gameId, INGREPEN, (nu) => {
		const l = nu?.lijst ?? [];
		return l.some((x) => x.id === i.id) ? null : { lijst: [i, ...l].slice(0, BEWAAR) };
	});

/** Nog niet toegepast: dan vervalt hij. Wel toegepast: dan draait de iPad hem terug. */
export const draaiTerug = (db: RpcClient, gameId: string, id: string) =>
	pasBlokAan<Lijst>(db, gameId, INGREPEN, (nu) =>
		nu
			? {
					lijst: nu.lijst.map((x) =>
						x.id !== id
							? x
							: x.status === 'wacht'
								? { ...x, status: 'uit' }
								: x.status === 'klaar'
									? { ...x, status: 'draai' }
									: x
					)
				}
			: null
	);

export type Gedaan = { id: string; van: 'wacht' | 'draai'; ok: boolean; v: Ingreep['v'] };
/** De iPad meldt wat hij heeft toegepast. */
export const meldGedaan = (db: RpcClient, gameId: string, gedaan: Gedaan[]) =>
	pasBlokAan<Lijst>(db, gameId, INGREPEN, (nu) => {
		if (!nu) return null;
		return {
			lijst: nu.lijst.map((x) => {
				const g = gedaan.find((y) => y.id === x.id);
				if (!g) return x;
				if (g.van === 'draai') return { ...x, status: g.ok ? 'uit' : 'klaar' };
				// net ingetrokken terwijl de iPad hem al toepaste: dan nog terugdraaien
				if (x.status === 'uit') return g.ok ? { ...x, v: g.v, status: 'draai' } : x;
				return x.status === 'wacht' ? { ...x, v: g.v, status: g.ok ? 'klaar' : 'mis' } : x;
			})
		};
	});

// ── tv ──────────────────────────────────────────────────────────────────────

/** Alleen wat iedereen mag zien; de tv-pagina heeft geen login. */
export function maakTv(
	spel: Pick<GameRow, 'id' | 'name' | 'phase'>,
	namen: Namen,
	stand: Stand | null,
	regie: Regie,
	kamer: Binnen[]
): HuntTv {
	return {
		id: spel.id,
		naam: spel.name,
		fase: spel.phase,
		keuze: regie.keuze,
		join: regie.join,
		verwacht: Object.values(namen).flat().filter(Boolean).length,
		spelers: kamer.map((s) => ({ id: s.id, naam: s.naam })),
		volgorde: stand ? stand.teams.map((t) => t.naam) : vasteVolgorde(regie),
		stand: stand && {
			ronde: stand.ronde,
			beurt: stand.beurt,
			klaar: stand.klaar,
			winnaar: stand.winnaar,
			teams: stand.teams.map(({ naam, munten, tegel }) => ({ naam, munten, tegel }))
		}
	};
}

/** Null als dit geen Winterberg-spel is. */
export async function laadTv(db: RpcClient, gameId: string): Promise<HuntTv | null> {
	const host = await hostVan(db, gameId);
	const spel = host && (await loadGame(db, host, gameId));
	if (!spel) return null;
	const [inst, stand, regie, kamer] = await Promise.all([
		laadInstellingen(db, gameId),
		laadStand(db, gameId),
		laadRegie(db, gameId),
		laadKamer(db, gameId)
	]);
	return maakTv(spel.game, inst.namen, stand, regie, kamer);
}
