/**
 * Winterberg · de spelmotor: één spelstand (JSON) en acties die hem
 * veranderen. Overgezet uit het speelbare spel (winterberg/editor/play.js),
 * zonder scherm: de iPad stuurt een actie, de server rekent hem uit met deze
 * code en bewaart de nieuwe stand (migratie 0088). Toeval komt van buiten
 * (rng), de uitkomst van een rad ook (builder_spins, migratie 0086).
 *
 *   apply(state, action, ctx) → { ok, state, events } | { ok: false, error }
 *
 * De oude stand wordt nooit aangepast: apply werkt op een kopie.
 *
 * Fases van een beurt:
 *   handoff      iPad naar het volgende team ("Start onze beurt")
 *   start_wheel  eerste beurt: aan het startrad draaien
 *   route        kaarten spelen en een bestemming kiezen (of bijverdienen)
 *   arrive       op de tegel: rad draaien, lootbox, skihut, graven, einde beurt
 *   choice       een keuze die eerst moet (secret afleggen, skill ruilen…)
 *   finished     de kist is open
 */
import type { Effect } from '../../builder/rad/types.ts';
import { SECRETS, SKILLS } from './kaarten.ts';
import {
	BERGEN,
	DEFAULTS,
	HUT_PUNTEN,
	SECRET_REGELS,
	SPEELBAAR,
	STUKKEN,
	ZONDER_DUEL,
	bereik,
	bergVan,
	gewoon,
	kiesSchat,
	offpiste,
	prijs,
	uitslag,
	type Block,
	type Board,
	type BoardNode,
	type Punten,
	type Reach,
	type Regels,
	type Stuk
} from './regels.ts';

export type CardState = { id: string; kind: 'secret' | 'skill'; used: boolean };

export type TeamState = {
	/** vaste index (0–3), gelijk aan de plek in state.teams = beurtvolgorde */
	i: number;
	name: string;
	slug: string;
	at: string;
	coins: number;
	/** bobslee-turbo voor de VOLGENDE beurt / deze beurt */
	turbo: boolean;
	turboNow: boolean;
	huts: string[];
	cards: CardState[];
	stuk: Partial<Record<Stuk, true>>;
	punten: Punten;
	bezocht: string[];
	loots: number;
	/** beurten overslaan */
	skip: number;
	/** Hüttenwirt-kater: de eerste rad-tegel na een skihut levert 0 */
	kater: boolean;
	/** eerste beurt (kaarten bekijken, startrad) gehad */
	gezien: boolean;
	/** Freerider: off-piste deze beurt gebruikt */
	offUsed: boolean;
	ev: { bus: number; hutEerste?: string; hutGoed?: boolean };
};

export type Tile =
	| { kind: 'wheel'; wheel: 'gewoon' | 'groen' | 'goud'; done: boolean }
	| { kind: 'loot'; done: boolean }
	| { kind: 'skihut'; done: boolean }
	| { kind: 'none' };

export type Choice =
	| { kind: 'secret_drop'; then: 'blind' | 'choose3' }
	| { kind: 'secret_pick'; options: string[]; dropped: string }
	| { kind: 'skill_team' };

export type GameState = {
	v: 1;
	regels: Regels;
	board: Board;
	teams: TeamState[];
	turn: number;
	round: number;
	phase: 'handoff' | 'start_wheel' | 'route' | 'arrive' | 'choice' | 'finished';
	/** normaal lopen, gratis stappen van een rad, of de helikopter */
	mode: 'normal' | 'free' | 'heli';
	freeSteps: number;
	/** wat de tegel waar het team staat nog wil */
	tile: Tile | null;
	/** kwam het team hier met gratis stappen (dan doet de tegel niets) */
	arrivedFree: boolean;
	choice: Choice | null;
	schat: { k: 'A' | 'B' | 'C'; id: string; vlag: number; dug: number[]; winnaar: number | null };
	blocks: Block[];
	deck: string[];
	discard: string[];
	pot: string[];
	opened: string[];
	/** openbaar nieuws (handoff-scherm en TV) */
	nieuws: string[];
};

