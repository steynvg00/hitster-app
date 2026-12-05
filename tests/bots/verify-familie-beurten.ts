// GEDRAGSCONTROLE voor het beurtmechanisme van de Familie-editie (Winterberg).
//
//   npm run bots:verify-familie-beurten
//
// ── Wat hier draait ──────────────────────────────────────────────────────────
// Migratie 0083 staat nog niet in Supabase (handmatig draaien). Daarom zet dit
// script een WEGWERP-Postgres op (initdb + pg_ctl uit de lokale installatie, in
// een tijdelijke map, eigen poort, alleen een unix-socket), voert de migratie
// er TWEE keer op uit (herhaalbaarheid), en draait daarna de ECHTE servercode
// (src/lib/server/familie/turns.ts) tegen die database. De rpc-laag gaat via
// psql als rol service_role — precies de rol die de app in Supabase gebruikt.
//
// Supabase-omgeving nagebootst: rollen anon/authenticated/service_role,
// service_role met BYPASSRLS, publicatie supabase_realtime, en Supabase's
// standaardrechten (ALTER DEFAULT PRIVILEGES … TO anon). Dat laatste is
// belangrijk: zonder die standaardrechten zou "anon kan niets" vanzelf slagen.
//
// ── Wat bewaakt wordt ────────────────────────────────────────────────────────
//   A  kaart en config: geldig, alles bereikbaar, kosten uit config
//   B  start: willekeurige volgorde één keer, iedereen op de start met startmunten
//   C  4 teams × 10 rondes: turn_number +1 per beurt, ronde +1 na het laatste
//      team, munten volgen een onafhankelijk orakel
//   D  dubbele "Beurt afronden" (na elkaar én tegelijk): precies één wint
//   E  onbetaalbare zet: console zegt "Je moet bijverdienen", server weigert,
//      ook als de TS-voorcontrole omzeild wordt; saldo blijft gelijk
//   F  overige poorten: verkeerd team, oud nummer, twee keer reizen/verdienen,
//      niet-bestaande verbinding, nog niet geclaimd
//   G  geheim blijft geheim: anon leest geen tabel, roept geen actie aan, en de
//      TV-RPC geeft precies de afgesproken velden
//
//   H  de lokale demo (/familie/voorbeeld, $lib/familie/demo-engine) volgt
//      dezelfde regels: dezelfde reeks acties — ook ongeldige — door de demo
//      en door de database, en na elke stap dezelfde uitkomst, dezelfde
//      stand en dezelfde TV-weergave
//
// Er wordt NIETS in Supabase gedraaid.

import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { FAMILIE_CONFIG } from '../../src/lib/familie/config.ts';
import {
	GRAPH,
	movesFrom,
	mustEarn,
	validateGraph,
	resolveMove
} from '../../src/lib/familie/graph.ts';
import { TEAM_SLUGS, type ConsoleState, type FamilieTeam } from '../../src/lib/familie/types.ts';
import {
	claimTurn,
	createGame,
	earnCoins,
	endTurn,
	loadConsoleState,
	makeMove,
	startGame,
	type RpcClient,
	type TurnRef
} from '../../src/lib/server/familie/turns.ts';
import {
	demoClaim,
	demoEarn,
	demoEndTurn,
	demoMove,
	demoTeamId,
	demoTvState,
	newDemo,
	type DemoResult,
	type DemoState
} from '../../src/lib/familie/demo-engine.ts';
import type { TeamSlug } from '../../src/lib/familie/types.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// FAMILIE_MIGRATION: alleen om de test zelf te controleren (mutatietest).
const MIGRATION =
	process.env.FAMILIE_MIGRATION ?? join(ROOT, 'supabase', 'migrations', '0083_familie_console.sql');

// ── uitkomsten ───────────────────────────────────────────────────────────────
type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];
function check(name: string, pass: boolean, detail = '') {
	checks.push({ name, pass, detail });
	console.log(`  ${pass ? '✓' : '✗'} ${name}${detail ? '  ' + detail : ''}`);
}
function section(t: string) {
	console.log(`\n── ${t}`);
}

// ── deterministisch toeval (zetkeuzes; de volgorde schudt de database zelf) ──
let seed = 20261203;
function rnd() {
	seed = (seed * 1103515245 + 12345) & 0x7fffffff;
	return seed / 0x7fffffff;
}

// ── wegwerp-Postgres ─────────────────────────────────────────────────────────
function which(bin: string): string | null {
	const r = spawnSync('which', [bin], { encoding: 'utf8' });
	return r.status === 0 ? r.stdout.trim() : null;
}

