// GEDRAGSCONTROLE voor het rad van de game builder.
//
//   npm run bots:verify-builder-rad
//
// Draait migraties 0083 + 0084 (twee keer: herhaalbaarheid) op een WEGWERP-
// Postgres (tests/bots/builder-pg.ts) en daarna de ECHTE code
// (src/lib/builder/rad/spin.ts, src/lib/server/builder/spins.ts) als
// service_role. Er wordt NIETS in Supabase gedraaid.
//
//   A  migratie en rechten: anon leest draaien (realtime), schrijft niets en
//      kan geen draai vastleggen of toepassen
//   B  kansen: 10.000 keuzes per rad; elk vak binnen 4 sigma van 1/n, en per
//      uitslag binnen 1,5 procentpunt van de kansentabel; gewichten tellen
//   C  hoeken: 10.000 geplande draaien eindigen op het gekozen vak, nooit op
//      een rand, altijd ≥ 4 slagen, duur 3,5–7 s; iPad en TV (zelfde bericht,
//      zelfde afspeelfunctie) eindigen op exact dezelfde hoek
//   D  database: draai vastleggen, starthoek = rusthoek van de vorige, "busy"
//      zolang er een draai loopt, "stale" bij een verkeerde starthoek
//   E  toepassen: effect precies één keer, ook bij herhalen of gelijktijdig

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
	RAD_GEWOON,
	RAD_GOUD,
	RAD_GROEN,
	WINTERBERG_RADEREN
} from '../../src/lib/builder/rad/winterberg.ts';
import {
	angleAt,
	odds,
	pickIndex,
	planSpin,
	restAngle,
	segmentArcs,
	segmentIndexAt,
	validateRad,
	EDGE_MARGIN
} from '../../src/lib/builder/rad/spin.ts';
import type { RadConfig } from '../../src/lib/builder/rad/types.ts';
import {
	applySpin,
	latestSpin,
	secureRandom,
	spinWheel
} from '../../src/lib/server/builder/spins.ts';
import { createGame, setPhase } from '../../src/lib/server/builder/kern.ts';
import { createPg, rpcClient, rpcClientAsync } from './builder-pg.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIGRATIONS = ['0083_builder_kern.sql', '0084_builder_rad.sql'].map((f) =>
	join(ROOT, 'supabase', 'migrations', f)
);

type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];
function check(name: string, pass: boolean, detail = '') {
	checks.push({ name, pass, detail });
	console.log(`  ${pass ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`);
}
function section(t: string) {
	console.log(`\n── ${t}`);
}
const HOST = '11111111-1111-4111-8111-111111111111';
const mod = (a: number) => ((a % 360) + 360) % 360;

