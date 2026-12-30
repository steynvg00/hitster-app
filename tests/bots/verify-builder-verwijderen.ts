// GEDRAGSCONTROLE voor het verwijderen van een spel (migratie 0087).
//
//   npm run bots:verify-builder-verwijderen
//
// Draait 0083, 0084, 0085 en 0087 (die laatste twee keer: herhaalbaarheid) op
// een WEGWERP-Postgres (tests/bots/builder-pg.ts), met een nagebouwde
// M!XTER-tabel ernaast, en daarna de ECHTE servercode (deleteGame in
// src/lib/server/builder/kern.ts). Er wordt NIETS in Supabase gedraaid.
//
//   A  rechten: alleen service_role mag verwijderen
//   B  weigeren: tijdens het spel, ander host, onbekend spel
//   C  verwijderen: alles van het gekozen spel weg, het andere spel van
//      dezelfde host, de vrienden, de host-link en M!XTER blijven heel
//   D  bestanden: alleen wat dit spel alleen gebruikte gaat uit de opslag

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as K from '../../src/lib/server/builder/kern.ts';
import type { PhotoStore } from '../../src/lib/server/builder/photos.ts';
import type { MediaStore } from '../../src/lib/server/builder/media.ts';
import { createPg, rpcClient } from './builder-pg.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const mig = (f: string) => join(ROOT, 'supabase', 'migrations', f);
const HOST = '33333333-3333-4333-8333-333333333333';
const OTHER_HOST = '44444444-4444-4444-8444-444444444444';

type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];
function check(name: string, pass: boolean, detail = '') {
	checks.push({ name, pass, detail });
	console.log(`  ${pass ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`);
}
const section = (t: string) => console.log(`\n── ${t}`);

function store(): PhotoStore & MediaStore & { objects: Set<string> } {
	const objects = new Set<string>();
	return {
		objects,
		async put(name: string) {
			objects.add(name);
		},
		async get() {
			return null;
		},
		async remove(names: string[]) {
			for (const n of names) objects.delete(n);
		}
	};
}

const hex = (c: string) => c.repeat(32);
const PHOTO_ONLY_A = `${hex('a')}.jpg`;
const AUDIO_ONLY_A = `${hex('b')}.m4a`;
const PHOTO_SHARED = `${hex('c')}.jpg`;
const PHOTO_ONLY_B = `${hex('d')}.jpg`;

const GAME_TABLES = [
	'builder_teams',
	'builder_invites',
	'builder_players',
	'builder_attempts',
	'builder_state',
	'builder_log',
	'builder_results',
	'builder_result_teams',
	'builder_result_players',
	'builder_tv_signal',
	'builder_spins'
];