// Postgres weigert te starten zonder geldige locale (macOS-shells hebben vaak
// een LANG die initdb/postmaster niet kennen).
process.env.LC_ALL = 'C';
process.env.LANG = 'C';
process.env.PGOPTIONS = '-c client_min_messages=warning';

const dir = mkdtempSync(join(tmpdir(), 'familie-pg-'));
const dataDir = join(dir, 'data');
const port = String(56000 + Math.floor(Math.random() * 2000));
let started = false;

function pgCleanup() {
	if (started) spawnSync('pg_ctl', ['-D', dataDir, '-m', 'immediate', 'stop'], { stdio: 'ignore' });
	rmSync(dir, { recursive: true, force: true });
}
process.on('exit', pgCleanup);
process.on('SIGINT', () => process.exit(130));

function psqlArgs(extra: string[]): string[] {
	return [
		'-h',
		dir,
		'-p',
		port,
		'-U',
		'postgres',
		'-d',
		'postgres',
		'-X',
		'-q',
		'-At',
		'-v',
		'ON_ERROR_STOP=1',
		...extra
	];
}

/** Draai SQL als superuser (opzet) of met een SET ROLE ervoor. */
function sql(text: string, role?: string): { ok: boolean; out: string; err: string } {
	const full = role ? `SET ROLE ${role};\n${text}` : text;
	const r = spawnSync('psql', psqlArgs(['-c', full]), { encoding: 'utf8' });
	return { ok: r.status === 0, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() };
}
function sqlAsync(text: string, role?: string): Promise<{ ok: boolean; out: string; err: string }> {
	const full = role ? `SET ROLE ${role};\n${text}` : text;
	return new Promise((resolve) => {
		const p = spawn('psql', psqlArgs(['-c', full]));
		let out = '';
		let err = '';
		p.stdout.on('data', (d) => (out += d));
		p.stderr.on('data', (d) => (err += d));
		p.on('close', (code) => resolve({ ok: code === 0, out: out.trim(), err: err.trim() }));
	});
}

function lit(v: unknown): string {
	if (v === null || v === undefined) return 'NULL';
	if (typeof v === 'number') return String(v);
	if (typeof v === 'boolean') return v ? 'true' : 'false';
	if (typeof v === 'object') return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
	return `'${String(v).replace(/'/g, "''")}'`;
}
function rpcSql(fn: string, args: Record<string, unknown> = {}): string {
	const named = Object.entries(args).map(([k, v]) => `${k} => ${lit(v)}`);
	return `SELECT public.${fn}(${named.join(', ')})::text;`;
}

/** De rpc-interface die turns.ts verwacht, via psql als service_role. */
const db: RpcClient = {
	rpc(fn, args = {}) {
		const r = sql(rpcSql(fn, args), 'service_role');
		if (!r.ok) return Promise.resolve({ data: null, error: { message: r.err } });
		return Promise.resolve({ data: r.out === '' ? null : JSON.parse(r.out), error: null });
	}
};

function bootPostgres(): boolean {
	for (const b of ['initdb', 'pg_ctl', 'psql']) {
		if (!which(b)) {
			console.error(`✗ '${b}' niet gevonden — installeer PostgreSQL (brew install postgresql@16).`);
			return false;
		}
	}
	const init = spawnSync(
		'initdb',
		['-D', dataDir, '-A', 'trust', '-U', 'postgres', '-E', 'UTF8', '--locale=C', '--no-sync'],
		{
			encoding: 'utf8'
		}
	);
	if (init.status !== 0) {
		console.error(init.stderr);
		return false;
	}
	const start = spawnSync(
		'pg_ctl',
		[
			'-D',
			dataDir,
			'-l',
			join(dir, 'log'),
			'-w',
			'-o',
			`-k ${dir} -p ${port} -c listen_addresses=''`,
			'start'
		],
		{ encoding: 'utf8' }
	);
	if (start.status !== 0) {
		console.error(start.stderr, readFileSync(join(dir, 'log'), 'utf8'));
		return false;
	}
	started = true;
	const boot = sql(`
		CREATE ROLE anon NOLOGIN;
		CREATE ROLE authenticated NOLOGIN;
		CREATE ROLE service_role NOLOGIN BYPASSRLS;
		GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
		ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
		ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
		ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
		CREATE PUBLICATION supabase_realtime;
	`);
	if (!boot.ok) {
		console.error(boot.err);
		return false;
	}
	return true;
}