export type Action =
	| { t: 'start_turn' }
	| { t: 'wheel'; wheel: 'start' | 'gewoon' | 'groen' | 'goud'; effect: Effect }
	| { t: 'move'; to: string }
	| { t: 'earn' }
	| { t: 'loot' }
	| { t: 'skihut'; ok: boolean }
	| { t: 'dig'; vlag: number }
	| { t: 'open_chest' }
	| { t: 'play_card'; card: string; team?: number; edge?: string; node?: string; stuk?: Stuk }
	| { t: 'choose'; secret?: string; pick?: string; team?: number }
	| { t: 'end_turn' };

export type Event = { type: string; text?: string; [k: string]: unknown };
export type Result = { ok: true; state: GameState; events: Event[] } | { ok: false; error: string };
export type Ctx = { rng: () => number };

// ── nieuw spel ──────────────────────────────────────────────────────────────

function shuffle<T>(a: T[], rng: () => number): T[] {
	const b = a.slice();
	for (let i = b.length - 1; i > 0; i--) {
		const j = Math.floor(rng() * (i + 1));
		[b[i], b[j]] = [b[j], b[i]];
	}
	return b;
}

export type NewTeam = { slug: string; name: string };

/**
 * Nieuw spel. `teams` in willekeurige volgorde wordt de beurtvolgorde
 * ("welke berg komt uit de mist"). Elk team krijgt 2 secrets en 1 skill.
 */
export function newGame(
	board: Board,
	teams: NewTeam[],
	ctx: Ctx,
	regels: Partial<Regels> = {}
): GameState {
	const r: Regels = {
		...DEFAULTS,
		...regels,
		hutten: { ...DEFAULTS.hutten, ...(regels.hutten ?? {}) }
	};
	const start = (board.nodes.find((n) => n.type === 'start') ?? board.nodes[0]).id;
	const secs = shuffle(
		SECRETS.filter((c) => !ZONDER_DUEL.includes(c.id)).map((c) => c.id),
		ctx.rng
	);
	const skl = shuffle(
		SKILLS.map((c) => c.id),
		ctx.rng
	);
	const order = shuffle(teams, ctx.rng);
	const ts: TeamState[] = order.map((t, i) => ({
		i,
		name: t.name,
		slug: t.slug,
		at: start,
		coins: r.startmunten,
		turbo: false,
		turboNow: false,
		huts: [],
		cards: [
			...secs.slice(i * 2, i * 2 + 2).map((id) => ({ id, kind: 'secret' as const, used: false })),
			...(skl[i] ? [{ id: skl[i], kind: 'skill' as const, used: false }] : [])
		],
		stuk: {},
		punten: { hut: 0, ster: 0, loot: 0 },
		bezocht: [],
		loots: 0,
		skip: 0,
		kater: false,
		gezien: false,
		offUsed: false,
		ev: { bus: 0 }
	}));
	return {
		v: 1,
		regels: r,
		board,
		teams: ts,
		turn: 0,
		round: 1,
		phase: 'handoff',
		mode: 'normal',
		freeSteps: 0,
		tile: null,
		arrivedFree: false,
		choice: null,
		schat: { ...kiesSchat(board, r.schat, ctx.rng), dug: [], winnaar: null },
		blocks: [],
		deck: secs.slice(ts.length * 2),
		discard: [],
		pot: skl.slice(ts.length),
		opened: [],
		nieuws: []
	};
}

// ── hulpjes ─────────────────────────────────────────────────────────────────

export const skillOf = (t: TeamState) => t.cards.find((c) => c.kind === 'skill')?.id ?? null;
const node = (s: GameState, id: string) => s.board.nodes.find((n) => n.id === id) as BoardNode;
const munten = (n: number) => `${n} ${n === 1 ? 'munt' : 'munten'}`;
export const aantalStukken = (t: TeamState) => STUKKEN.filter((k) => t.stuk[k]).length;

