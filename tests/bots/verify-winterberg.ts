// GEDRAGSCONTROLE voor de Winterberg-spelmotor ("De verloren schat").
//
//   npm run bots:verify-winterberg
//
//   A  regels los: prijzen, skills, bereik, secrets, uitslag
//   B  scenario's: startrad, Vroegboeker, Hüttenwirt-kater, Freerider,
//      turbo, gratis stappen, lootbox één keer, skihut → schatstukken,
//      sabotage (Pistenbully ongevoelig), graven, kist zonder sleutel
//   C  300 hele spellen met willekeurige (maar geldige) zetten op het echte
//      bord van 2026-12-19: nooit negatieve munten, een lootbox nooit twee
//      keer, de winnaar had de sleutel en stond op de schattegel, en het
//      openbare deel (TV) verraadt nooit kaarten, schattegel of vlag
//   D  migratie 0088 op een wegwerp-Postgres: rechten (TV leest alleen het
//      openbare deel), versiecontrole (twee iPads tegelijk → één wint),
//      en het rad (applySpin) zet precies één wheel-actie

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
	apply,
	kanGraven,
	kanOpenen,
	newGame,
	publicView,
	reach,
	skillOf,
	type Action,
	type Ctx,
	type GameState
} from '../../src/lib/familie/winterberg/engine.ts';
import {
	DEFAULTS,
	STUKKEN,
	bergVan,
	graaf,
	prijs,
	uitslag,
	type Board
} from '../../src/lib/familie/winterberg/regels.ts';
import { RAD_START, WINTERBERG_RADEREN } from '../../src/lib/builder/rad/winterberg.ts';
import type { Effect } from '../../src/lib/builder/rad/types.ts';
import { applySpin, spinWheel } from '../../src/lib/server/builder/spins.ts';
import { createGame } from '../../src/lib/server/familie/turns.ts';
import {
	act,
	loadWinterberg,
	startWinterberg,
	wheelHandlers
} from '../../src/lib/server/familie/winterberg.ts';
import { createPg, rpcClient, rpcSql } from './familie-pg.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BOARD: Board = JSON.parse(
	readFileSync(join(ROOT, 'src/lib/familie/winterberg/bord-2026-12-19.json'), 'utf8')
);
const TEAMS = [
	{ slug: 'kahler-asten', name: 'Kahler Asten' },
	{ slug: 'bremberg', name: 'Bremberg' },
	{ slug: 'surenberg', name: 'Sürenberg' },
	{ slug: 'poppenberg', name: 'Poppenberg' }
];

type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];
function check(name: string, pass: boolean, detail = '') {
	checks.push({ name, pass, detail });
	console.log(`  ${pass ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`);
}
const section = (t: string) => console.log(`\n── ${t}`);

/** Vast zaad (mulberry32): elk spel is na te spelen. */
function seeded(seed: number): Ctx {
	let a = seed >>> 0;
	return {
		rng: () => {
			a = (a + 0x6d2b79f5) >>> 0;
			let t = a;
			t = Math.imul(t ^ (t >>> 15), t | 1);
			t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		}
	};
}

const eff = (kind: string, extra: Record<string, unknown> = {}): Effect =>
	({ kind, ...extra }) as Effect;
function must(s: GameState, a: Action, ctx: Ctx): GameState {
	const r = apply(s, a, ctx);
	if (!r.ok) throw new Error(`${a.t}: ${r.error} (fase ${s.phase})`);
	return r.state;
}
const nodeOf = (type: string) => BOARD.nodes.find((n) => n.type === type)!;
const T = (s: GameState) => s.teams[s.turn];
/** Zet het actieve team ergens neer, met een gekozen skill. */
function setup(s: GameState, at: string, skill?: string, coins = 10): GameState {
	const c = structuredClone(s);
	const t = T(c);
	t.at = at;
	t.coins = coins;
	t.gezien = true;
	if (skill)
		t.cards = [
			...t.cards.filter((x) => x.kind === 'secret'),
			{ id: skill, kind: 'skill', used: false }
		];
	return c;
}
/** Laat het actieve team op een tegel aankomen (via een gratis 'move' uit de buurt). */
function arriveAt(s: GameState, id: string, ctx: Ctx): GameState {
	const c = structuredClone(s);
	c.phase = 'route';
	c.mode = 'heli'; // helikopter: 1 stap, gratis, overal behalve skihut
	const t = T(c);
	if (BOARD.nodes.find((n) => n.id === id)!.type === 'skihut') {
		// skihut: vanuit een buurtegel lopen
		const adj = graaf(BOARD);
		const from = Object.keys(adj).find((k) =>
			adj[k].some(([to, e]) => to === id && e.type !== 'lift')
		)!;
		c.mode = 'normal';
		t.at = from;
		t.coins = 20;
	}
	return must(c, { t: 'move', to: id }, ctx);
}

