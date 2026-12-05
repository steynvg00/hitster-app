// GEDRAGSCONTROLE voor de challenge-engine van de Familie-editie.
//
//   npm run bots:verify-familie-challenges
//
// Draait migraties 0083 + 0084 + 0085 (twee keer: herhaalbaarheid) op een
// WEGWERP-Postgres (tests/bots/familie-pg.ts) en daarna de ECHTE servercode
// (src/lib/server/familie/{turns,challenges}.ts) als service_role; de TV als
// anon. Er wordt NIETS in Supabase gedraaid.
//
//   A  engine, puur: lidmaatschap (Steyn telt bij beide teams van 3),
//      onderwerpregel, verschillende namen per challenge, spreiding,
//      herhaling als het niet anders kan, judge, beloning
//   B  database: migraties, familie inladen (seed), rechten
//   C  bijverdienen = challenge: één per beurt, geen antwoorden in de
//      console-payload, geen antwoorden in de TV-payload, beurt afronden
//      geblokkeerd zolang hij loopt
//   D  versturen: beloning, dubbel versturen (na elkaar én tegelijk) is
//      idempotent, resultaatscherm verraadt niets, wegtikken
//   E  deadline: te late inzending telt niet (concept telt), automatisch
//      afronden met het concept, met een echte korte klok, 'deadline' niet
//      vóór de tijd
//   F  onderwerpregel door de database heen, 48 beurten, ook voor Steyn;
//      munten volgen een orakel

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { FAMILIE_CONFIG } from '../../src/lib/familie/config.ts';
import { TEAM_SLUGS, type ConsoleState, type TeamSlug } from '../../src/lib/familie/types.ts';
import {
	CHALLENGE_TYPES,
	reward,
	wieIsDit,
	wieZeiDit
} from '../../src/lib/familie/challenges/index.ts';
import {
	eligibleSubjects,
	teamMembership,
	teamSize
} from '../../src/lib/familie/challenges/subjects.ts';
import { DEV_SEED_PEOPLE } from '../../src/lib/familie/challenges/seed-dev.ts';
import type {
	PastRun,
	Person,
	PersonFact,
	StoredItem
} from '../../src/lib/familie/challenges/types.ts';
import type { ChallengeRun } from '../../src/lib/familie/challenges/view.ts';
import {
	claimTurn,
	createGame,
	earnCoins,
	endTurn,
	loadConsoleState,
	startGame,
	type TurnRef
} from '../../src/lib/server/familie/turns.ts';
import {
	ackChallenge,
	consoleChallenge,
	currentRun,
	loadContext,
	saveDraft,
	seedDevPeople,
	settleExpired,
	startChallenge,
	submitChallenge
} from '../../src/lib/server/familie/challenges.ts';
import { createPg, rpcClient, rpcClientAsync, rpcSql } from './familie-pg.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIGRATIONS = [
	join(ROOT, 'supabase', 'migrations', '0083_familie_console.sql'),
	process.env.FAMILIE_MIGRATION_0084 ??
		join(ROOT, 'supabase', 'migrations', '0084_familie_challenges.sql'),
	join(ROOT, 'supabase', 'migrations', '0085_familie_formulier.sql')
];
const CFG = FAMILIE_CONFIG;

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