function addCoins(t: TeamState, n: number): number {
	const before = t.coins;
	t.coins = Math.max(0, t.coins + n);
	return t.coins - before;
}

/** Hoeveel munten en stappen dit team deze beurt kan besteden. */
export function budget(s: GameState, t: TeamState): [number, number] {
	const h = skillOf(t) === 'skill-pistenbully' ? Math.min(3, s.regels.stappen) : s.regels.stappen;
	if (s.mode === 'free') return [s.freeSteps, s.freeSteps];
	if (t.turboNow) return [t.coins * 2, h * 2];
	return [t.coins, h];
}

/** Wat het team betaalt voor een route met deze kosten. */
export function pay(s: GameState, t: TeamState, c: number): number {
	if (s.mode !== 'normal') return 0;
	return t.turboNow ? Math.ceil(c / 2) : c;
}

/** Alle tegels waar het actieve team nu heen kan. */
export function reach(s: GameState): Reach {
	const t = s.teams[s.turn];
	if (s.mode === 'heli') {
		const best: Reach['best'] = {};
		for (const n of s.board.nodes) if (n.id !== t.at && n.type !== 'skihut') best[n.id] = [0, 1];
		return { best, path: (id) => [{ from: t.at, to: id, edge: { id: 'heli', type: 'heli' } }] };
	}
	const [B, H] = budget(s, t);
	const mover = { i: t.i, skill: skillOf(t) };
	const extra =
		s.mode === 'normal' && mover.skill === 'skill-freerider' && !t.offUsed
			? offpiste(s.board, t.at)
			: [];
	return bereik(
		s.board,
		t.at,
		B,
		H,
		(e) => prijs(e, mover, s.regels, s.blocks, s.mode === 'free'),
		extra
	);
}

const kistHier = (s: GameState, t: TeamState) =>
	s.schat.id === t.at &&
	(s.regels.kist === 'iedereen' ? s.schat.dug.length > 0 : s.schat.dug.includes(t.i));
export const kanGraven = (s: GameState, t: TeamState) =>
	!!t.stuk.graaf && gewoon(node(s, t.at)) && !kistHier(s, t);
export const kanOpenen = (s: GameState, t: TeamState) => kistHier(s, t) && !!t.stuk.sleutel;

/** Een kaart trekken; lege stapel = de afgelegde (niet behaalde) opnieuw schudden. */
function draw(s: GameState, rng: () => number): string | undefined {
	if (!s.deck.length) {
		s.deck = shuffle(s.discard, rng);
		s.discard = [];
	}
	return s.deck.shift();
}

// ── de acties ───────────────────────────────────────────────────────────────