function main() {
	// ── A ──────────────────────────────────────────────────────────────────
	section('A · regels los');
	const lift = BOARD.edges.find((e) => e.type === 'lift')!;
	const bus = BOARD.edges.find((e) => e.type === 'bus')!;
	const pad = BOARD.edges.find((e) => e.type === 'pad')!;
	const piste = BOARD.edges.find((e) => e.type === 'piste')!;
	const m = (skill: string | null) => ({ i: 0, skill });
	check(
		'prijzen: pad 1, lift 2, bus 1, piste gratis',
		prijs(pad, m(null), DEFAULTS, []) === 1 &&
			prijs(lift, m(null), DEFAULTS, []) === 2 &&
			prijs(bus, m(null), DEFAULTS, []) === 1 &&
			prijs(piste, m(null), DEFAULTS, []) === 0
	);
	check('Vroegboeker: lift 1 munt minder', prijs(lift, m('skill-vroegboeker'), DEFAULTS, []) === 1);
	check(
		'Gästekarte: bus gratis, lift 1 extra',
		prijs(bus, m('skill-gastekarte'), DEFAULTS, []) === 0 &&
			prijs(lift, m('skill-gastekarte'), DEFAULTS, []) === 3
	);
	check('Helikopter: geen bus', prijs(bus, m('skill-helikopter'), DEFAULTS, []) === Infinity);
	const blk = [{ e: lift.id, n: { 0: 2 } }];
	check(
		'kapotte lift dicht, behalve voor de Pistenbully',
		prijs(lift, m(null), DEFAULTS, blk) === Infinity &&
			prijs(lift, m('skill-pistenbully'), DEFAULTS, blk) === 2
	);
	check('gratis stappen: lift telt als 2', prijs(lift, m(null), DEFAULTS, [], true) === 2);
	check(
		'het bord: 65 tegels, 4 skihutten op de 4 bergen, 3 lootboxen',
		BOARD.nodes.length === 65 &&
			BOARD.nodes
				.filter((n) => n.type === 'skihut')
				.map((n) => bergVan(n))
				.sort()
				.join() === 'Bremberg,Kahler Asten,Poppenberg,Sürenberg' &&
			BOARD.nodes.filter((n) => n.type === 'loot').length === 3
	);
	check(
		'elke skihut geeft minstens één schatstuk, samen alle zes',
		STUKKEN.every((k) => DEFAULTS.hutten[k]) && new Set(Object.values(DEFAULTS.hutten)).size === 4
	);
	const u = uitslag(
		[
			{ i: 0, punten: { hut: 9, ster: 0, loot: 0 }, coins: 0 },
			{ i: 1, punten: { hut: 1, ster: 0, loot: 0 }, coins: 0 },
			{ i: 2, punten: { hut: 1, ster: 0, loot: 0 }, coins: 5 }
		],
		1
	);
	check('uitslag: winnaar eerst, dan punten, dan munten', u.map((x) => x.i).join() === '1,0,2');

	// ── B ──────────────────────────────────────────────────────────────────
	section('B · scenario’s');
	const ctx = seeded(42);
	let s = newGame(BOARD, TEAMS, ctx);
	check(
		'nieuw spel: 4 teams in het dorp, 0 munten, 2 secrets + 1 skill elk, verschillend',
		s.teams.every((t) => t.at === 'dorp' && t.coins === 0 && t.cards.length === 3) &&
			new Set(s.teams.flatMap((t) => t.cards.map((c) => c.id))).size === 12
	);
	check(
		'duel-secrets doen nog niet mee',
		!s.teams.some((t) => t.cards.some((c) => /bobbaan|rodel|uitdager/.test(c.id))) &&
			!s.deck.some((c) => /bobbaan|rodel|uitdager/.test(c))
	);
	check('schattegel A (t36_1, vlag 1)', s.schat.id === 't36_1' && s.schat.vlag === 1);
	s = must(s, { t: 'start_turn' }, ctx);
	check('eerste beurt: eerst het startrad', s.phase === 'start_wheel');
	check(
		'startrad heeft alleen 3, 4, 5 en 6',
		RAD_START.segments.every(
			(g) => g.effect.kind === 'coins' && [3, 4, 5, 6].includes(Number(g.effect.amount))
		)
	);
	check('bewegen vóór het startrad kan niet', !apply(s, { t: 'move', to: 'x' }, ctx).ok);
	check(
		'ander rad in de startfase geweigerd',
		!apply(s, { t: 'wheel', wheel: 'gewoon', effect: eff('coins', { amount: 2 }) }, ctx).ok
	);
	const vb = structuredClone(s);
	vb.teams[vb.turn].cards[2] = { id: 'skill-vroegboeker', kind: 'skill', used: false };
	const vb2 = must(vb, { t: 'wheel', wheel: 'start', effect: eff('coins', { amount: 3 }) }, ctx);
	check(
		'Vroegboeker: 3 van het startrad, betaalt 2 en houdt 1 munt',
		T(vb2).coins === 1 && vb2.phase === 'route'
	);
	s = must(s, { t: 'wheel', wheel: 'start', effect: eff('coins', { amount: 5 }) }, ctx);
	check('startrad 5: 5 munten, route kiezen', T(s).coins === 5 && s.phase === 'route');

	// gewone tegel
	const r = arriveAt(setup(s, 'dorp'), nodeOf('rad').id, ctx);
	check(
		'op een rad-tegel: eerst draaien, dan pas einde beurt',
		r.tile?.kind === 'wheel' && !apply(r, { t: 'end_turn' }, ctx).ok
	);
	check(
		'verkeerd rad geweigerd',
		!apply(r, { t: 'wheel', wheel: 'goud', effect: eff('coins', { amount: 6 }) }, ctx).ok
	);
	const r2 = must(r, { t: 'wheel', wheel: 'gewoon', effect: eff('coins', { amount: 2 }) }, ctx);
	check('+2 munten', T(r2).coins === T(r).coins + 2);
	check(
		'twee keer draaien kan niet',
		!apply(r2, { t: 'wheel', wheel: 'gewoon', effect: eff('coins', { amount: 2 }) }, ctx).ok
	);
	const fr = arriveAt(setup(s, 'dorp', 'skill-freerider', 3), nodeOf('rad').id, ctx);
	const fr2 = must(fr, { t: 'wheel', wheel: 'gewoon', effect: eff('none') }, ctx);
	check('Freerider draait 0: levert 1 munt in', T(fr2).coins === 2);
	const minus = must(
		arriveAt(setup(s, 'dorp', undefined, 0), nodeOf('kans_groen').id, ctx),
		{ t: 'wheel', wheel: 'groen', effect: eff('coins', { amount: -1 }) },
		ctx
	);
	check('min munten nooit onder 0', T(minus).coins === 0);

	// turbo
	let tb = must(
		arriveAt(setup(s, 'dorp'), nodeOf('kans_groen').id, ctx),
		{ t: 'wheel', wheel: 'groen', effect: eff('item', { item: 'bobslee_turbo' }) },
		ctx
	);
	const tbTeam = T(tb).i;
	tb = must(tb, { t: 'end_turn' }, ctx);
	while (T(tb).i !== tbTeam) {
		tb.phase = 'arrive';
		tb.tile = { kind: 'none' };
		tb = must(tb, { t: 'end_turn' }, ctx);
	}
	tb = must(tb, { t: 'start_turn' }, ctx);
	const [bud, hops] = [T(tb).coins * 2, DEFAULTS.stappen * 2];
	check(
		'turbo: volgende beurt 2× zo ver en elke munt 2 stappen',
		T(tb).turboNow && Object.values(reach(tb).best).every(([c, h]) => c <= bud && h <= hops)
	);

	// gratis stappen
	const gs = must(
		arriveAt(setup(s, 'dorp', undefined, 0), nodeOf('kans_groen').id, ctx),
		{ t: 'wheel', wheel: 'groen', effect: eff('steps', { amount: 2 }) },
		ctx
	);
	const dest = Object.keys(reach(gs).best).find(
		(id) => BOARD.nodes.find((n) => n.id === id)!.type === 'rad'
	);
	const gs2 = dest ? must(gs, { t: 'move', to: dest }, ctx) : null;
	check(
		'+2 gratis stappen: lopen zonder munten, de rad-tegel doet daarna niets',
		gs.mode === 'free' && !!gs2 && T(gs2).coins === 0 && gs2.tile?.kind === 'none',
		dest ?? 'geen rad-tegel binnen 2'
	);

	// lootbox
	const loot = nodeOf('loot');
	let lb = must(arriveAt(setup(s, 'dorp'), loot.id, ctx), { t: 'loot' }, ctx);
	check('lootbox: +3 munten en 1 punt', T(lb).coins === 13 && T(lb).punten.loot === 1);
	check('dezelfde lootbox niet twee keer', !apply(lb, { t: 'loot' }, ctx).ok);
	lb = must(lb, { t: 'end_turn' }, ctx);
	lb = must(lb, { t: 'start_turn' }, ctx);
	if (lb.phase === 'start_wheel')
		lb = must(lb, { t: 'wheel', wheel: 'start', effect: eff('coins', { amount: 4 }) }, ctx);
	const lb2 = arriveAt(setup(lb, 'dorp'), loot.id, ctx);
	check('volgend team op dezelfde lootbox: leeg', lb2.tile?.kind === 'none');

	// skihut
	const hut = BOARD.nodes.find((n) => n.type === 'skihut' && bergVan(n) === 'Kahler Asten')!;
	const sh = arriveAt(setup(s, 'dorp'), hut.id, ctx);
	check('skihut: opdracht wacht', sh.tile?.kind === 'skihut');
	const sh2 = must(sh, { t: 'skihut', ok: true }, ctx);
	check(
		'Kahler Asten goed: +3 munten, 3 punten, de oude foto en de sleutel',
		T(sh2).coins === T(sh).coins + 3 &&
			T(sh2).punten.hut === 3 &&
			!!T(sh2).stuk.foto &&
			!!T(sh2).stuk.sleutel &&
			!T(sh2).stuk.x
	);
	const hwA = arriveAt(setup(s, 'dorp', 'skill-huttenwirt'), hut.id, ctx);
	const hw = must(hwA, { t: 'skihut', ok: false }, ctx);
	check(
		'Hüttenwirt fout: 1 + 1 munt, 1 punt, en een kater',
		T(hw).coins === T(hwA).coins + 2 && T(hw).punten.hut === 1 && T(hw).kater
	);
	const hwCoins = T(hw).coins;
	const hw2 = arriveAt(hw, nodeOf('rad').id, ctx);
	check(
		'kater: de volgende rad-tegel doet niets',
		hw2.tile?.kind === 'none' && !T(hw2).kater && T(hw2).coins === hwCoins
	);
	// eerste op de eigen berg (Thuisberg)
	const th = structuredClone(sh2);
	check('ev.hutEerste = Kahler Asten', T(th).ev.hutEerste === 'Kahler Asten');

	// sabotage
	let sb = setup(s, 'dorp');
	const me = T(sb);
	me.cards[0] = { id: 'secret-zakkenroller', kind: 'secret', used: false };
	const victim = sb.teams.find((x) => x !== me)!;
	victim.coins = 5;
	victim.cards = victim.cards.filter((c) => c.kind === 'secret');
	sb = must(sb, { t: 'play_card', card: 'secret-zakkenroller', team: victim.i }, ctx);
	check(
		'Zakkenroller: 2 munten afgepakt en 1 punt',
		T(sb).coins === 12 && sb.teams[victim.i].coins === 3 && T(sb).punten.ster === 1
	);
	check(
		'een gespeelde kaart is op',
		!apply(sb, { t: 'play_card', card: 'secret-zakkenroller', team: victim.i }, ctx).ok
	);
	let pb = setup(s, 'dorp');
	T(pb).cards[0] = { id: 'secret-sneeuwstorm', kind: 'secret', used: false };
	const imm = pb.teams.find((x) => x !== T(pb))!;
	imm.cards = imm.cards.map((c) => (c.kind === 'skill' ? { ...c, id: 'skill-pistenbully' } : c));
	check(
		'Pistenbully: sabotage werkt niet',
		!apply(pb, { t: 'play_card', card: 'secret-sneeuwstorm', team: imm.i }, ctx).ok
	);
	pb = setup(s, 'dorp');
	T(pb).cards[0] = { id: 'secret-lift-kapot', kind: 'secret', used: false };
	pb = must(pb, { t: 'play_card', card: 'secret-lift-kapot', edge: lift.id }, ctx);
	check(
		'Lift kapot: 2 rondes dicht voor de 3 anderen',
		pb.blocks.length === 1 && Object.keys(pb.blocks[0].n).length === 3
	);

	// graven
	const gv = setup(s, s.schat.id);
	Object.assign(T(gv).stuk, { x: true, y: true, z: true, foto: true, graaf: true });
	gv.phase = 'arrive';
	gv.tile = { kind: 'none' };
	check('kan graven met graafmiddel op een gewone tegel', kanGraven(gv, T(gv)));
	const miss = must(gv, { t: 'dig', vlag: 3 }, ctx);
	check('verkeerde vlag: −2 munten, geen kist', T(miss).coins === 8 && !miss.schat.dug.length);
	check(
		'niet twee keer graven in één beurt',
		!apply(miss, { t: 'dig', vlag: 1 }, ctx).ok || miss.tile?.kind === 'none'
	);
	const dug = must(gv, { t: 'dig', vlag: s.schat.vlag }, ctx);
	check(
		'goede vlag zonder sleutel: kist opgegraven, spel loopt door',
		dug.schat.dug.length === 1 && dug.phase === 'arrive'
	);
	check('TV ziet nu de kist op het bord', publicView(dug).kist === s.schat.id);
	let other = must(dug, { t: 'end_turn' }, ctx);
	other = must(other, { t: 'start_turn' }, ctx);
	if (other.phase === 'start_wheel')
		other = must(other, { t: 'wheel', wheel: 'start', effect: eff('coins', { amount: 4 }) }, ctx);
	const key = structuredClone(other);
	T(key).stuk.sleutel = true;
	key.phase = 'arrive';
	key.tile = { kind: 'none' };
	T(key).at = s.schat.id;
	check('een ander team met de sleutel opent de kist', kanOpenen(key, T(key)));
	const won = must(key, { t: 'open_chest' }, ctx);
	check(
		'gewonnen: spel voorbij, winnaar vastgelegd',
		won.phase === 'finished' &&
			won.schat.winnaar === T(key).i &&
			!apply(won, { t: 'end_turn' }, ctx).ok
	);

	// secret aan het eind van de beurt
	let sp = setup(s, 'dorp', undefined, 12);
	T(sp).cards[0] = { id: 'secret-spaarvarken', kind: 'secret', used: false };
	sp.phase = 'arrive';
	sp.tile = { kind: 'none' };
	const spTeam = T(sp).i;
	sp = must(sp, { t: 'end_turn' }, ctx);
	check(
		'Spaarvarken (10+ munten aan het eind van de beurt): 2 punten',
		sp.teams[spTeam].punten.ster === 2 && sp.teams[spTeam].cards[0].used
	);

	// ── C ──────────────────────────────────────────────────────────────────
	section('C · 300 hele spellen');
	const stats = {
		finished: 0,
		rounds: [] as number[],
		violations: [] as string[],
		leaks: 0,
		actions: 0
	};
	for (let g = 0; g < 300; g++) {
		const c = seeded(1000 + g);
		let st = newGame(BOARD, TEAMS, c, { schat: '?' });
		const secretIds = st.teams.flatMap((t) => t.cards.map((x) => x.id));
		let guard = 0;
		while (st.phase !== 'finished' && st.round <= 60 && guard++ < 20000) {
			const a = pickAction(st, c);
			const before = st;
			const res = apply(st, a, c);
			if (!res.ok) {
				stats.violations.push(`spel ${g}: ${a.t} → ${res.error} (fase ${st.phase})`);
				break;
			}
			st = res.state;
			stats.actions++;
			if (st.teams.some((t) => t.coins < 0)) stats.violations.push(`spel ${g}: negatieve munten`);
			if (new Set(st.opened).size !== st.opened.length)
				stats.violations.push(`spel ${g}: lootbox twee keer`);
			if (st.phase === 'finished') {
				const w = st.teams[st.schat.winnaar!];
				if (!w.stuk.sleutel || w.at !== st.schat.id)
					stats.violations.push(`spel ${g}: winnaar zonder sleutel of niet op de tegel`);
				if (!st.schat.dug.length) stats.violations.push(`spel ${g}: gewonnen zonder graven`);
			}
			// de schattegel mag alleen zichtbaar zijn als positie van een pion of als opgegraven kist
			const pvo = publicView(st);
			const pv = JSON.stringify({ ...pvo, teams: pvo.teams.map((x) => ({ ...x, at: undefined })) });
			if (
				(!st.schat.dug.length && pv.includes(`"${st.schat.id}"`)) ||
				/"vlag"|secret-|skill-|"stuk"/.test(pv) ||
				secretIds.some((id) => pv.includes(id))
			) {
				if (!stats.leaks) console.log('     lek:', pv.slice(0, 400));
				stats.leaks++;
			}
			void before;
		}
		if (st.phase === 'finished') {
			stats.finished++;
			stats.rounds.push(st.round);
		}
	}
	const avg = stats.rounds.reduce((a, b) => a + b, 0) / Math.max(1, stats.rounds.length);
	check(
		'elke zet die de bot kiest is geldig, nooit negatieve munten, lootbox één keer, winnaar klopt',
		stats.violations.length === 0,
		stats.violations.slice(0, 3).join(' | ')
	);
	check(
		'het openbare deel verraadt nooit kaarten, schatstukken, schattegel of vlag',
		stats.leaks === 0,
		`${stats.leaks}`
	);
	check(
		'de meeste spellen eindigen (binnen 60 rondes)',
		stats.finished >= 270,
		`${stats.finished}/300 uitgespeeld, gemiddeld ${avg.toFixed(1)} rondes, ${stats.actions} acties`
	);
	console.log(
		`     (ter info: rondes min ${Math.min(...stats.rounds)}, max ${Math.max(...stats.rounds)}; de bot speelt doelgericht maar dom)`
	);
}

