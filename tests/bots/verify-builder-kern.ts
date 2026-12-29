// GEDRAGSCONTROLE voor de kern van de game builder (migratie 0083).
//
//   npm run bots:verify-builder-kern
//
// Draait 0083 (twee keer: herhaalbaarheid) op een WEGWERP-Postgres
// (tests/bots/builder-pg.ts) en daarna de ECHTE servercode
// (src/lib/server/builder/kern.ts) als service_role. Er wordt NIETS in
// Supabase gedraaid.
//
//   A  rechten: anon/authenticated lezen geen enkele builder-tabel (behalve
//      het inhoudsloze tv-signaal) en roepen geen functie aan (behalve de tv)
//   B  vrienden: per host gescheiden, pasje-token geeft alleen jezelf
//   C  fases en wachtkamer: alleen de toegestane overgangen; meespelen alleen
//      in de wachtkamer, op afstand ook tijdens het spel; uitnodiging-status
//   D  pogingen en zetten: één open poging per team, eigen nummer, eindtijd op
//      de server; punten in de database, verzoeknummer telt één keer
//   E  host-ingrepen: reden verplicht, alleen eigen spel en eigen teams,
//      tijd (één team, alle teams, hele spel), terugzetten (nieuw nummer,
//      oude poging dicht), beurt, terugdraaien; gelijktijdig klopt de score
//   F  hervatten: versie van momentopname en bouwsteen-stand, conflicten
//   G  pauze en einde: speltijd, resterende tijd, uitslag per team en per
//      onderdeel, winnaar, statistiek per vriend
//   H  tv: alleen de vaste lijst, geen tokens/ids/redenen/geheimen; het
//      signaal en de versie lopen op bij elke wijziging

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as K from '../../src/lib/server/builder/kern.ts';
import { createPg, rpcClient, rpcClientAsync, rpcSql } from './builder-pg.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIGRATION = join(ROOT, 'supabase', 'migrations', '0083_builder_kern.sql');
const HOST = '33333333-3333-4333-8333-333333333333';
const OTHER = '44444444-4444-4444-8444-444444444444';

type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];
function check(name: string, pass: boolean, detail = '') {
	checks.push({ name, pass, detail });
	console.log(`  ${pass ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`);
}
const section = (t: string) => console.log(`\n── ${t}`);
const reasonOf = (r: { ok: boolean; reason?: string }) => (r.ok ? 'ok' : r.reason);