export function apply(prev: GameState, a: Action, ctx: Ctx): Result {
	if (prev.phase === 'finished') return { ok: false, error: 'finished' };
	const s: GameState = structuredClone(prev);
	const ev: Event[] = [];
	const t = s.teams[s.turn];
	const meld = (text: string) => {
		s.nieuws.push(text);
		ev.push({ type: 'nieuws', text });
	};
	const fail = (error: string): Result => ({ ok: false, error });
	const done = (): Result => ({ ok: true, state: s, events: ev });

	// Na het betalen of verdienen: secrets zoals spaarvarken pas aan het eind.
	const toRoute = () => {
		s.phase = 'route';
		s.tile = null;
	};

	switch (a.t) {
		case 'start_turn': {
			if (s.phase !== 'handoff') return fail('wrong_phase');
			if (t.skip > 0) {
				t.skip--;
				ev.push({ type: 'skipped', team: t.i });
				next(s);
				return done();
			}
			s.mode = 'normal';
			s.freeSteps = 0;
			s.arrivedFree = false;
			t.turboNow = t.turbo;
			t.turbo = false;
			t.offUsed = false;
			t.ev = { bus: 0 };
			if (!t.gezien && s.regels.startrad) s.phase = 'start_wheel';
			else {
				if (!t.gezien) firstTurn(t, ev);
				toRoute();
			}
			return done();
		}

		case 'wheel': {
			if (s.phase === 'start_wheel') {
				if (a.wheel !== 'start' || a.effect.kind !== 'coins') return fail('wrong_wheel');
				addCoins(t, Number(a.effect.amount) || 0);
				firstTurn(t, ev);
				toRoute();
				return done();
			}
			if (s.phase !== 'arrive' || s.tile?.kind !== 'wheel' || s.tile.done)
				return fail('no_wheel_here');
			if (a.wheel !== s.tile.wheel) return fail('wrong_wheel');
			s.tile.done = true;
			return wheelEffect(s, t, a.wheel, a.effect, ev, ctx) ?? done();
		}

		case 'move': {
			if (s.phase !== 'route') return fail('wrong_phase');
			const r = reach(s);
			if (!r.best[a.to]) return fail('unreachable');
			const path = r.path(a.to);
			const cost = pay(s, t, r.best[a.to][0]);
			if (cost > t.coins) return fail('too_expensive');
			t.coins -= cost;
			t.ev.bus += path.filter((p) => p.edge.type === 'bus').length;
			if (path.some((p) => p.edge.type === 'off')) t.offUsed = true;
			const free = s.mode === 'free';
			if (s.mode === 'heli') {
				const c = t.cards.find((c) => c.id === 'skill-helikopter');
				if (c) c.used = true;
			}
			t.at = a.to;
			ev.push({ type: 'moved', team: t.i, to: a.to, cost, steps: path.length });
			s.mode = 'normal';
			s.freeSteps = 0;
			arrive(s, t, free);
			return done();
		}

		case 'earn': {
			// Vastgelopen (nergens heen): blijven staan en 1 tot 4 munten bijverdienen.
			if (s.phase !== 'route' || s.mode !== 'normal') return fail('wrong_phase');
			if (Object.keys(reach(s).best).length) return fail('can_move');
			const g = [1, 2, 3, 3, 4][Math.floor(ctx.rng() * 5)];
			addCoins(t, g);
			ev.push({ type: 'earned', team: t.i, coins: g });
			s.phase = 'arrive';
			s.tile = { kind: 'none' };
			s.arrivedFree = false;
			return done();
		}

		case 'loot': {
			if (s.phase !== 'arrive' || s.tile?.kind !== 'loot' || s.tile.done)
				return fail('no_loot_here');
			s.tile.done = true;
			s.opened.push(t.at);
			t.loots++;
			t.punten.loot++;
			addCoins(t, s.regels.loot);
			meld(`Team ${t.name} opende een lootbox.`);
			ev.push({ type: 'loot', team: t.i, coins: s.regels.loot });
			return done();
		}

		case 'skihut': {
			if (s.phase !== 'arrive' || s.tile?.kind !== 'skihut' || s.tile.done)
				return fail('no_hut_here');
			s.tile.done = true;
			const n = node(s, t.at);
			const eerste = !s.teams.some((m) => m.huts.includes(n.id));
			const berg = bergVan(n);
			t.huts.push(n.id);
			if (eerste && berg) t.ev.hutEerste = berg;
			t.ev.hutGoed = a.ok;
			t.punten.hut += a.ok ? HUT_PUNTEN.goed : HUT_PUNTEN.fout;
			const hw = skillOf(t) === 'skill-huttenwirt';
			if (hw) t.kater = true;
			const g = (a.ok ? s.regels.hutGoed : s.regels.hutFout) + (hw ? 1 : 0);
			addCoins(t, g);
			const nieuw = STUKKEN.filter((k) => s.regels.hutten[k] === berg && !t.stuk[k]);
			for (const k of nieuw) t.stuk[k] = true;
			meld(`Team ${t.name} deed de opdracht in ${n.name} (${aantalStukken(t)}/6 schatstukken).`);
			ev.push({ type: 'skihut', team: t.i, ok: a.ok, coins: g, stukken: nieuw });
			return done();
		}

		case 'dig': {
			if (s.phase !== 'arrive' || !kanGraven(s, t)) return fail('cannot_dig');
			if (s.tile?.kind === 'wheel' && !s.tile.done) return fail('spin_first');
			const mis = (why: string) => {
				const d = addCoins(t, -s.regels.mis);
				meld(`Team ${t.name} groef bij ${node(s, t.at).name} en vond niets.`);
				ev.push({ type: 'dig_miss', team: t.i, why, coins: d });
				// graven beëindigt de tegelactie: geen tweede poging deze beurt
				s.tile = { kind: 'none' };
				return done();
			};
			if (t.at !== s.schat.id) return mis('tile');
			if (a.vlag !== s.schat.vlag) return mis('flag');
			s.schat.dug.push(t.i);
			s.tile = { kind: 'none' };
			if (t.stuk.sleutel) return finish(s, t, ev);
			meld(
				s.regels.kist === 'iedereen'
					? `Team ${t.name} groef de schatkist op, maar heeft geen sleutel. De kist staat bij ${node(s, t.at).name}!`
					: `Team ${t.name} heeft iets gevonden…`
			);
			ev.push({ type: 'dug_chest', team: t.i });
			return done();
		}

		case 'open_chest': {
			if (s.phase !== 'arrive' || !kanOpenen(s, t)) return fail('cannot_open');
			return finish(s, t, ev);
		}

		case 'play_card':
			return playCard(s, t, a, ev, meld) ?? done();

		case 'choose':
			return choose(s, t, a, ev, ctx) ?? done();

		case 'end_turn': {
			if (s.phase !== 'arrive') return fail('wrong_phase');
			if (s.tile && s.tile.kind !== 'none' && !s.tile.done) return fail('tile_open');
			const tegel = node(s, t.at);
			for (const k of ['Herrlohkopf', 'Kappe'])
				if (tegel.name === k && !t.bezocht.includes(k)) t.bezocht.push(k);
			const v = {
				tegel,
				busTotaal: s.board.edges.filter((e) => e.type === 'bus').length,
				coins: t.coins,
				loots: t.loots,
				bezocht: t.bezocht,
				ev: t.ev,
				berg: t.name
			};
			for (const c of t.cards) {
				const r = c.kind === 'secret' && !c.used ? SECRET_REGELS[c.id] : undefined;
				if (!r || !r.ok(v)) continue;
				c.used = true;
				if (r.munt) addCoins(t, r.munt);
				t.punten.ster += r.ster;
				ev.push({ type: 'secret_done', team: t.i, card: c.id, coins: r.munt, ster: r.ster });
			}
			next(s);
			return done();
		}
	}
	return fail('unknown_action');
}