// 0084 (challenges) definieert familie_end_turn opnieuw en 0085 (formulier)
// familie_set_people; deze bot draait het beurtmechanisme dus tegen
// 0083 + 0084 + 0085, zoals het in Supabase komt te staan.
const MIGRATIONS = [
	MIGRATION,
	join(ROOT, 'supabase', 'migrations', '0084_familie_challenges.sql'),
	join(ROOT, 'supabase', 'migrations', '0085_familie_formulier.sql')
];
function applyMigration(): { ok: boolean; err: string } {
	for (const m of MIGRATIONS) {
		const r = spawnSync('psql', psqlArgs(['-f', m]), { encoding: 'utf8' });
		if (r.status !== 0)
			return { ok: false, err: `${m.split('/').pop()}: ${(r.stderr ?? '').trim()}` };
	}
	return { ok: true, err: '' };
}

// ── hulpjes ──────────────────────────────────────────────────────────────────
async function state(gameId: string): Promise<ConsoleState> {
	const s = await loadConsoleState(db, gameId);
	if (!s) throw new Error('spel verdwenen');
	return s;
}
function current(s: ConsoleState): FamilieTeam {
	const t = s.teams.find((x) => x.id === s.game.current_team_id);
	if (!t) throw new Error('geen huidig team');
	return t;
}
function ref(s: ConsoleState): TurnRef {
	return { gameId: s.game.id, teamId: s.game.current_team_id!, expectedTurn: s.game.turn_number };
}
async function newGame(name: string): Promise<string> {
	const r = await createGame(db, {
		name,
		captains: { 'kahler-asten': 'Anna', bremberg: 'Bas', surenberg: 'Cor', poppenberg: 'Dien' },
		createdBy: null
	});
	if (!r.ok || !r.gameId) throw new Error(`createGame: ${JSON.stringify(r)}`);
	return r.gameId;
}