async function main() {
	// ── B en C hebben geen database nodig ─────────────────────────────────────
	section('B · kansen');
	for (const w of Object.values(WINTERBERG_RADEREN)) {
		check(`${w.name}: config geldig`, validateRad(w) === null, validateRad(w) ?? '');
		const N = 10_000;
		const n = w.segments.length;
		const hits = new Array(n).fill(0);
		for (let i = 0; i < N; i++) hits[pickIndex(w, secureRandom())]++;
		const p = 1 / n;
		const sigma = Math.sqrt(N * p * (1 - p));
		const worst = Math.max(...hits.map((h) => Math.abs(h - N * p) / sigma));
		check(
			`${w.name}: elk vak ≈ 1/${n} (10.000 draaien)`,
			worst < 4,
			`grootste afwijking ${worst.toFixed(2)}σ`
		);
		const byTitle = new Map<string, number>();
		hits.forEach((h, i) =>
			byTitle.set(w.segments[i].title, (byTitle.get(w.segments[i].title) ?? 0) + h)
		);
		const off = Math.max(
			...odds(w).map((o) => Math.abs((byTitle.get(o.title) ?? 0) / N - o.chance))
		);
		check(
			`${w.name}: uitslagen volgen de kansentabel`,
			off < 0.015,
			`max ${(off * 100).toFixed(2)} procentpunt`
		);
	}
	const gewogen: RadConfig = {
		...RAD_GEWOON,
		id: 'gewogen',
		name: 'Gewogen testrad',
		segments: RAD_GEWOON.segments.slice(0, 3).map((s, i) => ({ ...s, weight: [1, 2, 7][i] }))
	};
	{
		const N = 20_000;
		const hits = [0, 0, 0];
		for (let i = 0; i < N; i++) hits[pickIndex(gewogen, Math.random())]++;
		const arcs = segmentArcs(gewogen).map((a) => a.to - a.from);
		check(
			'gewichten 1:2:7 → kans én vakgrootte 10/20/70%',
			Math.abs(hits[2] / N - 0.7) < 0.015 &&
				Math.abs(hits[0] / N - 0.1) < 0.01 &&
				Math.abs(arcs[2] - 252) < 1e-9,
			`${hits.map((h) => ((h / N) * 100).toFixed(1)).join('/')}%, vak 3 = ${arcs[2]}°`
		);
		check(
			'pickIndex(0) = eerste vak, pickIndex(0,9999999) = laatste',
			pickIndex(gewogen, 0) === 0 && pickIndex(gewogen, 0.9999999) === 2
		);
	}

	section('C · hoeken');
	for (const w of [RAD_GEWOON, RAD_GROEN, RAD_GOUD, gewogen]) {
		let wrong = 0,
			edge = 0,
			turns = 0,
			dur = 0,
			tvDiff = 0;
		let start = 0;
		const arcs = segmentArcs(w);
		for (let i = 0; i < 10_000; i++) {
			const idx = pickIndex(w, Math.random());
			const power = Math.random() * 1.4 - 0.2; // ook buiten 0..1
			const plan = planSpin(w, idx, start, power, Math.random());
			if (segmentIndexAt(w, plan.endAngle) !== idx) wrong++;
			const under = mod(-plan.endAngle);
			const a = arcs[idx];
			const margin = (a.to - a.from) * EDGE_MARGIN - 1e-9;
			if (under - a.from < margin || a.to - under < margin) edge++;
			if (plan.endAngle - start < 4 * 360) turns++;
			if (plan.durationMs < 3500 || plan.durationMs > 7000) dur++;
			// iPad en TV: zelfde bericht, zelfde functie → zelfde hoek aan het eind
			const spin = { startAngle: start, ...plan };
			tvDiff = Math.max(tvDiff, Math.abs(angleAt(spin, plan.durationMs) - plan.endAngle));
			start = restAngle(spin);
		}
		check(`${w.name}: eindigt altijd op het gekozen vak`, wrong === 0, `${wrong} fout`);
		check(`${w.name}: nooit op een vakrand`, edge === 0, `${edge} te dicht bij de rand`);
		check(
			`${w.name}: altijd ≥ 4 slagen, duur 3,5–7 s`,
			turns === 0 && dur === 0,
			`${turns}/${dur}`
		);
		check(`${w.name}: iPad en TV eindigen op dezelfde hoek`, tvDiff < 1e-9, `verschil ${tvDiff}`);
	}

	// ── A, D, E met database ─────────────────────────────────────────────────
	const pg = createPg();
	const boot = pg.boot();
	if (!boot.ok) {
		console.error('Postgres starten lukte niet:', boot.err);
		process.exit(2);
	}
	const db = rpcClient(pg);

	section('A · migratie en rechten');
	for (const round of [1, 2]) {
		const bad = MIGRATIONS.map((m) => pg.applyFile(m)).find((r) => !r.ok);
		check(`migraties 0083–0086 (ronde ${round})`, !bad, bad?.err.slice(0, 300) ?? '');
		if (bad) process.exit(1);
	}
	const pub = pg.sql(
		`SELECT count(*) FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'builder_spins';`
	).out;
	check('builder_spins zit in de realtime-publicatie', pub === '1', pub);

	const created = await createGame(db, {
		host: HOST,
		type: 'winterberg',
		name: 'Winterberg',
		teams: [
			{ slug: 'kahler-asten', name: 'Kahler Asten' },
			{ slug: 'bremberg', name: 'Bremberg' },
			{ slug: 'surenberg', name: 'Sürenberg' },
			{ slug: 'poppenberg', name: 'Poppenberg' }
		]
	});
	const gameId = created.ok ? created.game_id : '';
	check('spel aangemaakt', created.ok);
	const early = await spinWheel(db, { gameId, wheel: RAD_GEWOON, power: 0.5 });
	check(
		'draaien kan pas als het spel loopt (klaar → geweigerd)',
		!early.ok && early.reason === 'not_found'
	);
	const ph =
		(await setPhase(db, HOST, gameId, 'open')).ok && (await setPhase(db, HOST, gameId, 'bezig')).ok;
	check('spel open en gestart', ph);
	const teamId = pg.sql(
		`SELECT id FROM builder_teams WHERE game_id = '${gameId}' AND slug = 'bremberg';`
	).out;

	for (const role of ['anon', 'authenticated']) {
		const read = pg.sql('SELECT count(*) FROM builder_spins;', role);
		check(`${role}: draaien leesbaar (voor realtime)`, read.ok, read.err);
		const ins = pg.sql(
			`INSERT INTO builder_spins (game_id, wheel_id, segment_id, start_angle, end_angle, duration_ms) VALUES ('${gameId}', 'gewoon', 'n1-0', 0, 10, 1);`,
			role
		);
		check(`${role}: kan geen draai invoegen`, !ins.ok && /permission denied/.test(ins.err));
		for (const fn of [
			`SELECT public.builder_spin_record('{}'::jsonb);`,
			`SELECT public.builder_spin_apply(gen_random_uuid());`,
			`SELECT public.builder_spin_rest(gen_random_uuid(), 'gewoon');`
		]) {
			const r = pg.sql(fn, role);
			check(
				`${role}: ${fn.match(/builder_[a-z_]+/)![0]} niet aan te roepen`,
				!r.ok && /permission denied/.test(r.err)
			);
		}
		const latest = pg.sql(`SELECT public.builder_spin_latest('${gameId}');`, role);
		check(`${role}: builder_spin_latest wel (TV)`, latest.ok, latest.err);
	}

	section('D · draaien vastleggen');
	const s1 = await spinWheel(db, {
		gameId,
		wheel: RAD_GROEN,
		teamId,
		teamLabel: 'Bremberg',
		power: 0.7
	});
	check('eerste draai vastgelegd', s1.ok, s1.ok ? '' : s1.reason);
	if (!s1.ok) process.exit(1);
	check('eerste draai begint op 0°', s1.spin.startAngle === 0);
	check(
		'vak klopt met de eindhoek',
		RAD_GROEN.segments[segmentIndexAt(RAD_GROEN, s1.spin.endAngle)].id === s1.spin.segmentId
	);
	check('team en label gaan mee', s1.spin.teamId === teamId && s1.spin.teamLabel === 'Bremberg');
	const busy = await spinWheel(db, { gameId, wheel: RAD_GOUD, power: 0.5 });
	check(
		'tweede draai tijdens de eerste: busy (ook op een ander rad)',
		!busy.ok && busy.reason === 'busy'
	);
	const tv = await latestSpin(rpcClient(pg, 'anon'), gameId);
	check(
		'TV (anon) krijgt dezelfde draai',
		tv?.id === s1.spin.id && tv.endAngle === s1.spin.endAngle
	);

	pg.sql(`UPDATE builder_spins SET started_at = now() - interval '20 seconds';`);
	const s2 = await spinWheel(db, { gameId, wheel: RAD_GROEN, power: 0.2 });
	check('na afloop: nieuwe draai mag', s2.ok);
	if (s2.ok) {
		check(
			'starthoek = rusthoek van de vorige draai',
			Math.abs(s2.spin.startAngle - mod(s1.spin.endAngle)) < 1e-9,
			`${s2.spin.startAngle} vs ${mod(s1.spin.endAngle)}`
		);
	}
	pg.sql(`UPDATE builder_spins SET started_at = now() - interval '20 seconds';`);
	const s3 = await spinWheel(db, { gameId, wheel: RAD_GOUD, power: 0.5 });
	check('ander rad begint op zijn eigen rusthoek (0°)', s3.ok && s3.spin.startAngle === 0);
	pg.sql(`UPDATE builder_spins SET started_at = now() - interval '20 seconds';`);
	const stale = await db.rpc('builder_spin_record', {
		p: {
			game_id: gameId,
			wheel_id: 'groen',
			segment_id: 'g2-0',
			start_angle: 12.5,
			end_angle: 2000,
			duration_ms: 4000
		}
	});
	check('verkeerde starthoek: stale', (stale.data as { reason?: string })?.reason === 'stale');
	const bad = await db.rpc('builder_spin_record', {
		p: {
			game_id: gameId,
			wheel_id: 'groen',
			segment_id: 'G!',
			// de rusthoek zoals de database hem kent (stale geeft hem terug)
			start_angle: (stale.data as { rest?: number })?.rest ?? 0,
			end_angle: 2000,
			duration_ms: 4000
		}
	});
	check(
		'rommel in vak-id: bad_input',
		(bad.data as { reason?: string })?.reason === 'bad_input',
		JSON.stringify(bad.data ?? bad.error)
	);
	const unknownGame = await spinWheel(db, {
		gameId: '00000000-0000-4000-8000-000000000000',
		wheel: RAD_GEWOON
	});
	check('onbekend spel: not_found', !unknownGame.ok && unknownGame.reason === 'not_found');

	section('E · toepassen');
	let calls = 0;
	const handlers = { '*': async () => void calls++ };
	const a1 = await applySpin(db, s1.spin.id, WINTERBERG_RADEREN, handlers);
	const a2 = await applySpin(db, s1.spin.id, WINTERBERG_RADEREN, handlers);
	check('eerste keer: toegepast, handler één keer', a1.ok && a1.first && calls === 1);
	check('tweede keer: niet nog eens', a2.ok && !a2.first && calls === 1);
	if (s2.ok) {
		const dbA = rpcClientAsync(pg);
		const rs = await Promise.all(
			Array.from({ length: 6 }, () => applySpin(dbA, s2.spin.id, WINTERBERG_RADEREN, handlers))
		);
		check(
			'zes tegelijk: precies één keer',
			rs.filter((r) => r.ok && r.first).length === 1 && calls === 2,
			`handler ${calls - 1}×`
		);
	}
	const none = await applySpin(
		db,
		'00000000-0000-4000-8000-000000000000',
		WINTERBERG_RADEREN,
		handlers
	);
	check('onbekende draai: not_found', !none.ok && none.reason === 'not_found');

	const failed = checks.filter((c) => !c.pass);
	console.log(`\n${checks.length - failed.length}/${checks.length} geslaagd`);
	process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