/** Eerste beurt na het startrad: Vroegboeker betaalt de skipas (3), houdt altijd 1 munt. */
function firstTurn(t: TeamState, ev: Event[]) {
	if (skillOf(t) === 'skill-vroegboeker') {
		const w = Math.min(3, t.coins - 1);
		if (w > 0) {
			addCoins(t, -w);
			ev.push({ type: 'vroegboeker', team: t.i, coins: -w });
		}
	}
	t.gezien = true;
}

/** Aankomst op een tegel: wat moet of mag er? */
function arrive(s: GameState, t: TeamState, free: boolean) {
	const n = node(s, t.at);
	s.phase = 'arrive';
	s.arrivedFree = free;
	const wheel = ({ rad: 'gewoon', kans_groen: 'groen', kans_goud: 'goud' } as const)[
		n.type as 'rad' | 'kans_groen' | 'kans_goud'
	];
	if (free && !['skihut', 'loot', 'speciaal'].includes(n.type)) {
		s.tile = { kind: 'none' };
		return;
	}
	if (wheel === 'gewoon' && t.kater && skillOf(t) === 'skill-huttenwirt') {
		t.kater = false;
		s.tile = { kind: 'none' };
		return;
	}
	if (wheel) s.tile = { kind: 'wheel', wheel, done: false };
	else if (n.type === 'loot')
		s.tile = s.opened.includes(n.id) ? { kind: 'none' } : { kind: 'loot', done: false };
	else if (n.type === 'skihut')
		s.tile = t.huts.includes(n.id) ? { kind: 'none' } : { kind: 'skihut', done: false };
	else s.tile = { kind: 'none' };
}