function makeRng(seed: number) {
	let s = seed;
	return () => {
		s = (s * 1103515245 + 12345) & 0x7fffffff;
		return s / 0x7fffffff;
	};
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const NAMES = DEV_SEED_PEOPLE.map((p) => p.name);
const nameRe = (n: string) => new RegExp(`\\b${n}\\b`);

// ── pure wereld uit de seed (A) ──────────────────────────────────────────────
function pureWorld() {
	const teams = TEAM_SLUGS.map((slug) => ({ id: `team-${slug}`, slug }));
	const people: Person[] = [];
	const facts: PersonFact[] = [];
	DEV_SEED_PEOPLE.forEach((p, i) => {
		const id = `p${i}`;
		people.push({ id, name: p.name, team_id: p.team_slug ? `team-${p.team_slug}` : null });
		p.facts.forEach((f, j) =>
			facts.push({ id: `${id}-f${j}`, person_id: id, kind: f.kind, value: f.value })
		);
	});
	return { teams, people, facts };
}

function subjectsOf(items: StoredItem[]): string[] {
	return items.map((i) => (i.key as { subject_id: string }).subject_id);
}

// ═════════════════════════════════════════════════════════════════════════════
async function main() {
	// ── A · engine, puur ──────────────────────────────────────────────────────
	section('A · engine (puur)');
	const W = pureWorld();
	const teamIds = W.teams.map((t) => t.id);
	const members = teamMembership(W.people, teamIds);
	const steyn = W.people.find((p) => p.name === 'Steyn')!;
	const sizes = Object.fromEntries(W.teams.map((t) => [t.slug, teamSize(W.people, t.id)]));
	const direct = (slug: string) => W.people.filter((p) => p.team_id === `team-${slug}`).length;
	check(
		'seed: 15 namen, 4+4+3+3, Steyn los',
		W.people.length === 15 &&
			TEAM_SLUGS.map(direct).join('+') === '4+4+3+3' &&
			steyn.team_id === null,
		TEAM_SLUGS.map(direct).join('+')
	);
	const smallTeams = W.teams.filter((t) => direct(t.slug) === 3);
	const bigTeams = W.teams.filter((t) => direct(t.slug) === 4);
	check(
		'Steyn is lid van beide teams van 3, niet van de teams van 4',
		smallTeams.every((t) => members.get(t.id)!.has(steyn.id)) &&
			bigTeams.every((t) => !members.get(t.id)!.has(steyn.id))
	);
	check(
		'aantal vragen = werkelijke teamgrootte: 4, 4, 3, 3 (Steyn telt niet mee)',
		TEAM_SLUGS.map((s) => sizes[s]).join(',') === '4,4,3,3',
		JSON.stringify(sizes)
	);
	for (const t of W.teams) {
		const el = eligibleSubjects(W.people, W.facts, members.get(t.id)!, 'photo');
		const bad = el.filter((p) => members.get(t.id)!.has(p.id));
		check(
			`onderwerpen voor ${t.slug}: niemand uit het eigen team, Steyn ${bigTeams.includes(t) ? 'wel' : 'niet'}`,
			bad.length === 0 && el.some((p) => p.id === steyn.id) === bigTeams.includes(t),
			`${el.length} kandidaten`
		);
	}
	check(
		'seed-zinnen bevatten geen enkele naam',
		DEV_SEED_PEOPLE.every((p) =>
			p.facts.every((f) => f.kind !== 'quote' || NAMES.every((n) => !nameRe(n).test(f.value)))
		)
	);
	check(
		'seed-foto-URL’s bevatten geen enkele naam',
		DEV_SEED_PEOPLE.every((p) =>
			p.facts.every(
				(f) =>
					f.kind !== 'photo' || NAMES.every((n) => !f.value.toLowerCase().includes(n.toLowerCase()))
			)
		)
	);
	check(
		'alles in de seed is als PLACEHOLDER gemarkeerd',
		DEV_SEED_PEOPLE.every((p) =>
			p.facts.every(
				(f) => f.is_placeholder && (f.kind !== 'quote' || f.value.startsWith('[PLACEHOLDER]'))
			)
		)
	);

	// Vele generaties: regel, verschillende namen, N items.
	let ruleOk = true;
	let distinctOk = true;
	let countOk = true;
	let steynToBig = 0;
	const rng = makeRng(7);
	for (let i = 0; i < 400; i++) {
		const t = W.teams[i % 4];
		const type = CHALLENGE_TYPES[i % CHALLENGE_TYPES.length];
		const items = type.generate({
			people: W.people,
			facts: W.facts,
			teamId: t.id,
			members: members.get(t.id)!,
			count: teamSize(W.people, t.id),
			pastRuns: [],
			rng
		})!;
		const subs = subjectsOf(items);
		if (subs.some((s) => members.get(t.id)!.has(s))) ruleOk = false;
		if (new Set(subs).size !== subs.length) distinctOk = false;
		if (items.length !== teamSize(W.people, t.id)) countOk = false;
		if (subs.includes(steyn.id)) steynToBig += bigTeams.includes(t) ? 1 : -1000;
	}
	check('400 generaties: onderwerp nooit uit het team aan de beurt', ruleOk);
	check('400 generaties: elke naam hooguit één keer per challenge', distinctOk);
	check('400 generaties: N = werkelijke teamgrootte (4 of 3 items)', countOk);

	// Eén ronde "Wie is dit?" langs alle vier de teams, met spreiding: 4+4+3+3
	// = 14 vragen, en dus 14 van de 15 foto's (in elke beurtvolgorde).
	{
		let totalOk = true;
		const distinct: number[] = [];
		const orders = [
			[0, 1, 2, 3],
			[2, 3, 0, 1],
			[0, 2, 1, 3],
			[3, 1, 2, 0]
		];
		for (let seedN = 1; seedN <= 25; seedN++) {
			for (const order of orders) {
				const r = makeRng(seedN * 31);
				const past: PastRun[] = [];
				for (const ti of order) {
					const t = W.teams[ti];
					const items = wieIsDit.generate({
						people: W.people,
						facts: W.facts,
						teamId: t.id,
						members: members.get(t.id)!,
						count: teamSize(W.people, t.id),
						pastRuns: past,
						rng: r
					})!;
					past.push({ team_id: t.id, kind: 'wie-is-dit', turn_number: past.length + 1, items });
				}
				const all = past.flatMap((p) => subjectsOf(p.items));
				if (all.length !== 14) totalOk = false;
				distinct.push(new Set(all).size);
			}
		}
		check('één ronde langs de vier teams: 14 vragen', totalOk);
		// Meting, geen eis: de spreiding kiest per beurt (minst gebruikt eerst),
		// niet vooruit voor de hele ronde. Een team dat laat aan de beurt is kan
		// alleen zijn eigen leden nog 'vers' over hebben; dan wordt er herhaald.
		const hist = [12, 13, 14].map((k) => `${k}: ${distinct.filter((d) => d === k).length}×`);
		console.log(`  · verschillende foto's per ronde (100 rondes): ${hist.join(', ')}`);
	}
	check('Steyn alleen bij de teams van 4 (en daar wel)', steynToBig > 0, `${steynToBig}×`);

	// Spreiding: één team, achter elkaar. 11 kandidaten, 4 per keer.
	{
		const t = bigTeams[0];
		const past: PastRun[] = [];
		const r2 = makeRng(99);
		const seen: string[][] = [];
		for (let k = 0; k < 3; k++) {
			const items = wieIsDit.generate({
				people: W.people,
				facts: W.facts,
				teamId: t.id,
				members: members.get(t.id)!,
				count: 4,
				pastRuns: past,
				rng: r2
			})!;
			seen.push(subjectsOf(items));
			past.push({ team_id: t.id, kind: 'wie-is-dit', turn_number: k + 1, items });
		}
		const first8 = [...seen[0], ...seen[1]];
		check(
			'spreiding: eerste twee challenges, 8 verschillende onderwerpen',
			new Set(first8).size === 8
		);
		const rep = seen[2].filter((s) => first8.includes(s)).length;
		check(
			'spreiding: derde challenge pakt eerst de 3 die nog niet geweest zijn, herhaalt er 1',
			rep === 1,
			`${rep} herhaald`
		);
		// Na herhaling: ander feit (zin) als die er is.
		const qPast: PastRun[] = [];
		const r3 = makeRng(5);
		const usedFacts: string[] = [];
		for (let k = 0; k < 6; k++) {
			const items = wieZeiDit.generate({
				people: W.people,
				facts: W.facts,
				teamId: t.id,
				members: members.get(t.id)!,
				count: 4,
				pastRuns: qPast,
				rng: r3
			})!;
			usedFacts.push(...items.map((i) => (i.key as { fact_id: string }).fact_id));
			qPast.push({ team_id: t.id, kind: 'wie-zei-dit', turn_number: k + 1, items });
		}
		// 11 kandidaten × 2 zinnen = 22 zinnen; 24 gebruikt → hooguit 2 dubbel.
		const dupFacts = usedFacts.length - new Set(usedFacts).size;
		check(
			'zinnen: herhaalde persoon krijgt eerst zijn andere zin',
			dupFacts <= 2,
			`${dupFacts} dubbel`
		);
	}
	// Minder kandidaten dan N: dan minder vragen, nooit dubbele namen.
	{
		const few = W.people.slice(0, 3); // Steyn, Johan, Josta
		const items = wieIsDit.generate({
			people: few,
			facts: W.facts,
			teamId: 'team-surenberg',
			members: new Set(),
			count: 4,
			pastRuns: [],
			rng: makeRng(1)
		})!;
		check(
			'te weinig kandidaten: 3 vragen in plaats van 4, allemaal verschillend',
			items.length === 3 && new Set(subjectsOf(items)).size === 3
		);
	}

	// judge + beloning
	{
		const items = wieIsDit.generate({
			people: W.people,
			facts: W.facts,
			teamId: bigTeams[0].id,
			members: members.get(bigTeams[0].id)!,
			count: 4,
			pastRuns: [],
			rng: makeRng(3)
		})!;
		const right = subjectsOf(items);
		const j1 = wieIsDit.judge(items, right);
		const j2 = wieIsDit.judge(items, [right[0], right[0], right[2], null]);
		check('judge: alles goed = 4/4', j1.correct === 4 && j1.per_item.every(Boolean));
		check(
			'judge: reveal = de juiste namen per item',
			j1.reveal.join() === right.map((id) => W.people.find((p) => p.id === id)!.name).join()
		);
		check(
			'judge: dezelfde naam twee keer telt alleen bij het eerste item',
			j2.correct === 2 && j2.per_item.join() === 'true,false,true,false'
		);
		check('beloning: 4/4 = 4 + 1 bonus = 5', reward(4, 4) === 5);
		check('beloning: 2/4 = 2', reward(2, 4) === 2);
		check('beloning: 0/4 = minimum 1', reward(0, 4) === 1);
		check('beloning: 1/4 = 1', reward(1, 4) === 1);
		check(
			'config: 90 s, 1 per goed, +1 alles goed, minimum 1',
			CFG.challenge.seconden === 90 &&
				CFG.challenge.perGoed === 1 &&
				CFG.challenge.bonusAllesGoed === 1 &&
				CFG.challenge.minimum === 1
		);
		const pub = wieIsDit.publicPart(items, W.people);
		const pubJson = JSON.stringify(pub.items);
		check(
			'publicPart: items bevatten alleen kind en value',
			pub.items.every((i) => Object.keys(i).sort().join() === 'kind,value') &&
				!/subject|fact_id|key/.test(pubJson)
		);
	}

	// ── B · database ─────────────────────────────────────────────────────────
	section('B · Postgres, migraties 0083–0085 (twee keer)');
	const pg = createPg();
	const boot = pg.boot();
	check('wegwerp-Postgres gestart', boot.ok, boot.ok ? `poort ${pg.port}` : boot.err);
	if (!boot.ok) return;
	for (const round of [1, 2]) {
		for (const m of MIGRATIONS) {
			const r = pg.applyFile(m);
			check(
				`${m.split('/').pop()} draait (${round === 1 ? 'eerste' : 'tweede'} keer)`,
				r.ok,
				r.err.split('\n').slice(0, 3).join(' | ')
			);
			if (!r.ok) return;
		}
	}
	const db = rpcClient(pg);
	const dbAsync = rpcClientAsync(pg);

	const created = await createGame(db, {
		name: 'Challengespel',
		captains: { 'kahler-asten': 'Johan', bremberg: 'Coby', surenberg: 'Sjoerd', poppenberg: 'Tim' },
		createdBy: null
	});
	if (!created.ok || !created.gameId) {
		check('spel aangemaakt', false, JSON.stringify(created));
		return;
	}
	const gameId = created.gameId;
	const seeded = await seedDevPeople(db, gameId);
	check('seed ingeladen: 15 personen', seeded.ok && seeded.count === 15, JSON.stringify(seeded));
	const ctx0 = await loadContext(db, gameId);
	check(
		'database: 15 personen, 45 feiten, Steyn zonder team',
		ctx0.people.length === 15 &&
			ctx0.facts.length === 45 &&
			ctx0.people.find((p) => p.name === 'Steyn')?.team_id === null
	);
	const reseed = await seedDevPeople(db, gameId);
	check(
		'opnieuw inladen vervangt (geen dubbelen)',
		reseed.ok && (await loadContext(db, gameId)).people.length === 15
	);

	for (const t of ['familie_people', 'familie_person_facts', 'familie_challenge_runs']) {
		const q = pg.sql(`SELECT count(*) FROM ${t};`, 'anon');
		check(
			`anon leest ${t} niet`,
			!q.ok && /permission denied/.test(q.err),
			q.ok ? `gaf ${q.out}` : ''
		);
	}
	for (const [fn, args] of [
		['familie_challenge_context', { p_game_id: gameId }],
		['familie_challenge_current', { p_game_id: gameId }],
		['familie_set_people', { p_game_id: gameId, p_people: [] }]
	] as const) {
		const q = pg.sql(rpcSql(fn, args), 'anon');
		check(`anon kan ${fn} niet aanroepen`, !q.ok && /permission denied/.test(q.err));
	}
	const pub = pg.sql(
		`SELECT string_agg(tablename, ',') FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename LIKE 'familie%';`
	);
	check(
		'nog steeds alleen het signaal in supabase_realtime',
		pub.out === 'familie_tv_signal',
		pub.out
	);

	const st = await startGame(db, gameId);
	check('spel gestart', st.ok);

	// ── hulpjes ──────────────────────────────────────────────────────────────
	async function state(): Promise<ConsoleState> {
		return (await loadConsoleState(db, gameId))!;
	}
	async function ref(): Promise<TurnRef> {
		const s = await state();
		return { gameId, teamId: s.game.current_team_id!, expectedTurn: s.game.turn_number };
	}
	function coinsOf(s: ConsoleState, teamId: string) {
		return s.teams.find((t) => t.id === teamId)!.coins;
	}
	function rawRun(runId: string): ChallengeRun {
		const r = pg.sql(
			`SELECT to_jsonb(r)::text FROM familie_challenge_runs r WHERE id = '${runId}';`
		);
		return JSON.parse(r.out);
	}
	const ctx = await loadContext(db, gameId);
	const byId = new Map(ctx.people.map((p) => [p.id, p]));
	const slugOf = new Map(ctx.teams.map((t) => [t.id, t.slug as TeamSlug]));
	const dbMembers = teamMembership(
		ctx.people,
		ctx.teams.map((t) => t.id)
	);
	const dbSteyn = ctx.people.find((p) => p.name === 'Steyn')!;

	function leaks(json: string, subjects: string[]): string[] {
		const found: string[] = [];
		for (const id of subjects) {
			if (json.includes(id)) found.push(`id ${byId.get(id)?.name}`);
			const n = byId.get(id)!.name;
			if (nameRe(n).test(json)) found.push(`naam ${n}`);
		}
		if (/"key"|subject_id|subject_name|fact_id/.test(json)) found.push('sleutelveld');
		return found;
	}
	const namesOf = (ids: string[]) => ids.map((id) => byId.get(id)!.name);
	/** TV-payload van dit moment (anon), geparsed. */
	const tvNow = () =>
		JSON.parse(pg.sql(rpcSql('familie_tv_challenge', { p_game_id: gameId }), 'anon').out || 'null');
	/** Vóór afronden: nergens een antwoord, en reveal/per_item/result nog leeg. */
	function checkSealed(label: string, runId: string, subjects: string[]) {
		const raw = rawRun(runId);
		check(
			`${label}: run loopt nog, result is leeg in de database`,
			raw.state === 'running' && raw.result === null
		);
		const tv = tvNow();
		const l = leaks(JSON.stringify(tv), subjects);
		check(
			`${label}: TV zonder antwoorden (geen ids, namen, sleutel; reveal/per_item leeg)`,
			l.length === 0 && tv.reveal === null && tv.per_item === null && tv.correct === null,
			l.join(', ')
		);
	}

	// ── C · bijverdienen = challenge ─────────────────────────────────────────
	section('C · bijverdienen start een challenge');
	let r = await ref();
	const notClaimed = await startChallenge(db, r);
	check(
		'vóór "Wij zijn het team": geweigerd',
		!notClaimed.ok && notClaimed.reason === 'not_claimed'
	);
	await claimTurn(db, r);
	const coinsBefore = coinsOf(await state(), r.teamId);
	const started = await startChallenge(db, r, { rng: makeRng(11) });
	check('challenge gestart', started.ok && !!started.runId, JSON.stringify(started));
	if (!started.ok || !started.runId) return;
	const runId = started.runId;
	let s = await state();
	check('turn_earned staat aan', s.game.turn_earned);
	const again = await startChallenge(db, r);
	check(
		'tweede challenge in dezelfde beurt geweigerd',
		!again.ok && again.reason === 'already_earned'
	);
	const direct2 = await earnCoins(db, r);
	check(
		'directe bijschrijving (oud) ook geweigerd',
		!direct2.ok && direct2.reason === 'already_earned'
	);
	const run1 = rawRun(runId);
	const subj1 = subjectsOf(run1.items);
	const n1 = teamSize(ctx.people, r.teamId);
	check(
		`run: ${n1} items (= teamgrootte), deadline 90 s na start`,
		run1.items.length === n1 &&
			Math.round((Date.parse(run1.deadline_at) - Date.parse(run1.started_at)) / 1000) === 90
	);
	check(
		'run: onderwerpen niet uit het eigen team',
		subj1.every((x) => !dbMembers.get(r.teamId)!.has(x))
	);

	const view = await consoleChallenge(db, gameId);
	check('console krijgt de speelweergave', view?.phase === 'play');
	if (view?.phase === 'play') {
		const { options, ...rest } = view;
		const restJson = JSON.stringify(rest);
		const l = leaks(restJson, subj1);
		check('console-payload (buiten de keuzelijst): geen antwoorden', l.length === 0, l.join(', '));
		check(
			'console-payload: keuzelijst = alle 15 namen, alfabetisch, alleen id en naam',
			options.length === 15 &&
				options.map((o) => o.name).join() ===
					[...NAMES].sort((a, b) => a.localeCompare(b, 'nl')).join() &&
				options.every((o) => Object.keys(o).sort().join() === 'id,name')
		);
		check(
			'console-payload: items alleen kind + value',
			view.items.every((i) => Object.keys(i).sort().join() === 'kind,value')
		);
	}

	const tv1 = pg.sql(rpcSql('familie_tv_challenge', { p_game_id: gameId }), 'anon');
	check('anon kan familie_tv_challenge aanroepen', tv1.ok, tv1.err);
	if (tv1.ok) {
		const j = JSON.parse(tv1.out);
		check(
			'TV: precies de afgesproken velden',
			Object.keys(j).sort().join() ===
				'answered,coins,correct,deadline_at,game_id,items,kind,per_item,reveal,server_now,started_at,state,team_name,team_slug,total,turn_number',
			Object.keys(j).sort().join()
		);
		check(
			'TV: items alleen kind + value',
			j.items.every((i: object) => Object.keys(i).sort().join() === 'kind,value')
		);
		const l = leaks(tv1.out, subj1);
		check('TV-payload: geen antwoorden (ids, namen, sleutel)', l.length === 0, l.join(', '));
		check(
			'TV: wie, type, voortgang',
			j.team_slug === slugOf.get(r.teamId) &&
				j.kind === run1.kind &&
				j.answered === 0 &&
				j.total === n1
		);
	}
	checkSealed('net gestart', runId, subj1);

	const endBlocked = await endTurn(db, r);
	check(
		'beurt afronden terwijl de challenge loopt: geweigerd',
		!endBlocked.ok && endBlocked.reason === 'challenge_running'
	);

	// Concept: twee goed, een fout, een leeg.
	const wrong = ctx.people.find((p) => !subj1.includes(p.id))!.id;
	const draft = subj1.map((x, i) => (i < 2 ? x : i === 2 ? wrong : null));
	const sd = await saveDraft(db, gameId, runId, draft);
	check('concept opgeslagen', sd.ok, JSON.stringify(sd));
	const tv2 = tvNow();
	check('TV-voortgang volgt het concept (3 ingevuld)', tv2.answered === 3, String(tv2.answered));
	checkSealed('na het concept', runId, subj1);
	const view2 = await consoleChallenge(db, gameId);
	if (view2?.phase === 'play') {
		// Het concept zelf zijn de eigen keuzes van het team; die mogen terugkomen.
		const { options: _o, answers: own, ...rest2 } = view2;
		const l = leaks(JSON.stringify(rest2), subj1);
		check('console na het concept: nog steeds geen antwoorden', l.length === 0, l.join(', '));
		check(
			'console na het concept: alleen de eigen keuzes komen terug',
			JSON.stringify(own) === JSON.stringify(draft)
		);
	} else check('console na het concept: nog in de speelweergave', false);

	// ── D · versturen ────────────────────────────────────────────────────────
	section('D · versturen, dubbel versturen, resultaat');
	const sub1 = await submitChallenge(db, gameId, runId, subj1); // alles goed
	check(
		'versturen: ok, niet "already"',
		sub1.ok && !sub1.already,
		JSON.stringify(sub1.ok ? '' : sub1)
	);
	s = await state();
	const full1 = n1 + 1;
	check(
		`beloning bij alles goed: ${n1} + 1 bonus = +${full1}`,
		coinsOf(s, r.teamId) === coinsBefore + full1,
		`${coinsBefore} → ${coinsOf(s, r.teamId)}`
	);
	const sub2 = await submitChallenge(
		db,
		gameId,
		runId,
		subj1.map(() => null)
	);
	check(
		'tweede keer versturen: "already", oordeel ongewijzigd',
		sub2.ok && sub2.already === true && sub2.run?.coins === full1
	);
	check(
		'tweede keer versturen: geen extra munten',
		coinsOf(await state(), r.teamId) === coinsBefore + full1
	);
	const earnLogs = pg.sql(
		`SELECT count(*) FROM familie_log WHERE game_id = '${gameId}' AND type = 'earn';`
	);
	check('één earn-regel in het log', earnLogs.out === '1', earnLogs.out);

	const res = await consoleChallenge(db, gameId);
	check(
		'console toont het resultaat',
		res?.phase === 'result' && res.coins === full1 && res.correct === n1
	);
	check(
		'console-resultaat: per item "Dit was …" = het juiste antwoord',
		res?.phase === 'result' && res.items.map((i) => i.answer).join() === namesOf(subj1).join()
	);
	check(
		'console-resultaat: geen sleutelvelden of ids',
		!!res &&
			leaks(JSON.stringify(res), []).length === 0 &&
			subj1.every((id) => !JSON.stringify(res).includes(id))
	);
	const tv3 = tvNow();
	check(
		'TV na afloop: aantal goed en munten',
		tv3.state === 'judged' && tv3.correct === n1 && tv3.coins === full1
	);
	check(
		'TV na afloop: per item het juiste antwoord en goed/fout',
		JSON.stringify(tv3.reveal) === JSON.stringify(namesOf(subj1)) &&
			tv3.per_item.every((x: boolean) => x === true)
	);
	check(
		'TV na afloop: nog steeds geen ids of sleutelvelden',
		leaks(JSON.stringify(tv3), []).length === 0 &&
			subj1.every((id) => !JSON.stringify(tv3).includes(id))
	);
	const raw1 = rawRun(runId);
	check(
		'reveal komt uit de afgeronde run (result.reveal)',
		raw1.state === 'judged' &&
			JSON.stringify(raw1.result?.reveal) === JSON.stringify(namesOf(subj1))
	);
	await ackChallenge(db, gameId, runId);
	await ackChallenge(db, gameId, runId);
	check('na wegtikken: console terug naar de beurt', (await consoleChallenge(db, gameId)) === null);
	const tv4 = pg.sql(rpcSql('familie_tv_challenge', { p_game_id: gameId }), 'anon');
	check('na wegtikken: TV toont geen challenge meer', tv4.ok && tv4.out === '');
	const ended = await endTurn(db, r);
	check('daarna kan de beurt worden afgerond', ended.ok);

	// Tegelijk versturen + een fout antwoord: het resultaat noemt dan per item
	// wie het wél was, en wat het team koos.
	r = await ref();
	await claimTurn(db, r);
	const c2Before = coinsOf(await state(), r.teamId);
	const st2 = await startChallenge(db, r, { rng: makeRng(12) });
	const run2 = rawRun(st2.ok ? st2.runId! : '');
	const subj2 = subjectsOf(run2.items);
	// Item 0 fout beantwoorden met het onderwerp van item 1 (verwisseld).
	const swapped = subj2.map((x, i) =>
		i === 0 ? subj2[1] : i === 1 ? subj2[0] : i === 2 ? x : null
	);
	checkSealed('tweede challenge', run2.id, subj2);
	const [p1, p2, p3] = await Promise.all([
		submitChallenge(dbAsync, gameId, run2.id, swapped),
		submitChallenge(dbAsync, gameId, run2.id, swapped),
		submitChallenge(dbAsync, gameId, run2.id, subj2)
	]);
	const fresh = [p1, p2, p3].filter((x) => x.ok && !x.already).length;
	check(
		'drie keer tegelijk versturen: precies één wint',
		fresh === 1 && [p1, p2, p3].every((x) => x.ok),
		`${fresh} gewonnen`
	);
	const after2 = coinsOf(await state(), r.teamId);
	const judged2 = rawRun(run2.id);
	check(
		'munten één keer bijgeschreven, gelijk aan het oordeel',
		after2 - c2Before === judged2.coins &&
			judged2.coins === reward(judged2.result!.correct, subj2.length),
		`+${after2 - c2Before}, oordeel ${judged2.coins}`
	);
	const res2 = await consoleChallenge(db, gameId);
	if (res2?.phase === 'result') {
		const wrongIdx = res2.items.map((it, i) => (it.correct ? -1 : i)).filter((i) => i >= 0);
		check(
			'resultaat: ook bij foute items staat wie het was',
			res2.items.map((i) => i.answer).join() === namesOf(subj2).join() && wrongIdx.length > 0,
			`${wrongIdx.length} fout`
		);
		check(
			'resultaat: bij een fout item staat ook wat het team koos',
			wrongIdx.every((i) => res2.items[i].picked !== res2.items[i].answer)
		);
		check(
			'resultaat: geen sleutelvelden',
			!/"key"|subject_id|subject_name|fact_id/.test(JSON.stringify(res2))
		);
	} else check('resultaat na gelijktijdig versturen', false);
	await ackChallenge(db, gameId, run2.id);
	await endTurn(db, r);

	// ── E · deadline ─────────────────────────────────────────────────────────
	section('E · deadline');
	r = await ref();
	await claimTurn(db, r);
	const c3Before = coinsOf(await state(), r.teamId);
	const st3 = await startChallenge(db, r, { rng: makeRng(13) });
	const run3 = rawRun(st3.ok ? st3.runId! : '');
	const subj3 = subjectsOf(run3.items);
	const nulls3 = subj3.map(() => null);
	const falses3 = subj3.map(() => false);
	await saveDraft(
		db,
		gameId,
		run3.id,
		subj3.map((x, i) => (i === 0 ? x : null))
	); // 1 goed
	const early = await db.rpc('familie_challenge_finish', {
		p_game_id: gameId,
		p_run_id: run3.id,
		p_answers: nulls3,
		p_result: {
			correct: 0,
			total: subj3.length,
			per_item: falses3,
			reveal: namesOf(subj3)
		},
		p_coins: 1,
		p_via: 'deadline',
		p_grace_seconds: CFG.challenge.margeSeconden
	});
	check(
		"'deadline' vóór de tijd om is: geweigerd (too_early)",
		(early.data as { reason?: string })?.reason === 'too_early'
	);
	check('settleExpired vóór de tijd: niets', (await settleExpired(db, gameId)) === null);
	// Klok vooruit: deadline 10 s geleden (marge is 5 s).
	pg.sql(
		`UPDATE familie_challenge_runs SET deadline_at = now() - interval '10 seconds' WHERE id = '${run3.id}';`
	);
	// Tijd om, maar nog niet afgerond: nog steeds niets te zien.
	checkSealed('deadline verstreken, nog niet afgerond', run3.id, subj3);
	const lateDraft = await saveDraft(db, gameId, run3.id, subj3);
	check(
		'concept opslaan na de deadline: geweigerd',
		!lateDraft.ok && lateDraft.reason === 'expired'
	);
	const late = await submitChallenge(db, gameId, run3.id, subj3); // alles goed, maar te laat
	const j3 = rawRun(run3.id);
	check(
		'te late inzending telt niet: het concept (1 goed) wordt beoordeeld',
		late.ok && j3.judged_via === 'deadline' && j3.result?.correct === 1 && j3.coins === 1,
		`via ${j3.judged_via}, ${j3.result?.correct} goed, ${j3.coins} munt`
	);
	check('munten: +1', coinsOf(await state(), r.teamId) === c3Before + 1);
	await ackChallenge(db, gameId, run3.id);
	await endTurn(db, r);

	// Niemand verstuurt, geen concept: de server rondt af bij het volgende verzoek.
	r = await ref();
	await claimTurn(db, r);
	const c4Before = coinsOf(await state(), r.teamId);
	const st4 = await startChallenge(db, r, { rng: makeRng(14) });
	const run4id = st4.ok ? st4.runId! : '';
	pg.sql(
		`UPDATE familie_challenge_runs SET deadline_at = now() - interval '6 seconds' WHERE id = '${run4id}';`
	);
	const v4 = await consoleChallenge(db, gameId);
	const j4 = rawRun(run4id);
	check(
		'verlopen zonder inzending: console-verzoek rondt automatisch af',
		j4.state === 'judged' &&
			j4.judged_via === 'deadline' &&
			v4?.phase === 'result' &&
			v4.via === 'deadline'
	);
	check(
		'alles fout / leeg: toch het minimum van 1 munt',
		j4.coins === 1 && coinsOf(await state(), r.teamId) === c4Before + 1
	);
	const resub = await submitChallenge(db, gameId, run4id, subjectsOf(j4.items));
	check(
		'versturen na automatisch afronden: "already", niets veranderd',
		resub.ok && resub.already === true && coinsOf(await state(), r.teamId) === c4Before + 1
	);
	await ackChallenge(db, gameId, run4id);
	await endTurn(db, r);

	// Echte klok: 1 s speeltijd, 1 s marge.
	r = await ref();
	await claimTurn(db, r);
	const fast = { challenge: { ...CFG.challenge, seconden: 1, margeSeconden: 1 } };
	const st5 = await startChallenge(db, r, { rng: makeRng(15), config: fast });
	const run5id = st5.ok ? st5.runId! : '';
	check(
		'korte klok: direct na start nog niets af te ronden',
		(await settleExpired(db, gameId, fast)) === null
	);
	await sleep(2300);
	const settled = await settleExpired(db, gameId, fast);
	check(
		'korte klok: na deadline + marge automatisch afgerond',
		!!settled && settled.ok && rawRun(run5id).judged_via === 'deadline'
	);
	await ackChallenge(db, gameId, run5id);
	await endTurn(db, r);

	// ── F · onderwerpregel door de database heen ─────────────────────────────
	section('F · 48 beurten door de database: onderwerpregel en munten');
	const oracle = new Map((await state()).teams.map((t) => [t.id, t.coins]));
	let violations = 0;
	let steynSmall = 0;
	let steynBig = 0;
	let repeatsWhileFresh = 0;
	let wrongCount = 0;
	let badReveal = 0;
	const rngF = makeRng(2026);
	// Orakel voor de spreiding: begint bij wat C–E al gebruikt hebben.
	const usage = new Map<string, number>();
	for (const pr of (await loadContext(db, gameId)).runs)
		for (const x of subjectsOf(pr.items)) usage.set(x, (usage.get(x) ?? 0) + 1);
	for (let i = 0; i < 48; i++) {
		r = await ref();
		await claimTurn(db, r);
		const stx = await startChallenge(db, r, { rng: rngF });
		if (!stx.ok) {
			check(`beurt ${r.expectedTurn}: challenge gestart`, false, JSON.stringify(stx));
			break;
		}
		const run = rawRun(stx.runId!);
		const subs = subjectsOf(run.items);
		const mem = dbMembers.get(r.teamId)!;
		if (subs.length !== teamSize(ctx.people, r.teamId)) wrongCount++;
		if (subs.some((x) => mem.has(x))) violations++;
		if (subs.includes(dbSteyn.id)) {
			const directSize = ctx.people.filter((p) => p.team_id === r.teamId).length;
			if (directSize === 3) steynSmall++;
			else steynBig++;
		}
		// Spreiding: zolang een geschikt persoon nog nooit onderwerp was, wordt
		// niemand die al eens geweest is gekozen.
		const eligible = eligibleSubjects(
			ctx.people,
			ctx.facts,
			mem,
			run.kind === 'wie-is-dit' ? 'photo' : 'quote'
		);
		const minUse = Math.min(...eligible.map((p) => usage.get(p.id) ?? 0));
		const maxPicked = Math.max(...subs.map((x) => usage.get(x) ?? 0));
		const freshLeft = eligible.filter((p) => (usage.get(p.id) ?? 0) === minUse).length;
		if (freshLeft >= subs.length && maxPicked > minUse) repeatsWhileFresh++;
		subs.forEach((x) => usage.set(x, (usage.get(x) ?? 0) + 1));

		// Willekeurig antwoorden.
		const answers = subs.map((x) => (rngF() < 0.6 ? x : null));
		const out = await submitChallenge(db, gameId, run.id, answers);
		const got = rawRun(run.id);
		if (JSON.stringify(got.result?.reveal) !== JSON.stringify(namesOf(subs))) badReveal++;
		if (out.ok)
			oracle.set(r.teamId, oracle.get(r.teamId)! + reward(got.result!.correct, got.items.length));
		await ackChallenge(db, gameId, run.id);
		await endTurn(db, r);
	}
	check(
		'onderwerp nooit uit het team aan de beurt (48 challenges)',
		violations === 0,
		`${violations} fout`
	);
	check('aantal vragen = teamgrootte (48 challenges)', wrongCount === 0, `${wrongCount} fout`);
	check(
		'reveal na afronden = de juiste namen (48 challenges)',
		badReveal === 0,
		`${badReveal} fout`
	);
	check('Steyn nooit bij een team van 3', steynSmall === 0, `${steynSmall}×`);
	check('Steyn wel bij de teams van 4', steynBig > 0, `${steynBig}×`);
	check(
		'spreiding: nooit herhalen zolang er nog verse kandidaten zijn',
		repeatsWhileFresh === 0,
		`${repeatsWhileFresh}×`
	);
	const finalState = await state();
	const mismatch = finalState.teams.filter((t) => oracle.get(t.id) !== t.coins);
	check(
		'munten volgen het orakel',
		mismatch.length === 0,
		mismatch.map((t) => `${t.slug} ${t.coins}≠${oracle.get(t.id)}`).join(' ')
	);
	const people2 = await seedDevPeople(db, gameId);
	check(
		'familie ligt vast na de eerste challenge',
		!people2.ok && people2.reason === 'people_locked'
	);
	const cur = await currentRun(db, gameId);
	check('na afronden van de beurt: geen run voor de nieuwe beurt', cur === null);
}

main()
	.catch((e) => {
		console.error(e);
		check('script liep zonder uitzondering', false, String(e?.message ?? e));
	})
	.finally(() => {
		const failed = checks.filter((c) => !c.pass);
		console.log(`\n${checks.length - failed.length}/${checks.length} controles geslaagd`);
		if (failed.length) {
			console.log('MISLUKT:');
			for (const f of failed) console.log(`  ✗ ${f.name}${f.detail ? '  ' + f.detail : ''}`);
		}
		process.exit(failed.length ? 1 : 0);
	});