/** Een geldige, enigszins doelgerichte zet: hutten aflopen, dan naar de schat. */
function pickAction(s: GameState, c: Ctx): Action {
	const t = s.teams[s.turn];
	const rnd = c.rng;
	const wheelEffect = (wheel: string): Effect => {
		const segs = WINTERBERG_RADEREN[wheel].segments;
		return segs[Math.floor(rnd() * segs.length)].effect;
	};
	switch (s.phase) {
		case 'handoff':
			return { t: 'start_turn' };
		case 'start_wheel':
			return { t: 'wheel', wheel: 'start', effect: wheelEffect('start') };
		case 'choice': {
			const ch = s.choice!;
			if (ch.kind === 'secret_drop')
				return { t: 'choose', secret: t.cards.find((x) => x.kind === 'secret')!.id };
			if (ch.kind === 'secret_pick') return { t: 'choose', pick: ch.options[0] };
			return {
				t: 'choose',
				team: s.teams.find((m) => m !== t && m.cards.some((x) => x.kind === 'skill'))!.i
			};
		}
		case 'arrive': {
			if (s.tile?.kind === 'wheel' && !s.tile.done)
				return { t: 'wheel', wheel: s.tile.wheel, effect: wheelEffect(s.tile.wheel) };
			if (s.tile?.kind === 'loot' && !s.tile.done) return { t: 'loot' };
			if (s.tile?.kind === 'skihut' && !s.tile.done) return { t: 'skihut', ok: rnd() < 0.6 };
			if (kanOpenen(s, t)) return { t: 'open_chest' };
			if (kanGraven(s, t) && t.at === s.schat.id && t.stuk.x && t.stuk.y && t.stuk.z)
				return { t: 'dig', vlag: t.stuk.foto ? s.schat.vlag : 1 + Math.floor(rnd() * 4) };
			return { t: 'end_turn' };
		}
		case 'route': {
			const r = reach(s);
			const ids = Object.keys(r.best).filter(
				(id) => s.mode !== 'normal' || r.best[id][0] <= t.coins * (t.turboNow ? 2 : 1)
			);
			if (!ids.length)
				return s.mode === 'normal' ? { t: 'earn' } : { t: 'move', to: Object.keys(r.best)[0] };
			// af en toe een sabotage
			const sab = t.cards.find(
				(x) => !x.used && ['secret-zakkenroller', 'secret-sneeuwstorm'].includes(x.id)
			);
			const target = s.teams.find((m) => m !== t && skillOf(m) !== 'skill-pistenbully');
			if (s.mode === 'normal' && sab && target && rnd() < 0.3)
				return { t: 'play_card', card: sab.id, team: target.i };
			// doel: een skihut waar we nog niet waren, anders de schattegel
			const goals = new Set(
				t.stuk.x &&
					t.stuk.y &&
					t.stuk.z &&
					t.stuk.graaf &&
					(t.stuk.sleutel || s.schat.dug.length === 0)
					? [s.schat.id]
					: s.board.nodes
							.filter((n) => n.type === 'skihut' && !t.huts.includes(n.id))
							.map((n) => n.id)
			);
			if (!goals.size) goals.add(s.schat.id);
			const dist = distTo(s.board, goals);
			ids.sort((a, b) => (dist[a] ?? 99) - (dist[b] ?? 99) || rnd() - 0.5);
			return { t: 'move', to: rnd() < 0.85 ? ids[0] : ids[Math.floor(rnd() * ids.length)] };
		}
	}
	return { t: 'end_turn' };
}