/** De uitkomst van een rad toepassen (vak uit builder_spins). */
function wheelEffect(
	s: GameState,
	t: TeamState,
	wheel: string,
	e: Effect,
	ev: Event[],
	ctx: Ctx
): Result | null {
	switch (e.kind) {
		case 'coins': {
			const n = Number(e.amount) || 0;
			if (n === 0 && wheel === 'gewoon' && skillOf(t) === 'skill-freerider') {
				const d = addCoins(t, -1);
				ev.push({ type: 'coins', team: t.i, coins: d, why: 'freerider' });
			} else ev.push({ type: 'coins', team: t.i, coins: addCoins(t, n) });
			return null;
		}
		case 'none':
			if (wheel === 'gewoon' && skillOf(t) === 'skill-freerider')
				ev.push({ type: 'coins', team: t.i, coins: addCoins(t, -1), why: 'freerider' });
			return null;
		case 'item':
			if (e.item === 'bobslee_turbo') {
				t.turbo = true;
				ev.push({ type: 'turbo', team: t.i });
			}
			return null;
		case 'steps':
			// meteen gratis lopen; daarna doet de tegel niets (behalve skihut, lootbox, speciaal)
			s.mode = 'free';
			s.freeSteps = Number(e.amount) || 0;
			s.phase = 'route';
			s.tile = null;
			ev.push({ type: 'free_steps', team: t.i, steps: s.freeSteps });
			return null;
		case 'swap': {
			if (e.what === 'secret') {
				const mine = t.cards.filter((c) => c.kind === 'secret');
				if (!mine.length) return null;
				const then = e.mode === 'choose3' ? 'choose3' : 'blind';
				if (mine.length === 1) return dropSecret(s, t, mine[0].id, then, ev, ctx);
				s.choice = { kind: 'secret_drop', then };
				s.phase = 'choice';
				return null;
			}
			if (e.what === 'skill') {
				const si = t.cards.findIndex((c) => c.kind === 'skill');
				if (si < 0) return null;
				if (e.mode !== 'team' && s.pot.length) {
					const j = Math.floor(ctx.rng() * s.pot.length);
					const nw = s.pot[j];
					s.pot[j] = t.cards[si].id;
					t.cards[si] = { id: nw, kind: 'skill', used: false };
					ev.push({ type: 'skill_swapped', team: t.i, with: 'pot' });
					return null;
				}
				if (!s.teams.some((m) => m !== t && m.cards.some((c) => c.kind === 'skill'))) return null;
				s.choice = { kind: 'skill_team' };
				s.phase = 'choice';
				return null;
			}
			return null;
		}
	}
	return null;
}

function dropSecret(
	s: GameState,
	t: TeamState,
	id: string,
	then: 'blind' | 'choose3',
	ev: Event[],
	ctx: Ctx
): Result | null {
	const idx = t.cards.findIndex((c) => c.id === id && c.kind === 'secret');
	if (idx < 0) return { ok: false, error: 'not_your_secret' };
	// wat je met de oude kaart al verdiende, hou je; een behaalde gaat niet terug in de stapel
	if (!t.cards[idx].used) s.discard.push(id);
	if (then === 'choose3') {
		const three = [draw(s, ctx.rng), draw(s, ctx.rng), draw(s, ctx.rng)].filter(
			(x): x is string => !!x
		);
		if (!three.length) {
			t.cards.splice(idx, 1);
			s.phase = 'arrive';
			s.choice = null;
			return null;
		}
		s.choice = { kind: 'secret_pick', options: three, dropped: id };
		s.phase = 'choice';
		return null;
	}
	const nw = draw(s, ctx.rng);
	if (nw) t.cards[idx] = { id: nw, kind: 'secret', used: false };
	else t.cards.splice(idx, 1);
	ev.push({ type: 'secret_swapped', team: t.i });
	s.choice = null;
	s.phase = 'arrive';
	return null;
}