async function main() {
	const pg = createPg();
	const boot = pg.boot();
	if (!boot.ok) {
		check('Postgres starten', false, boot.err);
		return;
	}
	const db = rpcClient(pg);
	const dbA = rpcClientAsync(pg);
	const q = (s: string) => pg.sql(s).out;

	// ── A ────────────────────────────────────────────────────────────────────
	section('A · migratie en rechten');
	for (const round of [1, 2]) {
		const r = pg.applyFile(MIGRATION);
		check(`0083 draait (ronde ${round})`, r.ok, r.err.slice(0, 300));
		if (!r.ok) return;
	}
	const tables = q(
		`SELECT string_agg(tablename, ',' ORDER BY tablename) FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE 'builder_%';`
	).split(',');
	check('14 builder-tabellen', tables.length === 14, tables.join(' '));
	const noRls = q(
		`SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE 'builder_%' AND NOT rowsecurity;`
	);
	check('RLS staat overal aan', noRls === '0', noRls);
	const pols = q(
		`SELECT string_agg(tablename, ',') FROM pg_policies WHERE tablename LIKE 'builder_%';`
	);
	check('enige policy: lezen van builder_tv_signal', pols === 'builder_tv_signal', pols);
	const fns = q(
		`SELECT string_agg(p.oid::regprocedure::text, ';') FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'builder%';`
	).split(';');
	for (const role of ['anon', 'authenticated']) {
		const readable = tables.filter((t) => pg.sql(`SELECT count(*) FROM ${t};`, role).ok);
		check(
			`${role}: alleen builder_tv_signal leesbaar`,
			readable.join() === 'builder_tv_signal',
			readable.join()
		);
		const ins = pg.sql(`INSERT INTO builder_tv_signal (game_id) VALUES (gen_random_uuid());`, role);
		check(`${role}: tv-signaal niet te schrijven`, !ins.ok);
		const callable = fns.filter(
			(f) => q(`SELECT has_function_privilege('${role}', '${f}', 'EXECUTE');`) === 't'
		);
		check(
			`${role}: alleen builder_tv_state aan te roepen`,
			callable.join() === 'builder_tv_state(uuid)',
			callable.join()
		);
	}
	const definer = q(
		`SELECT string_agg(proname, ',') FROM pg_proc WHERE proname LIKE 'builder%' AND prosecdef;`
	);
	check(
		'alleen builder_tv_state draait met eigenaarsrechten',
		definer === 'builder_tv_state',
		definer
	);

	// ── B ────────────────────────────────────────────────────────────────────
	section('B · vrienden en pasje');
	const names = ['Anna', 'Bas', 'Cor', 'Dirk', 'Eva', 'Fleur'];
	const friends: Record<string, K.Friend> = {};
	for (const n of names) {
		const r = await K.addFriend(db, HOST, `  ${n} `);
		if (r.ok) friends[n] = r.friend;
	}
	check(
		'zes vrienden, naam netjes, eigen pasje (64 hex)',
		Object.keys(friends).length === 6 &&
			friends.Anna.name === 'Anna' &&
			Object.values(friends).every((f) => /^[0-9a-f]{64}$/.test(f.pass_token)) &&
			new Set(Object.values(friends).map((f) => f.pass_token)).size === 6
	);
	const stranger = await K.addFriend(db, OTHER, 'Vreemde');
	check('andere host ziet mijn vrienden niet', (await K.listFriends(db, OTHER)).length === 1);
	const steal = await K.updateFriend(db, OTHER, friends.Anna.id, { name: 'Gekaapt' });
	check('andere host kan mijn vriend niet wijzigen', reasonOf(steal) === 'not_found');
	check('lege naam geweigerd', reasonOf(await K.addFriend(db, HOST, '   ')) === 'bad_input');
	const p0 = await K.openPass(db, friends.Anna.pass_token);
	check('pasje zonder open spel: naam, geen spel', p0?.name === 'Anna' && p0.game === null);
	check('onbekend pasje: niets', (await K.openPass(db, 'f'.repeat(64))) === null);
	check('rommel als pasje: niets, geen databasevraag', (await K.openPass(db, "' OR 1=1")) === null);

	// ── C ────────────────────────────────────────────────────────────────────
	section('C · fases, uitnodigingen en wachtkamer');
	const g = await K.createGame(db, {
		host: HOST,
		type: 'schattenjacht',
		name: 'Schattenjacht',
		label: 'Kerst 2026',
		theme: 'winterberg',
		setup: { blocks: [{ id: 'rad-1', type: 'rad' }], speltijd_seconden: 600 },
		teams: [
			{ slug: 'rood', name: 'Rood', color: '#ff2daa' },
			{ slug: 'blauw', name: 'Blauw', color: '#00e5ff' }
		]
	});
	const gameId = g.ok ? g.game_id : '';
	check('spel met twee teams aangemaakt (fase klaar)', g.ok);
	const g2 = await K.createGame(db, {
		host: OTHER,
		type: 'quiz',
		name: 'Ander spel',
		teams: [{ slug: 'x', name: 'X' }]
	});
	const otherGame = g2.ok ? g2.game_id : '';
	const otherTeam = q(`SELECT id FROM builder_teams WHERE game_id = '${otherGame}';`);
	const bad = await K.createGame(db, { host: HOST, type: 'Fout Type!', name: 'x', teams: [] });
	check('ongeldig speltype geweigerd, niets half aangemaakt', reasonOf(bad) === 'bad_input');
	let st = (await K.loadGame(db, HOST, gameId))!;
	const [rood, blauw] = st.teams;
	check('andere host kan mijn spel niet laden', (await K.loadGame(db, OTHER, gameId)) === null);
	check(
		'klaar → bezig mag niet (eerst de wachtkamer)',
		reasonOf(await K.setPhase(db, HOST, gameId, 'bezig')) === 'wrong_phase'
	);
	check(
		'andere host kan de fase niet wisselen',
		reasonOf(await K.setPhase(db, OTHER, gameId, 'open')) === 'not_found'
	);
	const invites: Record<string, { token: string }> = {};
	for (const n of ['Anna', 'Bas', 'Cor', 'Dirk', 'Eva']) {
		const r = await K.invite(db, HOST, gameId, friends[n].id);
		if (r.ok) invites[n] = r;
	}
	const again = await K.invite(db, HOST, gameId, friends.Anna.id);
	check(
		'vijf uitnodigingen; nog een keer uitnodigen geeft dezelfde link',
		Object.keys(invites).length === 5 && again.ok && again.token === invites.Anna.token
	);
	check(
		'vriend van een andere host uitnodigen: geweigerd',
		reasonOf(await K.invite(db, HOST, gameId, stranger.ok ? stranger.friend.id : '')) ===
			'not_found'
	);
	const iv = await K.openInvite(db, invites.Bas.token);
	check('uitnodiging openen: status gezien', iv?.status === 'gezien' && iv.name === 'Bas');
	check(
		'antwoord komt_niet en op_afstand',
		(await K.respondInvite(db, invites.Cor.token, 'komt_niet')).ok &&
			(await K.respondInvite(db, invites.Dirk.token, 'op_afstand')).ok
	);
	check(
		'meedoen vóór de wachtkamer open is: geweigerd',
		reasonOf(await K.join(db, friends.Anna.pass_token, gameId)) === 'wrong_phase'
	);
	check('wachtkamer open', (await K.setPhase(db, HOST, gameId, 'open')).ok);
	const link = await K.setHostLink(db, HOST, 'steyn-thuis', gameId);
	const linkOther = await K.setHostLink(db, OTHER, 'steyn-thuis', null);
	const resolved = q(`SELECT builder_host_link_resolve('steyn-thuis');`);
	check(
		'vaste host-link wijst naar het open spel; zelfde naam voor een ander: bezet',
		link.ok && reasonOf(linkOther) === 'taken' && resolved === gameId,
		resolved
	);
	const pA = await K.openPass(db, friends.Anna.pass_token);
	check(
		'pasje ziet het open spel van zijn host',
		pA?.game?.id === gameId && pA.game.player === null
	);
	const pS = await K.openPass(db, stranger.ok ? stranger.friend.pass_token : '');
	check('pasje van een andere host ziet dit spel niet', pS?.game === null);
	const jA = await K.join(db, friends.Anna.pass_token, gameId);
	const jA2 = await K.join(db, friends.Anna.pass_token, gameId);
	const jD = await K.join(db, friends.Dirk.pass_token, gameId);
	const jF = await K.join(db, friends.Fleur.pass_token, gameId);
	const jB = await K.join(db, friends.Bas.pass_token, gameId);
	check(
		'Anna doet mee; twee keer scannen = dezelfde speler',
		jA.ok && jA2.ok && jA.player_id === jA2.player_id && jA.first && !jA2.first
	);
	check('Dirk (zei op afstand) komt op afstand binnen', jD.ok && jD.role === 'op_afstand');
	check('Fleur (niet uitgenodigd) mag ook aanschuiven', jF.ok && jF.role === 'speler');
	check(
		'met een pasje in het spel van een andere host: geweigerd',
		reasonOf(await K.join(db, friends.Anna.pass_token, otherGame)) === 'not_found'
	);
	const statuses = Object.fromEntries(
		(await K.loadGame(db, HOST, gameId))!.invites.map((i) => [i.name, i.status])
	);
	check(
		'status: Anna komt (door scannen), Bas komt, Cor komt niet, Dirk op afstand, Eva verstuurd',
		statuses.Anna === 'komt' &&
			statuses.Bas === 'komt' &&
			statuses.Cor === 'komt_niet' &&
			statuses.Dirk === 'op_afstand' &&
			statuses.Eva === 'verstuurd',
		JSON.stringify(statuses)
	);
	const pid = (r: typeof jA) => (r.ok ? r.player_id : '');
	check(
		'spelers in teams; een speler op afstand krijgt geen team',
		(await K.setPlayer(db, HOST, gameId, { playerId: pid(jA), teamId: rood.id })).ok &&
			(await K.setPlayer(db, HOST, gameId, { playerId: pid(jB), teamId: blauw.id })).ok &&
			(await K.setPlayer(db, HOST, gameId, { playerId: pid(jF), teamId: blauw.id })).ok &&
			reasonOf(await K.setPlayer(db, HOST, gameId, { playerId: pid(jD), teamId: rood.id })) ===
				'remote_player'
	);
	check(
		'team van een ander spel: geweigerd',
		reasonOf(await K.setPlayer(db, HOST, gameId, { playerId: pid(jA), teamId: otherTeam })) ===
			'not_found'
	);
	const opa = await K.setPlayer(db, HOST, gameId, {
		teamId: rood.id,
		name: 'Opa (zonder telefoon)'
	});
	check('speler zonder pasje toevoegen', opa.ok);
	check('spel begint', (await K.setPhase(db, HOST, gameId, 'bezig')).ok);
	st = (await K.loadGame(db, HOST, gameId))!;
	const endsIn = (Date.parse(st.game.ends_at ?? '') - Date.now()) / 1000;
	check(
		'totale speltijd uit de opzet: eindtijd ≈ 600 s',
		Math.abs(endsIn - 600) < 5,
		endsIn.toFixed(1)
	);
	check(
		'na de start: meespelen geweigerd, op afstand mag nog, antwoorden ook niet meer',
		reasonOf(await K.join(db, friends.Eva.pass_token, gameId, 'speler')) === 'wrong_phase' &&
			(await K.join(db, friends.Eva.pass_token, gameId, 'op_afstand')).ok &&
			reasonOf(await K.respondInvite(db, invites.Eva.token, 'komt')) === 'wrong_phase'
	);
	check(
		'uitnodiging intrekken na de start: geweigerd',
		reasonOf(await K.uninvite(db, HOST, gameId, friends.Eva.id)) === 'wrong_phase'
	);
	check(
		'opzet wijzigen na de start: geweigerd',
		reasonOf(await K.saveSetup(db, HOST, gameId, { blocks: [] })) === 'wrong_phase'
	);

	// ── D ────────────────────────────────────────────────────────────────────
	section('D · pogingen en zetten');
	const a1 = await K.startAttempt(db, gameId, rood.id, 'vraag-1', 60);
	const a1b = await K.startAttempt(db, gameId, rood.id, 'vraag-1', 60);
	const att1 = a1.ok ? a1.attempt : null;
	check(
		'poging 1: nummer 1, eindtijd op de server; nog een keer starten = dezelfde',
		!!att1 && att1.nr === 1 && a1b.ok && a1b.attempt.id === att1.id && !!att1.ends_at
	);
	check(
		'poging voor een team van een ander spel: geweigerd',
		reasonOf(await K.startAttempt(db, gameId, otherTeam, 'vraag-1', 60)) === 'not_found'
	);
	const req1 = K.newRequestId();
	const m1 = await K.recordMove(db, gameId, {
		requestId: req1,
		attemptId: att1!.id,
		moment: 'vraag-1',
		block: 'vraag',
		result: { goed: true },
		points: 5
	});
	const m1b = await K.recordMove(db, gameId, {
		requestId: req1,
		attemptId: att1!.id,
		moment: 'vraag-1',
		block: 'vraag',
		result: { goed: true },
		points: 5
	});
	const score = (t: string) => Number(q(`SELECT score FROM builder_teams WHERE id = '${t}';`));
	check(
		'zet: +5 voor rood, poging dicht; zelfde verzoek nog een keer telt niet dubbel',
		m1.ok && m1.points === 5 && m1b.ok && m1b.repeat && score(rood.id) === 5,
		String(score(rood.id))
	);
	check(
		'nieuwe zet op een dichte poging: geweigerd',
		reasonOf(
			await K.recordMove(db, gameId, {
				requestId: K.newRequestId(),
				attemptId: att1!.id,
				moment: 'vraag-1',
				block: 'vraag',
				result: {},
				points: 5
			})
		) === 'attempt_closed'
	);
	check(
		'zet voor een team van een ander spel: geweigerd',
		reasonOf(
			await K.recordMove(db, gameId, {
				requestId: K.newRequestId(),
				teamId: otherTeam,
				moment: 'x',
				block: 'vraag',
				result: {},
				points: 5
			})
		) === 'not_found'
	);
	const minus = await K.recordMove(db, gameId, {
		requestId: K.newRequestId(),
		teamId: blauw.id,
		moment: 'kans',
		block: 'kanstegel',
		result: { optie: 'pech' },
		points: -10
	});
	check(
		'aftrek onder 0: score blijft 0, de geschiedenis zegt wat er écht afging (0)',
		minus.ok && minus.points === 0 && score(blauw.id) === 0
	);
	pg.sql(
		`UPDATE builder_attempts SET ends_at = now() - interval '1 minute' WHERE id = '${att1!.id}';`
	);
	const a2 = await K.startAttempt(db, gameId, blauw.id, 'vraag-1', 30);
	pg.sql(
		`UPDATE builder_attempts SET ends_at = now() - interval '30 seconds' WHERE id = '${a2.ok ? a2.attempt.id : ''}';`
	);
	check(
		'zet na de eindtijd (plus 5 s speling): geweigerd, poging dicht',
		reasonOf(
			await K.recordMove(db, gameId, {
				requestId: K.newRequestId(),
				attemptId: a2.ok ? a2.attempt.id : null,
				moment: 'vraag-1',
				block: 'vraag',
				result: {},
				points: 3
			})
		) === 'attempt_closed' && score(blauw.id) === 0
	);

	// ── E ────────────────────────────────────────────────────────────────────
	section('E · host-ingrepen');
	const ing = (i: Partial<K.Ingreep> & { kind: K.IngreepKind }, host = HOST, game = gameId) =>
		K.hostIngreep(db, host, game, { requestId: K.newRequestId(), reason: 'test', ...i });
	check(
		'zonder reden: geweigerd (ook rechtstreeks in de database)',
		reasonOf(await ing({ kind: 'punten', teamId: rood.id, points: 3, reason: '  ' })) ===
			'reason_required' &&
			JSON.parse(
				q(
					rpcSql('builder_host_ingreep', {
						p: {
							game: gameId,
							host: HOST,
							request_id: K.newRequestId(),
							kind: 'punten',
							team_id: rood.id,
							points: 3
						}
					})
				)
			).reason === 'reason_required'
	);
	check(
		'andere host: geweigerd',
		reasonOf(await ing({ kind: 'punten', teamId: rood.id, points: 3 }, OTHER)) === 'not_found'
	);
	check(
		'team van een ander spel: geweigerd',
		reasonOf(await ing({ kind: 'punten', teamId: otherTeam, points: 3 })) === 'not_found'
	);
	const pReq = K.newRequestId();
	const p1 = await K.hostIngreep(db, HOST, gameId, {
		requestId: pReq,
		kind: 'punten',
		teamId: blauw.id,
		points: 4,
		reason: 'Vergeten punt'
	});
	const p1b = await K.hostIngreep(db, HOST, gameId, {
		requestId: pReq,
		kind: 'punten',
		teamId: blauw.id,
		points: 4,
		reason: 'Vergeten punt'
	});
	check(
		'punten +4; zelfde verzoek nog een keer: één keer geteld',
		p1.ok && p1b.ok && p1b.repeat === true && score(blauw.id) === 4
	);
	const par = await Promise.all(
		Array.from({ length: 10 }, () =>
			K.hostIngreep(dbA, HOST, gameId, {
				requestId: K.newRequestId(),
				kind: 'punten',
				teamId: blauw.id,
				points: 1,
				reason: 'tegelijk'
			})
		)
	);
	check(
		'10 ingrepen tegelijk: score precies +10',
		par.every((r) => r.ok) && score(blauw.id) === 14,
		String(score(blauw.id))
	);
	const sameReq = K.newRequestId();
	await Promise.all(
		Array.from({ length: 6 }, () =>
			K.hostIngreep(dbA, HOST, gameId, {
				requestId: sameReq,
				kind: 'punten',
				teamId: blauw.id,
				points: 1,
				reason: 'dubbeltik'
			})
		)
	);
	check(
		'6× hetzelfde verzoek tegelijk: één keer +1',
		score(blauw.id) === 15,
		String(score(blauw.id))
	);
	const bel = await ing({ kind: 'beloning', teamId: rood.id, reward: { munten: 3 } });
	check('beloning vastgelegd voor de speltype-code', bel.ok);

	const r3 = await K.startAttempt(db, gameId, rood.id, 'vraag-2', 60);
	const b3 = await K.startAttempt(db, gameId, blauw.id, 'vraag-2', 60);
	const endsOf = (id: string) =>
		Date.parse(q(`SELECT ends_at FROM builder_attempts WHERE id = '${id}';`));
	const rEnd = endsOf(r3.ok ? r3.attempt.id : ''),
		bEnd = endsOf(b3.ok ? b3.attempt.id : '');
	const t1 = await ing({ kind: 'tijd', teamId: rood.id, moment: 'vraag-2', seconds: 30 });
	check(
		'tijd +30 s voor één team: alleen die eindtijd schuift',
		t1.ok &&
			endsOf(r3.ok ? r3.attempt.id : '') - rEnd === 30_000 &&
			endsOf(b3.ok ? b3.attempt.id : '') === bEnd
	);
	const t2 = await ing({ kind: 'tijd', moment: 'vraag-2', seconds: 15 });
	check(
		'tijd +15 s voor alle teams bij dit moment',
		t2.ok && t2.affected === 2 && endsOf(b3.ok ? b3.attempt.id : '') - bEnd === 15_000
	);
	const gEnd = Date.parse(q(`SELECT ends_at FROM builder_games WHERE id = '${gameId}';`));
	const t3 = await ing({ kind: 'tijd', seconds: 120 });
	check(
		'tijd +120 s voor het hele spel',
		t3.ok &&
			Date.parse(q(`SELECT ends_at FROM builder_games WHERE id = '${gameId}';`)) - gEnd === 120_000
	);
	check(
		'tijd voor een moment zonder lopende poging: geweigerd',
		reasonOf(await ing({ kind: 'tijd', moment: 'bestaat-niet', seconds: 10 })) === 'no_timer'
	);
	const mv = await K.recordMove(db, gameId, {
		requestId: K.newRequestId(),
		attemptId: r3.ok ? r3.attempt.id : null,
		moment: 'vraag-2',
		block: 'vraag',
		result: { goed: true },
		points: 7
	});
	check('rood scoort 7 op vraag 2 (totaal 12)', mv.ok && score(rood.id) === 12);
	const tz = await ing({ kind: 'terugzetten', teamId: rood.id, moment: 'vraag-2' });
	check(
		'terugzetten: de 7 punten van die poging eraf',
		tz.ok && tz.points === -7 && score(rood.id) === 5
	);
	const r4 = await K.startAttempt(db, gameId, rood.id, 'vraag-2', 60);
	const r4ends = r4.ok ? Date.parse(r4.attempt.ends_at ?? '') : 0;
	check(
		'nieuwe poging: nummer 2, eigen eindtijd (de extra tijd van poging 1 gaat niet mee)',
		r4.ok && r4.attempt.nr === 2 && Math.abs(r4ends - Date.now() - 60_000) < 5_000
	);
	check(
		'een antwoord dat nog op poging 1 binnenkomt: geweigerd',
		reasonOf(
			await K.recordMove(db, gameId, {
				requestId: K.newRequestId(),
				attemptId: r3.ok ? r3.attempt.id : null,
				moment: 'vraag-2',
				block: 'vraag',
				result: {},
				points: 7
			})
		) === 'attempt_closed' && score(rood.id) === 5
	);
	const bt = await ing({ kind: 'beurt', teamId: blauw.id });
	st = (await K.loadGame(db, HOST, gameId))!;
	check('beurt naar blauw (in de momentopname)', bt.ok && st.game.snapshot.beurt === blauw.id);
	const undo = await ing({ kind: 'terugdraaien', logId: p1.ok ? p1.log_id : 0 });
	check(
		'terugdraaien van +4: score 11',
		undo.ok && score(blauw.id) === 11,
		String(score(blauw.id))
	);
	check(
		'nog een keer terugdraaien: geweigerd',
		reasonOf(await ing({ kind: 'terugdraaien', logId: p1.ok ? p1.log_id : 0 })) === 'cannot_undo'
	);
	const undoT = await ing({ kind: 'terugdraaien', logId: t1.ok ? t1.log_id : 0 });
	check(
		'tijd terugdraaien: de eindtijd schuift terug (open poging van blauw onveranderd)',
		undoT.ok && endsOf(b3.ok ? b3.attempt.id : '') - bEnd === 15_000
	);
	const faseLog = Number(
		q(`SELECT id FROM builder_log WHERE game_id = '${gameId}' AND kind = 'fase' LIMIT 1;`)
	);
	check(
		'een fasewissel terugdraaien: geweigerd',
		reasonOf(await ing({ kind: 'terugdraaien', logId: faseLog })) === 'cannot_undo'
	);
	const log = await K.listLog(db, HOST, gameId, 200);
	check(
		'geschiedenis: redenen en acteur bewaard, nieuwste eerst, terugdraaien gekoppeld',
		log[0].id > log[log.length - 1].id &&
			log.some((l) => l.reason === 'Vergeten punt' && l.undone_by !== null) &&
			(await K.listLog(db, OTHER, gameId)).length === 0
	);

	// ── F ────────────────────────────────────────────────────────────────────
	section('F · hervatten');
	st = (await K.loadGame(db, HOST, gameId))!;
	const v0 = st.game.version;
	const s1 = await K.saveSnapshot(db, HOST, gameId, v0, {
		volgorde: [rood.id, blauw.id],
		publiek: { chapter: 2 }
	});
	const s2 = await K.saveSnapshot(db, HOST, gameId, v0, { volgorde: [] });
	check(
		'momentopname op de juiste versie bewaard; op een oude versie: conflict',
		s1.ok && reasonOf(s2) === 'conflict'
	);
	const b1 = await K.saveBlockState(db, gameId, 'bord', 0, { geheim: 'schattegel-36' });
	const both = await Promise.all([
		K.saveBlockState(dbA, gameId, 'bord', 1, { geheim: 'A' }),
		K.saveBlockState(dbA, gameId, 'bord', 1, { geheim: 'B' })
	]);
	const bs = await K.loadBlockState<{ geheim: string }>(db, gameId, 'bord');
	check(
		'bouwsteen-stand: twee iPads tegelijk op versie 1 → precies één wint',
		b1.ok && both.filter((x) => x.ok).length === 1 && bs?.version === 2
	);
	check(
		'nieuwe stand op een bestaande: conflict',
		reasonOf(await K.saveBlockState(db, gameId, 'bord', 0, { x: 1 })) === 'conflict'
	);

	// ── G ────────────────────────────────────────────────────────────────────
	section('G · pauze, einde en uitslag');
	pg.sql(
		`UPDATE builder_games SET running_since = now() - interval '100 seconds' WHERE id = '${gameId}';`
	);
	const pause = await K.setPhase(db, HOST, gameId, 'gepauzeerd');
	st = (await K.loadGame(db, HOST, gameId))!;
	const rest = Number(st.game.snapshot.pauze_rest);
	check(
		'pauze: speltijd telt op (≈100 s), klok staat stil, resterende tijd bewaard',
		pause.ok &&
			st.game.played_seconds >= 100 &&
			st.game.running_since === null &&
			st.game.ends_at === null &&
			rest > 600 &&
			rest <= 720,
		`${st.game.played_seconds} s gespeeld, rest ${rest}`
	);
	const tussen = await K.listResults(db, HOST);
	check(
		'pauze schrijft een tussenstand (niet afgelopen, geen winnaar)',
		tussen.length === 1 && !tussen[0].finished && tussen[0].winner_team_id === null
	);
	const tp = await ing({ kind: 'tijd', seconds: 60 });
	check(
		'tijd tijdens de pauze: resterende tijd +60',
		tp.ok && Number((await K.loadGame(db, HOST, gameId))!.game.snapshot.pauze_rest) === rest + 60
	);
	await K.setPhase(db, HOST, gameId, 'bezig');
	st = (await K.loadGame(db, HOST, gameId))!;
	const left = (Date.parse(st.game.ends_at ?? '') - Date.now()) / 1000;
	check(
		'hervatten: eindtijd = nu + resterende tijd',
		Math.abs(left - (rest + 60)) < 5 && !('pauze_rest' in st.game.snapshot),
		left.toFixed(1)
	);
	check(
		'afgelopen met een winnaar die niet uit punten volgt (vond de schat)',
		(await K.setPhase(db, HOST, gameId, 'afgelopen', { teamId: rood.id, label: 'vond de schat' }))
			.ok
	);
	const res = (await K.listResults(db, HOST))[0];
	const tRood = res.teams.find((t) => t.team_id === rood.id)!;
	const tBlauw = res.teams.find((t) => t.team_id === blauw.id)!;
	check(
		'uitslag: afgelopen, rood wint (plek 1) ondanks minder punten',
		res.finished &&
			res.winner_team_id === rood.id &&
			res.winner_label === 'vond de schat' &&
			tRood.place === 1 &&
			tBlauw.place === 2
	);
	check(
		'punten per team en per onderdeel kloppen met de geschiedenis',
		tRood.points === 5 &&
			tRood.scores.vraag === 5 &&
			tBlauw.points === 11 &&
			tBlauw.scores.punten === 11,
		JSON.stringify([tRood.scores, tBlauw.scores])
	);
	check(
		'spelers per team in de uitslag',
		tRood.players.includes('Anna') &&
			tRood.players.includes('Opa (zonder telefoon)') &&
			tBlauw.players.join() === 'Bas,Fleur'
	);
	const open = q(
		`SELECT count(*) FROM builder_attempts WHERE game_id = '${gameId}' AND closed_at IS NULL;`
	);
	check('einde: alle lopende pogingen dicht', open === '0');
	check(
		'na het einde: geen zetten, ingrepen of fasewissels meer',
		reasonOf(await ing({ kind: 'punten', teamId: rood.id, points: 1 })) === 'wrong_phase' &&
			reasonOf(await K.setPhase(db, HOST, gameId, 'bezig')) === 'wrong_phase'
	);
	const stats = await K.friendStats(db, HOST);
	const sA = stats.find((s) => s.name === 'Anna')!;
	const sB = stats.find((s) => s.name === 'Bas')!;
	const sD = stats.find((s) => s.name === 'Dirk')!;
	check(
		'vriendenstatistiek: Anna 1 spel, 1 winst, 5 punten (die van haar team); Bas 11, geen winst',
		sA.games === 1 && sA.wins === 1 && sA.points === 5 && sB.points === 11 && sB.wins === 0
	);
	check('op afstand telt niet mee in de statistiek', sD.games === 0);
	check(
		'statistiek van een andere host: alleen zijn eigen vriend',
		(await K.friendStats(db, OTHER)).length === 1
	);

	// ── H ────────────────────────────────────────────────────────────────────
	section('H · tv');
	const g3 = await K.createGame(db, {
		host: HOST,
		type: 'quiz',
		name: 'TV-test',
		teams: [{ slug: 'a', name: 'A' }]
	});
	const g3id = g3.ok ? g3.game_id : '';
	const tvKlaar = pg.sql(rpcSql('builder_tv_state', { p_game: g3id }), 'anon');
	check('tv van een spel dat nog klaar staat: leeg', tvKlaar.ok && tvKlaar.out === '');
	const tvRaw = pg.sql(rpcSql('builder_tv_state', { p_game: gameId }), 'anon');
	const tv = JSON.parse(tvRaw.out || '{}') as K.TvState;
	check(
		'anon leest de tv-stand',
		tvRaw.ok && tv.teams.length === 2 && tv.publiek.chapter === 2,
		tvRaw.err
	);
	const secrets = [
		...Object.values(friends).map((f) => f.pass_token),
		...Object.values(friends).map((f) => f.id),
		...Object.values(invites).map((i) => i.token),
		HOST,
		'Vergeten punt',
		'schattegel',
		'volgorde',
		'"goed"'
	];
	const leaks = secrets.filter((x) => tvRaw.out.includes(x));
	check(
		'tv bevat geen tokens, vriend-ids, host, redenen, uitslag-inhoud of geheime stand',
		leaks.length === 0,
		leaks.join(' ')
	);
	check(
		'tv: spelernamen per team; op afstand staat er niet bij',
		tv.teams.find((t) => t.id === rood.id)!.players.includes('Anna') &&
			!tvRaw.out.includes('Dirk') &&
			!tvRaw.out.includes('Eva')
	);
	const seq0 = Number(q(`SELECT seq FROM builder_tv_signal WHERE game_id = '${g3id}';`));
	const ver0 = Number(q(`SELECT version FROM builder_games WHERE id = '${g3id}';`));
	await K.setPhase(db, HOST, g3id, 'open');
	await K.join(db, friends.Eva.pass_token, g3id);
	await K.setPhase(db, HOST, g3id, 'bezig');
	const seq1 = Number(q(`SELECT seq FROM builder_tv_signal WHERE game_id = '${g3id}';`));
	const ver1 = Number(q(`SELECT version FROM builder_games WHERE id = '${g3id}';`));
	check(
		'elke wijziging: versie en tv-signaal +1 (scherm kan ook zonder realtime bijkomen)',
		seq1 - seq0 === 3 && ver1 - ver0 === 3,
		`${seq0}→${seq1}, ${ver0}→${ver1}`
	);
	const sig = pg.sql(`SELECT * FROM builder_tv_signal WHERE game_id = '${g3id}';`, 'anon').out;
	check('tv-signaal bevat alleen spel-id, teller en tijd', sig.split('|').length === 3, sig);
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