async function main() {
	const pg = createPg();
	const boot = pg.boot();
	if (!boot.ok) {
		check('Postgres starten', false, boot.err);
		return;
	}
	const db = rpcClient(pg);
	const q = (s: string) => pg.sql(s).out;

	section('A · migratie en rechten');
	for (const f of ['0083_builder_kern.sql', '0084_builder_rad.sql', '0085_builder_intake.sql']) {
		const r = pg.applyFile(mig(f));
		check(`${f} draait`, r.ok, r.err.slice(0, 300));
		if (!r.ok) return;
	}
	for (const round of [1, 2]) {
		const r = pg.applyFile(mig('0087_builder_spel_verwijderen.sql'));
		check(`0087 draait (ronde ${round})`, r.ok, r.err.slice(0, 300));
		if (!r.ok) return;
	}
	// Nagebouwd stukje M!XTER: mag door verwijderen nooit geraakt worden.
	q(`CREATE TABLE game_sets (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text);
	   CREATE TABLE teams (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), color text, score int);
	   INSERT INTO game_sets (name) VALUES ('M!XTER-avond');
	   INSERT INTO teams (color, score) VALUES ('blue', 42), ('red', 17);`);
	for (const role of ['anon', 'authenticated']) {
		const r = pg.sql(`SELECT builder_game_delete(gen_random_uuid(), gen_random_uuid());`, role);
		check(`${role} mag builder_game_delete niet aanroepen`, !r.ok, r.err.slice(0, 120));
	}

	// ── opzet: twee spellen van dezelfde host, één van een andere host ────────
	const anna = await K.addFriend(db, HOST, 'Anna');
	const bram = await K.addFriend(db, HOST, 'Bram');
	if (!anna.ok || !bram.ok) return check('vrienden aanmaken', false);
	const teams = [
		{ slug: 'rood', name: 'Rood' },
		{ slug: 'blauw', name: 'Blauw' }
	];
	const a = await K.createGame(db, {
		host: HOST,
		type: 'treasure-hunt',
		name: 'Speurtocht A',
		setup: { cover: `store:${PHOTO_SHARED}`, clue: `store:${PHOTO_ONLY_A}` },
		teams
	});
	const b = await K.createGame(db, {
		host: HOST,
		type: 'treasure-hunt',
		name: 'Speurtocht B',
		setup: { cover: `store:${PHOTO_SHARED}`, clue: `store:${PHOTO_ONLY_B}` },
		teams
	});
	const c = await K.createGame(db, { host: OTHER_HOST, type: 'rad', name: 'Ander', teams });
	if (!a.ok || !b.ok || !c.ok) return check('spellen aanmaken', false);
	const A = a.game_id;
	const B = b.game_id;
	const C = c.game_id;

	for (const g of [A, B]) {
		await K.invite(db, HOST, g, anna.friend.id);
		await K.invite(db, HOST, g, bram.friend.id);
	}
	await K.setHostLink(db, HOST, 'mijn-spel', A);
	const invA = q(
		`SELECT id FROM builder_invites WHERE game_id = '${A}' AND friend_id = '${anna.friend.id}';`
	);
	q(`INSERT INTO builder_intake_answers (form_id, invite_id, field_id, answer) VALUES
	   ('intake', '${invA}', 'foto', '{"media":"store:${PHOTO_ONLY_A}"}'),
	   ('intake', '${invA}', 'stem', '{"media":"audio:${AUDIO_ONLY_A}","seconds":4}');
	   INSERT INTO builder_intake_status (form_id, invite_id) VALUES ('intake', '${invA}');`);

	// Spel A gespeeld en afgesloten (uitslag), spel B loopt nog.
	for (const g of [A, B]) {
		await K.setPhase(db, HOST, g, 'open');
		await K.join(db, anna.friend.pass_token, g);
		await K.setPhase(db, HOST, g, 'bezig');
		const team = q(`SELECT id FROM builder_teams WHERE game_id = '${g}' AND slug = 'rood';`);
		const at = await K.startAttempt(db, g, team, 'vraag-1', 60);
		await K.recordMove(db, g, {
			requestId: K.newRequestId(),
			attemptId: at.ok ? at.attempt.id : null,
			moment: 'vraag-1',
			block: 'quiz',
			result: { goed: true },
			points: 5
		});
		q(`INSERT INTO builder_spins (game_id, wheel_id, segment_id, start_angle, end_angle, duration_ms)
		   VALUES ('${g}', 'rad', 'een', 0, 400, 0);`);
		await K.saveBlockState(db, g, 'quiz', 0, { vraag: 1 });
	}
	await K.setPhase(db, HOST, A, 'afgelopen');

	const s = store();
	for (const n of [PHOTO_ONLY_A, AUDIO_ONLY_A, PHOTO_SHARED, PHOTO_ONLY_B]) s.objects.add(n);
	const stores = { photos: s, audio: s };

	const count = (g: string) =>
		Object.fromEntries(
			GAME_TABLES.map((t) => [t, Number(q(`SELECT count(*) FROM ${t} WHERE game_id = '${g}';`))])
		);
	const before = { A: count(A), B: count(B) };
	check(
		'opzet: spel A heeft rijen in elke eigen tabel',
		Object.values(before.A).every((n) => n > 0),
		JSON.stringify(before.A)
	);

	section('B · weigeren');
	const running = await K.deleteGame(db, stores, HOST, B);
	check(
		'tijdens het spel: geweigerd (wrong_phase)',
		!running.ok && running.reason === 'wrong_phase'
	);
	await K.setPhase(db, HOST, B, 'gepauzeerd');
	const paused = await K.deleteGame(db, stores, HOST, B);
	check('gepauzeerd: geweigerd (wrong_phase)', !paused.ok && paused.reason === 'wrong_phase');
	// Pauzeren schrijft zelf al een fase-regel en een tussenuitslag: B opnieuw tellen.
	before.B = count(B);
	const foreign = await K.deleteGame(db, stores, OTHER_HOST, A);
	check(
		'andere host: niet gevonden, spel A staat er nog',
		!foreign.ok &&
			foreign.reason === 'not_found' &&
			q(`SELECT count(*) FROM builder_games WHERE id = '${A}';`) === '1'
	);
	const unknown = await K.deleteGame(db, stores, HOST, '00000000-0000-4000-8000-000000000000');
	check('onbekend spel: niet gevonden', !unknown.ok && unknown.reason === 'not_found');
	check('na weigeren: geen bestand weg', s.objects.size === 4);

	section('C · verwijderen');
	const del = await K.deleteGame(db, stores, HOST, A);
	check('spel A verwijderd', del.ok, JSON.stringify(del));
	check(
		'spel A bestaat niet meer',
		q(`SELECT count(*) FROM builder_games WHERE id = '${A}';`) === '0'
	);
	const afterA = count(A);
	check(
		'alle eigen rijen van A weg (teams t/m raddraaien)',
		Object.values(afterA).every((n) => n === 0),
		JSON.stringify(afterA)
	);
	check(
		'intake-antwoorden en -status van A weg',
		q(`SELECT count(*) FROM builder_intake_answers;`) === '0' &&
			q(`SELECT count(*) FROM builder_intake_status;`) === '0'
	);
	check(
		'spel B van dezelfde host onaangeroerd',
		JSON.stringify(count(B)) === JSON.stringify(before.B) &&
			q(`SELECT phase FROM builder_games WHERE id = '${B}';`) === 'gepauzeerd',
		JSON.stringify(count(B))
	);
	check(
		'spel van de andere host onaangeroerd',
		q(`SELECT count(*) FROM builder_games WHERE id = '${C}';`) === '1'
	);
	check(
		'vrienden en pasjes blijven',
		q(`SELECT count(*) FROM builder_friends WHERE host_id = '${HOST}' AND archived_at IS NULL;`) ===
			'2'
	);
	check(
		'host-link blijft, maar wijst nergens meer heen',
		q(
			`SELECT slug || '|' || COALESCE(game_id::text, 'leeg') FROM builder_host_links WHERE host_id = '${HOST}';`
		) === 'mijn-spel|leeg'
	);
	check(
		'M!XTER onaangeroerd',
		q(`SELECT count(*) FROM game_sets;`) === '1' &&
			q(`SELECT string_agg(color || score, ',' ORDER BY color) FROM teams;`) === 'blue42,red17'
	);
	const again = await K.deleteGame(db, stores, HOST, A);
	check('nog een keer verwijderen: niet gevonden', !again.ok && again.reason === 'not_found');

	section('D · bestanden');
	check(
		'alleen-A-foto en -audio uit de opslag',
		!s.objects.has(PHOTO_ONLY_A) && !s.objects.has(AUDIO_ONLY_A)
	);
	check('foto die B ook gebruikt blijft staan', s.objects.has(PHOTO_SHARED));
	check('foto van B blijft staan', s.objects.has(PHOTO_ONLY_B));
	check(
		'teruggemeld: 2 bestanden weg, 0 over',
		del.ok && del.files_removed === 2 && del.files_left === 0,
		JSON.stringify(del)
	);
}

try {
	await main();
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