function choose(
	s: GameState,
	t: TeamState,
	a: Extract<Action, { t: 'choose' }>,
	ev: Event[],
	ctx: Ctx
): Result | null {
	const c = s.choice;
	if (s.phase !== 'choice' || !c) return { ok: false, error: 'no_choice' };
	if (c.kind === 'secret_drop') {
		if (!a.secret) return { ok: false, error: 'bad_choice' };
		return dropSecret(s, t, a.secret, c.then, ev, ctx);
	}
	if (c.kind === 'secret_pick') {
		if (!a.pick || !c.options.includes(a.pick)) return { ok: false, error: 'bad_choice' };
		const idx = t.cards.findIndex((x) => x.id === c.dropped);
		t.cards[idx] = { id: a.pick, kind: 'secret', used: false };
		// de andere gaan onderop de stapel
		for (const o of c.options) if (o !== a.pick) s.deck.push(o);
		ev.push({ type: 'secret_swapped', team: t.i });
		s.choice = null;
		s.phase = 'arrive';
		return null;
	}
	if (c.kind === 'skill_team') {
		const m = s.teams.find((x) => x.i === a.team);
		const mi = m ? m.cards.findIndex((x) => x.kind === 'skill') : -1;
		const si = t.cards.findIndex((x) => x.kind === 'skill');
		if (!m || m === t || mi < 0 || si < 0) return { ok: false, error: 'bad_choice' };
		[t.cards[si], m.cards[mi]] = [m.cards[mi], t.cards[si]];
		s.nieuws.push(`Team ${t.name} ruilde zijn skill met team ${m.name}.`);
		ev.push({ type: 'skill_swapped', team: t.i, with: m.i });
		s.choice = null;
		s.phase = 'arrive';
		return null;
	}
	return { ok: false, error: 'bad_choice' };
}

function playCard(
	s: GameState,
	t: TeamState,
	a: Extract<Action, { t: 'play_card' }>,
	ev: Event[],
	meld: (x: string) => void
): Result | null {
	if (s.phase !== 'route' || s.mode !== 'normal') return { ok: false, error: 'wrong_phase' };
	const c = t.cards.find((x) => x.id === a.card);
	if (!c || c.used || !SPEELBAAR.includes(c.id)) return { ok: false, error: 'not_playable' };
	const fail = (error: string): Result => ({ ok: false, error });
	const others = (immune = true) =>
		s.teams.filter((m) => m !== t && (!immune || skillOf(m) !== 'skill-pistenbully'));
	const blok = (e: string) => {
		const n: Record<number, number> = {};
		for (const m of s.teams) if (m !== t) n[m.i] = 2;
		s.blocks.push({ e, n });
	};
	const target = () => others().find((m) => m.i === a.team);
	const nm = (id: string) => node(s, id).name;

	switch (c.id) {
		case 'secret-lift-kapot': {
			const l = s.board.edges.find((e) => e.id === a.edge && e.type === 'lift');
			if (!l) return fail('bad_target');
			blok(l.id);
			meld(
				`Lift ${l.label ?? ''} van ${nm(l.from)} naar ${nm(l.to)} is kapot (2 rondes, behalve voor team ${t.name}).`
			);
			break;
		}
		case 'secret-busstaking':
			blok('bus');
			meld(`Busstaking! De bus rijdt 2 rondes alleen nog voor team ${t.name}.`);
			break;
		case 'secret-sneeuwstorm': {
			const m = target();
			if (!m) return fail('bad_target');
			m.skip++;
			meld(`Sneeuwstorm! Team ${m.name} slaat een beurt over.`);
			break;
		}
		case 'secret-zakkenroller': {
			const m = target();
			if (!m) return fail('bad_target');
			const n = Math.min(2, m.coins);
			m.coins -= n;
			addCoins(t, n);
			meld(`Team ${t.name} rolde ${munten(n)} van team ${m.name}.`);
			break;
		}
		case 'secret-verkeerde-bordjes': {
			const m = target();
			if (!m) return fail('bad_target');
			const buren = new Set(
				s.board.edges
					.filter(
						(e) => (e.type === 'pad' || e.type === 'piste') && (e.from === m.at || e.to === m.at)
					)
					.map((e) => (e.from === m.at ? e.to : e.from))
			);
			if (!a.node || !buren.has(a.node)) return fail('bad_target');
			m.at = a.node;
			meld(`Verkeerde bordjes: team ${m.name} staat nu bij ${nm(m.at)}.`);
			break;
		}
		case 'skill-helikopter':
			// de kaart is pas gebruikt als het team echt vliegt (move)
			s.mode = 'heli';
			ev.push({ type: 'heli', team: t.i });
			return null;
		case 'skill-gps-tracker': {
			const m = s.teams.find((x) => x.i === a.team && x !== t);
			const k = a.stuk;
			if (!m || !k || !['x', 'y', 'z', 'foto'].includes(k) || !m.stuk[k] || t.stuk[k])
				return fail('bad_target');
			t.stuk[k] = true;
			t.skip++;
			c.used = true;
			meld(`Team ${t.name} gluurde met de GPS-tracker bij team ${m.name}.`);
			ev.push({ type: 'card_played', team: t.i, card: c.id });
			return null;
		}
	}
	// sabotage gespeeld: 1 punt
	c.used = true;
	t.punten.ster++;
	ev.push({ type: 'card_played', team: t.i, card: c.id });
	return null;
}