// ═════════════════════════════════════════════════════════════════════════════
async function main() {
	section('A · kaart en config');
	const problems = validateGraph();
	check('graph.json is structureel geldig', problems.length === 0, problems.join('; '));
	const need = [
		'dorp',
		'kahler-asten',
		'bremberg',
		'poppenberg',
		'surenberg',
		'herrlohkopf',
		'kappe'
	];
	check(
		'alle zeven knooppunten aanwezig',
		need.every((n) => GRAPH.nodes.some((x) => x.id === n)),
		need.filter((n) => !GRAPH.nodes.some((x) => x.id === n)).join(', ')
	);
	check(
		'alle drie de verbindingstypes komen voor',
		(['lift', 'piste', 'bus'] as const).every((t) => GRAPH.edges.some((e) => e.type === t))
	);
	const fromDorp = movesFrom('dorp', 0);
	check(
		'kosten komen uit config (dorp, 0 munten)',
		fromDorp.every((m) => m.cost === FAMILIE_CONFIG.kosten[m.type]) && fromDorp.length > 0,
		fromDorp.map((m) => `${m.edgeId}=${m.cost}`).join(' ')
	);
	check(
		'piste is eenrichting (dorp kan niet de piste op)',
		!fromDorp.some((m) => m.type === 'piste')
	);
	check('vanuit het dorp met 0 munten: "Je moet bijverdienen"', mustEarn(fromDorp));
	check('vanuit het dorp met 2 munten: niet', !mustEarn(movesFrom('dorp', 2)));

	section('Postgres opzetten en migraties 0083–0085 twee keer draaien');
	if (!bootPostgres()) {
		check('wegwerp-Postgres gestart', false);
		return;
	}
	check('wegwerp-Postgres gestart', true, `poort ${port}`);
	const m1 = applyMigration();
	check('migraties 0083–0085 draaien', m1.ok, m1.err.split('\n').slice(0, 3).join(' | '));
	if (!m1.ok) return;
	const m2 = applyMigration();
	check(
		'migraties 0083–0085 zijn herhaalbaar (tweede keer)',
		m2.ok,
		m2.err.split('\n').slice(0, 3).join(' | ')
	);

	// ── B · start ─────────────────────────────────────────────────────────────
	section('B · start');
	const gameId = await newGame('Proefspel');
	let s = await state(gameId);
	check('spel in lobby met vier teams', s.game.status === 'lobby' && s.teams.length === 4);

	const early = await endTurn(db, { gameId, teamId: s.teams[0].id, expectedTurn: 0 });
	check(
		'beurt afronden vóór de start doet niets',
		!early.ok && early.reason === 'not_running',
		JSON.stringify(early.ok ? '' : early.reason)
	);

	const st = await startGame(db, gameId);
	check('start lukt', st.ok);
	s = await state(gameId);
	const idx = s.teams.map((t) => t.turn_index).sort();
	check(
		'beurtvolgorde is een permutatie van 0..3',
		JSON.stringify(idx) === '[0,1,2,3]',
		JSON.stringify(idx)
	);
	check(
		'iedereen op de start met startmunten',
		s.teams.every(
			(t) => t.position_node === FAMILIE_CONFIG.startNode && t.coins === FAMILIE_CONFIG.startCoins
		)
	);
	check(
		'ronde 1, beurt 1, team met turn_index 0 aan de beurt, nog niet geclaimd',
		s.game.status === 'running' &&
			s.game.round === 1 &&
			s.game.turn_number === 1 &&
			current(s).turn_index === 0 &&
			!s.game.turn_claimed
	);
	const order1 = s.teams.map((t) => `${t.slug}:${t.turn_index}`).join(',');
	const again = await startGame(db, gameId);
	const order2 = (await state(gameId)).teams.map((t) => `${t.slug}:${t.turn_index}`).join(',');
	check(
		'tweede start doet niets (volgorde één keer geschud)',
		!again.ok && again.reason === 'already_started' && order1 === order2
	);

	// Schudt de database echt? 12 spellen: niet allemaal dezelfde eerste.
	const firsts = new Set<string>();
	for (let i = 0; i < 12; i++) {
		const g = await newGame(`schud-${i}`);
		await startGame(db, g);
		firsts.add(current(await state(g)).slug);
	}
	check(
		'volgorde wordt echt geschud (12 starts, >1 verschillend startteam)',
		firsts.size > 1,
		[...firsts].join(',')
	);

	// ── C + D · 4 teams × 10 rondes ───────────────────────────────────────────
	section('C/D · 4 teams × 10 rondes, met dubbele en gelijktijdige "Beurt afronden"');
	const coins = new Map(s.teams.map((t) => [t.id, t.coins]));
	const pos = new Map(s.teams.map((t) => [t.id, t.position_node]));
	const order = [...s.teams].sort((a, b) => a.turn_index! - b.turn_index!).map((t) => t.id);
	const turnErrors: string[] = [];
	let doubleOk = 0;
	let raceOk = 0;
	let raceRuns = 0;
	let moves = 0;
	let earns = 0;
	let broke = 0;

	for (let round = 1; round <= 10; round++) {
		for (let k = 0; k < 4; k++) {
			s = await state(gameId);
			const want = order[k];
			if (s.game.current_team_id !== want) turnErrors.push(`r${round}k${k}: verkeerd team`);
			if (s.game.round !== round) turnErrors.push(`r${round}k${k}: ronde ${s.game.round}`);
			if (s.game.turn_number !== (round - 1) * 4 + k + 1)
				turnErrors.push(`r${round}k${k}: beurt ${s.game.turn_number}`);

			const r = ref(s);
			const c = await claimTurn(db, r);
			if (!c.ok) turnErrors.push(`claim: ${c.reason}`);

			const me = current(await state(gameId));
			let options = movesFrom(me.position_node, me.coins);
			let earned = false;
			if (mustEarn(options)) {
				broke++;
				const e = await earnCoins(db, r);
				if (!e.ok) turnErrors.push(`earn(blut): ${e.reason}`);
				coins.set(me.id, coins.get(me.id)! + FAMILIE_CONFIG.bijverdienen);
				earned = true;
				earns++;
				options = movesFrom(me.position_node, coins.get(me.id)!);
			}
			const affordable = options.filter((o) => o.affordable);
			if (affordable.length && rnd() < 0.85) {
				const pick = affordable[Math.floor(rnd() * affordable.length)];
				const mv = await makeMove(db, { ...r, edgeId: pick.edgeId });
				if (!mv.ok) turnErrors.push(`move ${pick.edgeId}: ${mv.reason}`);
				else {
					coins.set(me.id, coins.get(me.id)! - pick.cost);
					pos.set(me.id, pick.to);
					moves++;
				}
			}
			if (!earned && rnd() < 0.3) {
				const e = await earnCoins(db, r);
				if (!e.ok) turnErrors.push(`earn: ${e.reason}`);
				coins.set(me.id, coins.get(me.id)! + FAMILIE_CONFIG.bijverdienen);
				earns++;
			}

			const useRace = (round + k) % 3 === 0;
			if (useRace) {
				// Twee tikken tegelijk: twee losse verbindingen, zelfde turn_number.
				raceRuns++;
				const q = rpcSql('familie_end_turn', {
					p_game_id: r.gameId,
					p_team_id: r.teamId,
					p_expected_turn: r.expectedTurn
				});
				const [a, b] = await Promise.all([
					sqlAsync(q, 'service_role'),
					sqlAsync(q, 'service_role')
				]);
				const oks = [a, b].map((x) => (x.ok ? JSON.parse(x.out).ok : 'err'));
				const reasons = [a, b].map((x) => (x.ok ? (JSON.parse(x.out).reason ?? '') : x.err));
				if (oks.filter((o) => o === true).length === 1 && reasons.includes('stale')) raceOk++;
				else
					turnErrors.push(`race r${round}k${k}: ${JSON.stringify(oks)} ${JSON.stringify(reasons)}`);
			} else {
				const e1 = await endTurn(db, r);
				if (!e1.ok) turnErrors.push(`end: ${e1.reason}`);
				const before = await state(gameId);
				const e2 = await endTurn(db, r); // dubbele tik / retry met oud nummer
				const after = await state(gameId);
				if (
					!e2.ok &&
					e2.reason === 'stale' &&
					after.game.turn_number === before.game.turn_number &&
					after.game.current_team_id === before.game.current_team_id &&
					after.game.round === before.game.round
				)
					doubleOk++;
				else turnErrors.push(`dubbel r${round}k${k}: ${JSON.stringify(e2)}`);
			}
		}
	}
	s = await state(gameId);
	check(
		'40 beurten: juiste team, beurtnummer en ronde, geen fouten',
		turnErrors.length === 0,
		turnErrors.slice(0, 4).join(' | ')
	);
	check(
		'na 10 rondes: ronde 11, beurt 41, eerste team weer aan de beurt',
		s.game.round === 11 && s.game.turn_number === 41 && s.game.current_team_id === order[0],
		`ronde ${s.game.round}, beurt ${s.game.turn_number}`
	);
	const coinDiff = s.teams.filter(
		(t) => t.coins !== coins.get(t.id) || t.position_node !== pos.get(t.id)
	);
	check(
		'munten en posities volgen het orakel',
		coinDiff.length === 0,
		coinDiff.map((t) => `${t.slug}: ${t.coins}≠${coins.get(t.id)}`).join(' ')
	);
	check(
		`dubbele tik na elkaar: tweede doet niets (${doubleOk}×)`,
		doubleOk === 40 - raceRuns && doubleOk > 0
	);
	check(
		`twee tikken tegelijk: precies één wint (${raceOk}/${raceRuns}×)`,
		raceOk === raceRuns && raceRuns > 0
	);
	check(
		`zetten gedaan: ${moves}, bijverdiend: ${earns}, blut-beurten: ${broke}`,
		moves > 10 && earns > 0
	);
	const logCount = sql(
		`SELECT count(*) FROM familie_log WHERE game_id = '${gameId}' AND type = 'turn_ended';`
	);
	check('log: precies 40 keer turn_ended', logCount.out === '40', `gevonden ${logCount.out}`);

	// ── E · onbetaalbare zet ──────────────────────────────────────────────────
	section('E · onbetaalbare zet');
	const g2 = await newGame('Blut');
	await startGame(db, g2);
	s = await state(g2);
	// Zet het huidige team met 1 munt in het dorp (opzet als superuser; zo
	// testen we de regel, niet het pad ernaartoe).
	sql(`UPDATE familie_teams SET coins = 1 WHERE id = '${s.game.current_team_id}';`);
	s = await state(g2);
	let r2 = ref(s);
	await claimTurn(db, r2);
	const me2 = current(s);
	const opts2 = movesFrom(me2.position_node, me2.coins);
	check(
		'console: "Je moet bijverdienen" (dorp, 1 munt)',
		mustEarn(opts2),
		opts2.map((o) => `${o.toLabel} ${o.cost} (mist ${o.short})`).join(', ')
	);
	const lift = opts2.find((o) => o.type === 'lift')!;
	const tsTry = await makeMove(db, { ...r2, edgeId: lift.edgeId });
	check('server (TS) weigert de lift', !tsTry.ok && tsTry.reason === 'insufficient_coins');
	// Omzeil de TS-voorcontrole: rechtstreeks de RPC met de echte kosten.
	const dest = resolveMove(me2.position_node, lift.edgeId)!;
	const raw = await db.rpc('familie_move', {
		...{ p_game_id: r2.gameId, p_team_id: r2.teamId, p_expected_turn: r2.expectedTurn },
		p_from: me2.position_node,
		p_to: dest.to,
		p_via: lift.edgeId,
		p_cost: dest.cost
	});
	const rawP = raw.data as { ok: boolean; reason?: string };
	check(
		'database weigert hem ook (TS omzeild)',
		rawP && !rawP.ok && rawP.reason === 'insufficient_coins',
		JSON.stringify(rawP?.reason)
	);
	s = await state(g2);
	check(
		'saldo en positie ongewijzigd',
		current(s).coins === 1 && current(s).position_node === 'dorp' && !s.game.turn_moved
	);
	const e = await earnCoins(db, r2);
	s = await state(g2);
	check(
		'na bijverdienen: 3 munten en de lift is betaalbaar',
		e.ok && current(s).coins === 3 && !mustEarn(movesFrom('dorp', 3))
	);
	const ok2 = await makeMove(db, { ...r2, edgeId: lift.edgeId });
	s = await state(g2);
	check(
		'lift genomen, 1 munt over',
		ok2.ok && current(s).coins === 1 && current(s).position_node === lift.to
	);

	// ── F · overige poorten ───────────────────────────────────────────────────
	section('F · overige poorten');
	const again2 = await makeMove(db, { ...r2, edgeId: movesFrom(lift.to, 9)[0].edgeId });
	check(
		'tweede verplaatsing in dezelfde beurt geweigerd',
		!again2.ok && again2.reason === 'already_moved'
	);
	const earn2 = await earnCoins(db, r2);
	check('tweede keer bijverdienen geweigerd', !earn2.ok && earn2.reason === 'already_earned');
	const other = s.teams.find((t) => t.id !== s.game.current_team_id)!;
	const wrong = await endTurn(db, { ...r2, teamId: other.id });
	check('ander team kan de beurt niet afronden', !wrong.ok && wrong.reason === 'not_your_turn');
	const stale = await endTurn(db, { ...r2, expectedTurn: r2.expectedTurn - 1 });
	check('oud beurtnummer: niets', !stale.ok && stale.reason === 'stale');
	const noEdge = await makeMove(db, { ...r2, edgeId: 'bestaat-niet' });
	check(
		'niet-bestaande verbinding geweigerd',
		!noEdge.ok && (noEdge.reason === 'no_connection' || noEdge.reason === 'already_moved')
	);
	await endTurn(db, r2);
	s = await state(g2);
	r2 = ref(s);
	const unclaimedMove = await makeMove(db, {
		...r2,
		edgeId: movesFrom(current(s).position_node, 9)[0].edgeId
	});
	check(
		'zet vóór "Wij zijn het team" geweigerd',
		!unclaimedMove.ok && unclaimedMove.reason === 'not_claimed'
	);
	await claimTurn(db, r2);
	const farEdge = GRAPH.edges.find((ed) => ed.id === 'lift-surenberg-poppenberg')!;
	const notHere = await makeMove(db, { ...r2, edgeId: farEdge.id });
	check(
		'verbinding die niet vanaf je positie vertrekt geweigerd',
		!notHere.ok && notHere.reason === 'no_connection'
	);
	const claimTwice = await claimTurn(db, r2);
	check('"Wij zijn het team" twee keer: idempotent', claimTwice.ok);

	// ── G · geheim blijft geheim ──────────────────────────────────────────────
	section('G · anon en de TV');
	for (const t of ['familie_games', 'familie_teams', 'familie_log']) {
		const q = sql(`SELECT count(*) FROM ${t};`, 'anon');
		check(
			`anon leest ${t} niet`,
			!q.ok && /permission denied/.test(q.err),
			q.ok ? `gaf ${q.out}` : ''
		);
	}
	const anonMove = sql(
		rpcSql('familie_end_turn', {
			p_game_id: g2,
			p_team_id: r2.teamId,
			p_expected_turn: r2.expectedTurn
		}),
		'anon'
	);
	check(
		'anon kan familie_end_turn niet aanroepen',
		!anonMove.ok && /permission denied/.test(anonMove.err)
	);
	const anonState = sql(rpcSql('familie_console_state', { p_game_id: g2 }), 'anon');
	check(
		'anon kan familie_console_state niet aanroepen',
		!anonState.ok && /permission denied/.test(anonState.err)
	);
	const anonWrite = sql(`UPDATE familie_tv_signal SET seq = 0;`, 'anon');
	check('anon kan het signaal niet beschrijven', !anonWrite.ok);
	const sig = sql(`SELECT seq FROM familie_tv_signal WHERE game_id = '${gameId}';`, 'anon');
	check('anon leest het signaal (realtime)', sig.ok && Number(sig.out) > 40, `seq ${sig.out}`);
	const sigCols = sql(
		`SELECT string_agg(column_name, ',' ORDER BY column_name) FROM information_schema.columns WHERE table_name = 'familie_tv_signal';`
	);
	check(
		'signaal bevat alleen game_id, seq, updated_at',
		sigCols.out === 'game_id,seq,updated_at',
		sigCols.out
	);
	const pub = sql(
		`SELECT string_agg(tablename, ',') FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename LIKE 'familie%';`
	);
	check('alleen het signaal staat in supabase_realtime', pub.out === 'familie_tv_signal', pub.out);

	const tv = sql(rpcSql('familie_tv_state', { p_game_id: gameId }), 'anon');
	check('anon kan familie_tv_state aanroepen', tv.ok, tv.err);
	if (tv.ok) {
		const j = JSON.parse(tv.out);
		const topKeys = Object.keys(j).sort().join(',');
		check(
			'TV: velden op spelniveau',
			topKeys === 'game_id,name,round,status,teams,turn_number',
			topKeys
		);
		const teamKeys = Object.keys(j.teams[0]).sort().join(',');
		check(
			'TV: velden per team',
			teamKeys === 'coins,hints_found,is_current,name,position_node,slug,turn_index',
			teamKeys
		);
		check(
			'TV: geen koppelcode, geen log, geen ids van teams',
			!/console_code|payload|captain/.test(tv.out)
		);
		check(
			'TV: precies één team aan de beurt',
			j.teams.filter((t: { is_current: boolean }) => t.is_current).length === 1
		);
	}
	const tvDefault = sql(rpcSql('familie_tv_state'), 'anon');
	check(
		'TV zonder spel-id kiest een lopend spel',
		tvDefault.ok && JSON.parse(tvDefault.out)?.status === 'running'
	);

	// ── H · lokale demo = database ────────────────────────────────────────────
	section('H · lokale demo volgt dezelfde regels als de database');
	const g3 = await newGame('Pariteit');
	await startGame(db, g3);
	let ds = await state(g3);
	const dbOrder = [...ds.teams].sort((a, b) => a.turn_index! - b.turn_index!).map((t) => t.slug);
	let demo: DemoState = newDemo({ order: dbOrder });
	const dbId = new Map(ds.teams.map((t) => [t.slug, t.id]));

	const snapDb = (x: ConsoleState) =>
		JSON.stringify({
			turn: x.game.turn_number,
			round: x.game.round,
			cur: x.teams.find((t) => t.id === x.game.current_team_id)?.slug,
			flags: [x.game.turn_claimed, x.game.turn_moved, x.game.turn_earned],
			teams: [...x.teams]
				.sort((a, b) => a.slug.localeCompare(b.slug))
				.map((t) => [t.slug, t.position_node, t.coins, t.turn_index])
		});
	const snapDemo = (d: DemoState) =>
		JSON.stringify({
			turn: d.turn_number,
			round: d.round,
			cur: d.teams.find((t) => t.id === d.current_team_id)?.slug,
			flags: [d.turn_claimed, d.turn_moved, d.turn_earned],
			teams: [...d.teams]
				.sort((a, b) => a.slug.localeCompare(b.slug))
				.map((t) => [t.slug, t.position_node, t.coins, t.turn_index])
		});
	check('startstand gelijk (zelfde volgorde)', snapDb(ds) === snapDemo(demo));

	const mismatches: string[] = [];
	const reasons = new Map<string, number>();
	const STEPS = 400;
	for (let i = 0; i < STEPS; i++) {
		const cur = demo.teams.find((t) => t.id === demo.current_team_id)!;
		// Meestal het team aan de beurt met het juiste nummer; soms fout.
		const actor: TeamSlug = rnd() < 0.1 ? dbOrder[Math.floor(rnd() * dbOrder.length)] : cur.slug;
		const expectedTurn = rnd() < 0.08 ? demo.turn_number - 1 : demo.turn_number;
		const roll = rnd();
		const kind = roll < 0.25 ? 'claim' : roll < 0.6 ? 'move' : roll < 0.75 ? 'earn' : 'end';
		let edgeId = '';
		if (kind === 'move') {
			const here = movesFrom(cur.position_node, 99);
			edgeId =
				rnd() < 0.15 || here.length === 0
					? GRAPH.edges[Math.floor(rnd() * GRAPH.edges.length)].id // vaak niet vanaf hier
					: here[Math.floor(rnd() * here.length)].edgeId; // ook te dure
		}

		const dbRef = { gameId: g3, teamId: dbId.get(actor)!, expectedTurn };
		const demoRef = { teamId: demoTeamId(actor), expectedTurn };
		let a: { ok: boolean; reason?: string };
		let b: DemoResult;
		if (kind === 'claim') {
			a = await claimTurn(db, dbRef);
			b = demoClaim(demo, demoRef);
		} else if (kind === 'move') {
			a = await makeMove(db, { ...dbRef, edgeId });
			b = demoMove(demo, { ...demoRef, edgeId });
		} else if (kind === 'earn') {
			a = await earnCoins(db, dbRef);
			b = demoEarn(demo, demoRef);
		} else {
			a = await endTurn(db, dbRef);
			b = demoEndTurn(demo, demoRef);
		}
		demo = b.state;
		ds = await state(g3);

		const outA = a.ok ? 'ok' : a.reason;
		const outB = b.ok ? 'ok' : b.reason;
		reasons.set(`${kind}:${outB}`, (reasons.get(`${kind}:${outB}`) ?? 0) + 1);
		if (outA !== outB) mismatches.push(`stap ${i} ${kind} ${actor}: db ${outA} ≠ demo ${outB}`);
		else if (snapDb(ds) !== snapDemo(demo))
			mismatches.push(
				`stap ${i} ${kind}: stand wijkt af\n    db   ${snapDb(ds)}\n    demo ${snapDemo(demo)}`
			);
		if (mismatches.length >= 3) break;
	}
	check(
		`${STEPS} acties: zelfde uitkomst en zelfde stand na elke stap`,
		mismatches.length === 0,
		mismatches.join(' | ')
	);
	const seen = [...reasons.keys()].map((k) => k.split(':')[1]);
	const want = [
		'ok',
		'stale',
		'not_your_turn',
		'not_claimed',
		'already_moved',
		'already_earned',
		'insufficient_coins',
		'no_connection'
	];
	check(
		'alle weigeringen zijn daarbij langsgekomen',
		want.every((r) => seen.includes(r)),
		`ontbreekt: ${want.filter((r) => !seen.includes(r)).join(', ') || '—'}`
	);
	check(`meerdere rondes gespeeld (nu ronde ${demo.round})`, demo.round >= 4);

	const tvDb = sql(rpcSql('familie_tv_state', { p_game_id: g3 }), 'anon');
	const tvDemo = demoTvState(demo);
	// Sleutels sorteren: jsonb bewaart objectsleutels in zijn eigen volgorde.
	const canon = (v: unknown): unknown =>
		Array.isArray(v)
			? v.map(canon)
			: v && typeof v === 'object'
				? Object.fromEntries(
						Object.keys(v)
							.sort()
							.map((k) => [k, canon((v as Record<string, unknown>)[k])])
					)
				: v;
	const pick = (j: { status: string; round: number; turn_number: number; teams: unknown[] }) =>
		JSON.stringify(canon({ s: j.status, r: j.round, t: j.turn_number, teams: j.teams }));
	const tvA = tvDb.ok ? pick(JSON.parse(tvDb.out)) : '';
	const tvB = pick(tvDemo);
	check(
		'TV-weergave van de demo = familie_tv_state (zelfde velden en waarden)',
		tvDb.ok && tvA === tvB,
		tvDb.ok ? (tvA === tvB ? '' : `\n    db   ${tvA}\n    demo ${tvB}`) : tvDb.err
	);

	void TEAM_SLUGS;
}

main()
	.catch((err) => {
		check('script liep zonder uitzondering', false, String(err?.stack ?? err));
	})
	.finally(() => {
		const failed = checks.filter((c) => !c.pass);
		console.log(`\n${checks.length - failed.length}/${checks.length} controles geslaagd`);
		if (failed.length) {
			console.log('MISLUKT:');
			for (const f of failed) console.log(`  ✗ ${f.name}  ${f.detail}`);
		}
		process.exit(failed.length ? 1 : 0);
	});