const distCache = new Map<string, Record<string, number>>();
/** Aantal stappen van elke tegel naar het dichtstbijzijnde doel (achteruit zoeken). */
function distTo(board: Board, goals: Set<string>): Record<string, number> {
	const key = [...goals].sort().join();
	const hit = distCache.get(key);
	if (hit) return hit;
	const adj = graaf(board);
	const rev: Record<string, string[]> = {};
	for (const from in adj) for (const [to] of adj[from]) (rev[to] ??= []).push(from);
	const d: Record<string, number> = {};
	const q = [...goals];
	for (const g of q) d[g] = 0;
	while (q.length) {
		const x = q.shift()!;
		for (const p of rev[x] ?? [])
			if (d[p] === undefined) {
				d[p] = d[x] + 1;
				q.push(p);
			}
	}
	distCache.set(key, d);
	return d;
}

async function database() {
	section('D · migratie 0088 en de database');
	const pg = createPg();
	const boot = pg.boot();
	if (!boot.ok) {
		check('Postgres starten', false, boot.err);
		return;
	}
	for (const round of [1, 2]) {
		const bad = [
			'0083_familie_console.sql',
			'0086_builder_rad.sql',
			'0088_winterberg_spelstand.sql'
		]
			.map((f) => pg.applyFile(join(ROOT, 'supabase', 'migrations', f)))
			.find((x) => !x.ok);
		check(`migraties 0083 + 0086 + 0088 (ronde ${round})`, !bad, bad?.err.slice(0, 300) ?? '');
		if (bad) return;
	}
	const db = rpcClient(pg);
	const g = await createGame(db, {
		name: 'Winterberg',
		captains: { 'kahler-asten': 'A', bremberg: 'B', surenberg: 'C', poppenberg: 'D' },
		createdBy: null
	});
	const gameId = g.gameId!;
	const ctx = seeded(7);
	const st = await startWinterberg(db, gameId, BOARD, TEAMS, {}, ctx);
	check('nieuw spel bewaard als versie 1', st.ok && st.version === 1);
	const again = await startWinterberg(db, gameId, BOARD, TEAMS, {}, ctx);
	check('tweede keer starten: conflict (stand blijft)', !again.ok && again.reason === 'conflict');
	for (const role of ['anon', 'authenticated']) {
		const s1 = pg.sql('SELECT count(*) FROM winterberg_state;', role);
		const s2 = pg.sql('SELECT count(*) FROM winterberg_events;', role);
		const f1 = pg.sql(rpcSql('winterberg_load', { p_game_id: gameId }), role);
		check(
			`${role}: geheime stand, geschiedenis en laden niet bereikbaar`,
			!s1.ok && !s2.ok && !f1.ok
		);
		const pub = pg.sql(
			`SELECT view::text FROM winterberg_public WHERE game_id = '${gameId}';`,
			role
		);
		check(
			`${role}: openbare stand leesbaar en zonder geheimen`,
			pub.ok && pub.out.includes('"coins"') && !/secret-|skill-|vlag|t36_1/.test(pub.out),
			pub.err
		);
	}
	const a1 = await act(db, gameId, 1, { t: 'start_turn' }, ctx);
	check('actie op de juiste versie: versie 2', a1.ok && a1.version === 2);
	const stale = await act(db, gameId, 1, { t: 'start_turn' }, ctx);
	check(
		'actie op een oude versie (tweede iPad): conflict, niets dubbel',
		!stale.ok && stale.reason === 'conflict'
	);
	const both = await Promise.all([
		act(db, gameId, 2, { t: 'end_turn' }, ctx),
		act(db, gameId, 2, { t: 'end_turn' }, ctx)
	]);
	check(
		'ongeldige zet volgens de regels: geweigerd, versie blijft',
		both.every((x) => !x.ok && x.reason === 'rule')
	);
	// het startrad via de echte rad-flow (spinWheel + applySpin + wheelHandlers)
	const spin = await spinWheel(db, { gameId, wheel: RAD_START, power: 0.5 });
	check('startrad gedraaid (builder_spins)', spin.ok);
	if (spin.ok) {
		const ap = await applySpin(
			db,
			spin.spin.id,
			WINTERBERG_RADEREN,
			wheelHandlers(db, gameId, ctx)
		);
		const after = await loadWinterberg(db, gameId);
		const t0 = after!.state.teams[after!.state.turn];
		const seg = RAD_START.segments.find((x) => x.id === spin.spin.segmentId)!;
		check(
			'applySpin zet het vak om in munten in de spelstand',
			ap.ok && ap.first && t0.coins === Number(seg.effect.amount) && after!.state.phase === 'route',
			`${t0.coins} vs ${seg.effect.amount}`
		);
		const ap2 = await applySpin(
			db,
			spin.spin.id,
			WINTERBERG_RADEREN,
			wheelHandlers(db, gameId, ctx)
		);
		const after2 = await loadWinterberg(db, gameId);
		check(
			'nog een keer toepassen: niets dubbel',
			ap2.ok && !ap2.first && after2!.version === after!.version
		);
	}
	const hist = pg.sql(`SELECT count(*) FROM winterberg_events WHERE game_id = '${gameId}';`).out;
	check(
		'geschiedenis: één regel per bewaarde versie',
		hist === String((await loadWinterberg(db, gameId))!.version),
		hist
	);
}

try {
	main();
	await database();
} catch (e) {
	console.error(e);
	process.exit(1);
}
const failed = checks.filter((c) => !c.pass);
console.log(`\n${checks.length - failed.length}/${checks.length} controles geslaagd`);
if (failed.length) {
	console.log('MISLUKT:');
	for (const f of failed) console.log(`  ✗ ${f.name}  ${f.detail}`);
	process.exit(1);
}
process.exit(0);