function finish(s: GameState, t: TeamState, ev: Event[]): Result {
	s.schat.winnaar = t.i;
	s.phase = 'finished';
	s.tile = null;
	s.nieuws.push(`Team ${t.name} vindt de schat!`);
	ev.push({ type: 'finished', team: t.i, round: s.round });
	return { ok: true, state: s, events: ev };
}

/** Beurt voorbij: blokkades tellen af, volgend team. */
function next(s: GameState) {
	const t = s.teams[s.turn];
	for (const b of s.blocks) if ((b.n[t.i] ?? 0) > 0) b.n[t.i]--;
	s.blocks = s.blocks.filter((b) => Object.values(b.n).some((x) => x > 0));
	t.ev = { bus: 0 };
	s.turn = (s.turn + 1) % s.teams.length;
	if (s.turn === 0) s.round++;
	s.phase = 'handoff';
	s.mode = 'normal';
	s.freeSteps = 0;
	s.tile = null;
	s.choice = null;
	s.arrivedFree = false;
}

// ── wat de TV mag zien ──────────────────────────────────────────────────────

/**
 * Het openbare deel van de stand: posities, munten, aantal schatstukken,
 * nieuws. NIET: de kaarten, welke stukken, de schattegel of de vlag.
 */
export function publicView(s: GameState) {
	return {
		round: s.round,
		turn: s.turn,
		phase: s.phase,
		teams: s.teams.map((t) => ({
			i: t.i,
			slug: t.slug,
			name: t.name,
			at: t.at,
			coins: t.coins,
			stukken: aantalStukken(t),
			skip: t.skip
		})),
		// een opgegraven kist zonder sleutel staat zichtbaar op het bord (regel 'iedereen')
		kist: s.regels.kist === 'iedereen' && s.schat.dug.length ? s.schat.id : null,
		winnaar: s.schat.winnaar,
		uitslag:
			s.phase === 'finished'
				? uitslag(s.teams, s.schat.winnaar).map((t) => ({
						i: t.i,
						name: t.name,
						punten: t.punten,
						coins: t.coins
					}))
				: null,
		nieuws: s.nieuws.slice(-6)
	};
}

export { BERGEN };
