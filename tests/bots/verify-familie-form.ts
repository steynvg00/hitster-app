// GEDRAGSCONTROLE voor het invulformulier van de Familie-editie.
//
//   npm run bots:verify-familie-form
//
// Draait migraties 0083 + 0084 + 0085 (twee keer: herhaalbaarheid) op een
// WEGWERP-Postgres (tests/bots/familie-pg.ts), met een nagebootst
// storage-schema van Supabase, en daarna de ECHTE servercode
// (src/lib/server/familie/{forms,photos,challenges,turns}.ts) als
// service_role. De bucket is hier een Map; de ondertekening en de foto-route
// (servePhoto) zijn de echte. Er wordt NIETS in Supabase gedraaid.
//
//   A  migratie en rechten: privé-bucket, geen storage-policy, anon en
//      authenticated kunnen niet bij uitnodigingen of formulierfuncties
//   B  uitnodigingen: 15 links, opnieuw inladen houdt de links, spelleider-
//      overzicht heeft alleen naam/team/link/ingevuld
//   C  token: alleen het eigen formulier; fout, onbekend of verminkt token
//      geeft niets
//   D  foto: geen EXIF (ook geen GPS), hooguit 1200 px, rechtop gedraaid,
//      willekeurige bestandsnaam; vervangen ruimt de oude op; rommel en
//      vreemde tokens laten niets achter in de bucket
//   E  eigen antwoorden: A ziet alleen A; B opslaan raakt A niet; het
//      spelleider-overzicht bevat nooit een antwoord
//   F  ondertekende foto-URL: zonder geldige ondertekening (vervalst,
//      verlopen, ander geheim, andere foto) niet op te vragen
//   G  challenges: ingevuld gaat voor PLACEHOLDER, de foto gaat ondertekend
//      naar console en TV; na "Formulieren sluiten" (start) niets meer aan
//      te passen, en de familie ligt vast

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

import { FORM_FIELDS, REQUIRED_FIELDS } from '../../src/lib/familie/form-fields.ts';
import { wieIsDit } from '../../src/lib/familie/challenges/index.ts';
import { effectiveFacts } from '../../src/lib/familie/challenges/subjects.ts';
import { DEV_SEED_PEOPLE } from '../../src/lib/familie/challenges/seed-dev.ts';
import type { StoredItem } from '../../src/lib/familie/challenges/types.ts';
import type { ChallengeRun } from '../../src/lib/familie/challenges/view.ts';
import {
	ackChallenge,
	consoleChallenge,
	loadContext,
	seedDevPeople,
	setupFamily,
	signChallengeView,
	startChallenge,
	submitChallenge
} from '../../src/lib/server/familie/challenges.ts';
import { formOverview, openForm, saveForm } from '../../src/lib/server/familie/forms.ts';
import {
	PHOTO_MAX_PX,
	PHOTO_URL_BLOCK_MS,
	objectNameOf,
	servePhoto,
	signItems,
	signPhotoUrl,
	verifyPhotoToken,
	type PhotoStore
} from '../../src/lib/server/familie/photos.ts';
import {
	claimTurn,
	createGame,
	endTurn,
	loadConsoleState,
	startGame,
	type TurnRef
} from '../../src/lib/server/familie/turns.ts';
import { createPg, rpcClient, rpcSql } from './familie-pg.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIGRATIONS = [
	'0083_familie_console.sql',
	'0084_familie_challenges.sql',
	'0085_familie_formulier.sql'
].map((f) => join(ROOT, 'supabase', 'migrations', f));
const SECRET = 'bot-geheim-voor-foto-urls';

// ── uitkomsten ───────────────────────────────────────────────────────────────
type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];
function check(name: string, pass: boolean, detail = '') {
	checks.push({ name, pass, detail });
	console.log(`  ${pass ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`);
}
function section(t: string) {
	console.log(`\n── ${t}`);
}

/** De bucket als Map (in productie: storage.from('familie-fotos')). */
function memoryStore(): PhotoStore & { objects: Map<string, Uint8Array> } {
	const objects = new Map<string, Uint8Array>();
	return {
		objects,
		async put(name, bytes) {
			if (objects.has(name)) throw new Error('bestaat al');
			objects.set(name, new Uint8Array(bytes));
		},
		async get(name) {
			return objects.get(name) ?? null;
		},
		async remove(names) {
			for (const n of names) objects.delete(n);
		}
	};
}

/** Een foto zoals een telefoon hem maakt: groot, gedraaid, met EXIF en GPS. */
async function phonePhoto(): Promise<Buffer> {
	return sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#4477aa' } })
		.jpeg()
		.withExif({
			IFD0: { Artist: 'GeheimeArtiest', Make: 'BotCam' },
			IFD3: {
				GPSLatitudeRef: 'N',
				GPSLatitude: '51/1 11/1 30/1',
				GPSLongitudeRef: 'E',
				GPSLongitude: '8/1 31/1 0/1'
			}
		})
		.withMetadata({ orientation: 6 })
		.toBuffer();
}

const hasGpsPointer = (b: Uint8Array) => {
	const s = Buffer.from(b);
	return s.includes(Buffer.from([0x88, 0x25])) || s.includes(Buffer.from([0x25, 0x88]));
};

async function main() {
	const pg = createPg();
	const boot = pg.boot();
	if (!boot.ok) {
		console.error('Postgres starten lukte niet:', boot.err);
		process.exit(2);
	}
	// Nagebootst storage-schema van Supabase: buckets + objects met RLS aan en
	// één policy voor een ANDERE bucket (zoals er in het echte project staan).
	pg.sql(`
		CREATE SCHEMA storage;
		CREATE TABLE storage.buckets (id text PRIMARY KEY, name text NOT NULL, public boolean DEFAULT false,
		  file_size_limit bigint, allowed_mime_types text[]);
		CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text);
		ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
		GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
		GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO anon, authenticated, service_role;
		INSERT INTO storage.buckets (id, name, public) VALUES ('uploads', 'uploads', true);
		CREATE POLICY uploads_read ON storage.objects FOR SELECT TO anon USING (bucket_id = 'uploads');
		INSERT INTO storage.objects (bucket_id, name) VALUES ('familie-fotos', '0123456789abcdef0123456789abcdef.jpg');
	`);
	const db = rpcClient(pg);

	// ── A ────────────────────────────────────────────────────────────────────
	section('A · migratie en rechten');
	for (const round of [1, 2]) {
		const results = MIGRATIONS.map((m) => pg.applyFile(m));
		const bad = results.find((r) => !r.ok);
		check(`migraties 0083–0085 (ronde ${round})`, !bad, bad?.err.slice(0, 300) ?? '');
		if (bad) process.exit(1);
	}
	const bucket = pg.sql(
		`SELECT public::text || ',' || file_size_limit || ',' || array_to_string(allowed_mime_types, '|') FROM storage.buckets WHERE id = 'familie-fotos';`
	).out;
	check(
		'bucket familie-fotos is privé (alleen JPEG, max. 5 MB)',
		bucket === 'false,5242880,image/jpeg',
		bucket
	);
	const pol = pg.sql(
		`SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND (qual ILIKE '%familie%' OR with_check ILIKE '%familie%');`
	).out;
	check('geen enkele storage-policy voor de bucket', pol === '0', pol);
	const anonObj = pg.sql(
		`SELECT count(*) FROM storage.objects WHERE bucket_id = 'familie-fotos';`,
		'anon'
	);
	check(
		'anon ziet geen objecten in de bucket',
		anonObj.ok && anonObj.out === '0',
		anonObj.out || anonObj.err
	);
	for (const role of ['anon', 'authenticated']) {
		const t = pg.sql('SELECT count(*) FROM familie_invites;', role);
		check(`${role}: familie_invites niet leesbaar`, !t.ok && /permission denied/.test(t.err));
		for (const fn of [
			rpcSql('familie_invite_open', { p_token: 'a'.repeat(64) }),
			`SELECT public.familie_invite_save('${'a'.repeat(64)}', '[]'::jsonb, '[]'::jsonb);`,
			`SELECT public.familie_form_overview(gen_random_uuid());`
		]) {
			const r = pg.sql(fn, role);
			check(
				`${role}: ${fn.match(/familie_[a-z_]+/)![0]} niet aan te roepen`,
				!r.ok && /permission denied/.test(r.err)
			);
		}
	}

	// ── B ────────────────────────────────────────────────────────────────────
	section('B · uitnodigingen');
	const created = await createGame(db, {
		name: 'Winterberg',
		captains: {
			'kahler-asten': 'Johan',
			bremberg: 'Coby',
			surenberg: 'Sjoerd',
			poppenberg: 'Martijn'
		},
		createdBy: null
	});
	const gameId = created.gameId!;
	check('spel aangemaakt', created.ok);
	const fam = await setupFamily(db, gameId);
	const ov0 = await formOverview(db, gameId);
	check(
		'familie aanmaken (productie): 15 personen met een link',
		fam.ok && ov0.length === 15 && ov0.every((p) => p.token)
	);
	const factsAfterSetup = pg.sql(
		`SELECT count(*) FROM familie_person_facts f JOIN familie_people p ON p.id = f.person_id WHERE p.game_id = '${gameId}';`
	).out;
	check(
		'… zonder feiten (geen PLACEHOLDER in productie)',
		factsAfterSetup === '0',
		factsAfterSetup
	);
	const fam2 = await setupFamily(db, gameId);
	check(
		'nog een keer aanmaken: niets veranderd, links hetzelfde',
		fam2.ok &&
			'already' in fam2 &&
			fam2.already === true &&
			JSON.stringify(await formOverview(db, gameId)) === JSON.stringify(ov0)
	);
	const seed = await seedDevPeople(db, gameId);
	const ov = await formOverview(db, gameId);
	check('testfamilie (dev) laden: 15 personen', seed.ok && ov.length === 15);
	const tokens = ov.map((p) => p.token!);
	check(
		'elke link een eigen token van 64 hex',
		tokens.every((t) => /^[0-9a-f]{64}$/.test(t)) && new Set(tokens).size === 15
	);
	check(
		'opnieuw inladen houdt de links (zelfde token per naam)',
		ov.every((p) => ov0.find((q) => q.name === p.name)?.token === p.token)
	);
	check(
		'overzicht: alleen naam, team, link en ingevuld',
		ov.every((p) => Object.keys(p).sort().join() === 'ingevuld,name,team_slug,token') &&
			ov.every((p) => p.ingevuld === false)
	);
	const rawOv = pg.sql(rpcSql('familie_form_overview', { p_game_id: gameId })).out;
	check(
		'ook de databasefunctie geeft niet meer dan die vier velden',
		(JSON.parse(rawOv) as Record<string, unknown>[]).every(
			(p) => Object.keys(p).sort().join() === 'ingevuld,name,team_slug,token'
		)
	);
	const tokenOf = (name: string) => ov.find((p) => p.name === name)!.token!;
	const [A, B, C] = ['Johan', 'Coby', 'Steyn'];

	// ── C ────────────────────────────────────────────────────────────────────
	section('C · toegang via het token');
	const fa = await openForm(db, tokenOf(A), SECRET);
	check(
		'eigen token: eigen naam, open, nog niets ingevuld',
		fa?.name === A && fa.open && !fa.complete && Object.keys(fa.answers).length === 0
	);
	check(
		'formulier-payload: alleen naam, spelnaam, open, compleet, antwoorden',
		Object.keys(fa ?? {})
			.sort()
			.join() === 'answers,complete,gameName,name,open'
	);
	const wrong = [
		'',
		'abc',
		'z'.repeat(64),
		'a'.repeat(64),
		tokenOf(A).toUpperCase(),
		tokenOf(A).slice(0, 63),
		tokenOf(A) + '0',
		tokenOf(A).slice(0, 63) + (tokenOf(A).endsWith('0') ? '1' : '0'),
		`${tokenOf(A)}' OR '1'='1`
	];
	let opened = 0;
	for (const t of wrong) if (await openForm(db, t, SECRET)) opened++;
	check(
		`foutieve tokens (${wrong.length} soorten) openen niets`,
		opened === 0,
		`${opened} geopend`
	);

	// ── D ────────────────────────────────────────────────────────────────────
	section('D · foto: verwerken en bewaren');
	const store = memoryStore();
	const original = await phonePhoto();
	const meta0 = await sharp(original).metadata();
	check(
		'testfoto heeft EXIF met GPS en een kunstenaarsnaam (3000×2000, gedraaid)',
		!!meta0.exif &&
			hasGpsPointer(meta0.exif) &&
			original.includes('GeheimeArtiest') &&
			meta0.orientation === 6
	);
	const quoteA = 'Eerst koffie, dan pas praten.';
	const sA = await saveForm(db, store, tokenOf(A), {
		text: { stopzin: `  ${quoteA}  ` },
		photos: { kinderfoto: new Uint8Array(original) }
	});
	check('opslaan met eigen token: ok en compleet', sA.ok && sA.complete, JSON.stringify(sA));
	check('één object in de bucket', store.objects.size === 1, String(store.objects.size));
	const [nameA, bytesA] = [...store.objects.entries()][0];
	check('bestandsnaam: 32 willekeurige hex + .jpg', /^[0-9a-f]{32}\.jpg$/.test(nameA), nameA);
	const personIdA = pg.sql(
		`SELECT id FROM familie_people WHERE game_id = '${gameId}' AND name = '${A}';`
	).out;
	check(
		'bestandsnaam bevat geen naam, id of token',
		![A.toLowerCase(), personIdA.replace(/-/g, ''), tokenOf(A)].some((x) =>
			nameA.includes(x.slice(0, 8))
		)
	);
	const metaA = await sharp(bytesA).metadata();
	const s = Buffer.from(bytesA).toString('latin1');
	check('opgeslagen foto: geen EXIF', metaA.exif === undefined && !s.includes('Exif\0\0'));
	check(
		'opgeslagen foto: geen GPS, geen camera, geen naam',
		!hasGpsPointer(bytesA) && !s.includes('GeheimeArtiest') && !s.includes('BotCam')
	);
	check('opgeslagen foto: geen XMP of IPTC', metaA.xmp === undefined && metaA.iptc === undefined);
	check(
		`opgeslagen foto: hooguit ${PHOTO_MAX_PX} px en rechtop gedraaid (800×1200)`,
		metaA.width === 800 && metaA.height === 1200 && metaA.format === 'jpeg' && !metaA.orientation,
		`${metaA.width}×${metaA.height}`
	);
	const dbVal = pg.sql(
		`SELECT value FROM familie_person_facts WHERE person_id = '${personIdA}' AND field = 'kinderfoto';`
	).out;
	check('in de database alleen store:<naam>', dbVal === `store:${nameA}`, dbVal);

	// Vreemd token, rommel en een te lange zin laten niets achter.
	const before = store.objects.size;
	const sBad = await saveForm(db, store, 'f'.repeat(64), {
		text: { stopzin: 'Ik ben niemand' },
		photos: { kinderfoto: new Uint8Array(original) }
	});
	check(
		'onbekend token: not_found, niets geüpload',
		!sBad.ok && sBad.reason === 'not_found' && store.objects.size === before
	);
	const sJunk = await saveForm(db, store, tokenOf(B), {
		text: { stopzin: 'Hallo' },
		photos: { kinderfoto: new TextEncoder().encode('dit is geen foto') }
	});
	check(
		'geen afbeelding: bad_photo, niets geüpload',
		!sJunk.ok && sJunk.reason === 'bad_photo' && store.objects.size === before
	);
	const sLong = await saveForm(db, store, tokenOf(B), {
		text: { stopzin: 'x'.repeat(500) },
		photos: { kinderfoto: new Uint8Array(original) }
	});
	check(
		'te lange zin: bad_input, de net geüploade foto is weer weg',
		!sLong.ok && sLong.reason === 'bad_input' && store.objects.size === before
	);
	const sMissing = await saveForm(db, store, tokenOf(C), {
		text: { stopzin: 'Alleen een zin' },
		photos: {}
	});
	check(
		'verplichte foto ontbreekt: missing, niets opgeslagen',
		!sMissing.ok && sMissing.reason === 'missing' && sMissing.field === 'kinderfoto'
	);
	check(
		`${C} staat nog op "nog niet"`,
		(await formOverview(db, gameId)).find((p) => p.name === C)?.ingevuld === false
	);

	// Vervangen: oude foto weg, nieuwe naam.
	const sA2 = await saveForm(db, store, tokenOf(A), {
		text: { stopzin: quoteA },
		photos: { kinderfoto: new Uint8Array(original) }
	});
	const nameA2 = [...store.objects.keys()].find((n) => n !== nameA);
	check(
		'foto vervangen: nieuwe willekeurige naam, de oude is uit de bucket',
		sA2.ok && store.objects.size === before && !!nameA2 && !store.objects.has(nameA)
	);
	const sA3 = await saveForm(db, store, tokenOf(A), { text: { stopzin: quoteA }, photos: {} });
	check(
		'alleen de zin opslaan: foto blijft staan',
		sA3.ok && sA3.complete && store.objects.has(nameA2!)
	);

	// ── E ────────────────────────────────────────────────────────────────────
	section('E · alleen je eigen antwoorden');
	const quoteB = 'Zullen we nog één rondje doen?';
	const sB = await saveForm(db, store, tokenOf(B), {
		text: { stopzin: quoteB },
		photos: { kinderfoto: new Uint8Array(original) }
	});
	check('B slaat op', sB.ok && sB.complete);
	const nameB = [...store.objects.keys()].find((n) => n !== nameA2)!;
	const fa2 = await openForm(db, tokenOf(A), SECRET);
	const fb2 = await openForm(db, tokenOf(B), SECRET);
	const ja = JSON.stringify(fa2);
	const jb = JSON.stringify(fb2);
	check(
		'A ziet de eigen zin en de eigen foto (ondertekende URL)',
		fa2?.answers.stopzin?.type === 'text' &&
			fa2.answers.stopzin.value === quoteA &&
			fa2.answers.kinderfoto?.type === 'photo' &&
			verifyPhotoToken(fa2.answers.kinderfoto.src.split('/').pop()!, SECRET) === nameA2
	);
	check(
		'A ziet niets van B',
		!ja.includes(quoteB) && !ja.includes(nameB.slice(0, 32)) && !ja.includes(B)
	);
	check(
		'B ziet niets van A',
		!jb.includes(quoteA) && !jb.includes(nameA2!.slice(0, 32)) && !jb.includes(A)
	);
	check(
		'B opslaan heeft A niet veranderd',
		fa2?.answers.stopzin?.type === 'text' && fa2.answers.stopzin.value === quoteA
	);
	check(
		'formulier bevat nooit "store:" (alleen ondertekende URL’s)',
		!ja.includes('store:') && !jb.includes('store:')
	);
	const ov2 = await formOverview(db, gameId);
	const jov =
		JSON.stringify(ov2) +
		rawOv +
		pg.sql(rpcSql('familie_form_overview', { p_game_id: gameId })).out;
	check(
		'spelleider-overzicht: ingevuld ja/nee klopt',
		ov2
			.filter((p) => p.ingevuld)
			.map((p) => p.name)
			.sort()
			.join() === [A, B].sort().join()
	);
	const allQuotes = [
		quoteA,
		quoteB,
		...DEV_SEED_PEOPLE.flatMap((p) => p.facts.map((f) => f.value))
	];
	check(
		'spelleider-overzicht bevat nooit een antwoord (zin, foto, store:, foto-URL)',
		!allQuotes.some((q) => jov.includes(q)) &&
			!/store:|familie\/foto|familie-placeholder|\.jpg|\.svg/.test(jov) &&
			![nameA2!, nameB].some((n) => jov.includes(n.slice(0, 32)))
	);
	const fSteyn = await openForm(db, tokenOf(C), SECRET);
	check(
		`ook voor ${C} (de spelleider): overzicht zegt alleen ingevuld ja/nee`,
		fSteyn?.name === C &&
			Object.keys(ov2.find((p) => p.name === C)!)
				.sort()
				.join() === 'ingevuld,name,team_slug,token'
	);

	// ── F ────────────────────────────────────────────────────────────────────
	section('F · ondertekende foto-URL');
	const now = Date.now();
	const url = signPhotoUrl(nameA2!, SECRET, now);
	const token = url.split('/').pop()!;
	check(
		'URL-vorm: /familie/foto/<naam>.<vervaltijd>.<handtekening>',
		/^\/familie\/foto\/[0-9a-f]{32}\.[0-9a-z]+\.[A-Za-z0-9_-]{43}$/.test(url),
		url
	);
	check(
		'URL verraadt niemand (geen naam, id of formuliertoken)',
		![A, personIdA, tokenOf(A), 'johan'].some((x) => url.toLowerCase().includes(x.toLowerCase()))
	);
	const ok = await servePhoto(token, { store, secret: SECRET, now });
	const okBytes = new Uint8Array(await ok.arrayBuffer());
	check(
		'geldig ondertekend: 200, image/jpeg, de foto, privé gecachet',
		ok.status === 200 &&
			ok.headers.get('content-type') === 'image/jpeg' &&
			Buffer.from(okBytes).equals(Buffer.from(store.objects.get(nameA2!)!)) &&
			/^private, max-age=\d+$/.test(ok.headers.get('cache-control') ?? '')
	);
	const [hex, exp, sig] = token.split('.');
	const flip = (c: string) => (c === 'A' ? 'B' : 'A');
	const forged: [string, string][] = [
		['geen handtekening', `${hex}.${exp}`],
		['handtekening verminkt', `${hex}.${exp}.${flip(sig[0])}${sig.slice(1)}`],
		['andere foto, zelfde handtekening', `${nameB.slice(0, 32)}.${exp}.${sig}`],
		[
			'langer geldig gemaakt',
			`${hex}.${(parseInt(exp, 36) + PHOTO_URL_BLOCK_MS).toString(36)}.${sig}`
		],
		[
			'ondertekend met een ander geheim',
			signPhotoUrl(nameA2!, 'ander-geheim', now).split('/').pop()!
		],
		['rommel', 'store:' + nameA2],
		['alleen de objectnaam', nameA2!]
	];
	for (const [label, t] of forged) {
		const r = await servePhoto(t, { store, secret: SECRET, now });
		const body = new Uint8Array(await r.arrayBuffer());
		check(
			`niet op te vragen: ${label} → 403, geen foto`,
			r.status === 403 && body.length < 100,
			String(r.status)
		);
	}
	const late = await servePhoto(token, {
		store,
		secret: SECRET,
		now: now + 2 * PHOTO_URL_BLOCK_MS + 1
	});
	check('verlopen (na 10 min) → 403', late.status === 403);
	const stillOk = await servePhoto(token, {
		store,
		secret: SECRET,
		now: now + PHOTO_URL_BLOCK_MS - 1
	});
	check('binnen de geldigheid (5 min later) → 200', stillOk.status === 200);
	check(
		'binnen hetzelfde blok dezelfde URL (cachebaar), daarna een nieuwe',
		signPhotoUrl(nameA2!, SECRET, Math.floor(now / PHOTO_URL_BLOCK_MS) * PHOTO_URL_BLOCK_MS) ===
			signPhotoUrl(
				nameA2!,
				SECRET,
				Math.floor(now / PHOTO_URL_BLOCK_MS) * PHOTO_URL_BLOCK_MS + PHOTO_URL_BLOCK_MS - 1
			) && url !== signPhotoUrl(nameA2!, SECRET, now + PHOTO_URL_BLOCK_MS)
	);
	const gone = signPhotoUrl(nameA, SECRET, now).split('/').pop()!;
	check(
		'geldig ondertekend maar de foto is vervangen → 404',
		(await servePhoto(gone, { store, secret: SECRET, now })).status === 404
	);

	// ── G ────────────────────────────────────────────────────────────────────
	section('G · challenges gebruiken de ingevulde feiten');
	const ctx = await loadContext(db, gameId);
	const idOf = (n: string) => ctx.people.find((p) => p.name === n)!.id;
	const factsOf = (n: string) => ctx.facts.filter((f) => f.person_id === idOf(n));
	check(
		`${A}: alleen de ingevulde foto en zin, geen PLACEHOLDER`,
		factsOf(A).length === 2 &&
			factsOf(A).every((f) => !f.is_placeholder) &&
			factsOf(A).some((f) => f.value === `store:${nameA2}`) &&
			factsOf(A).some((f) => f.value === quoteA)
	);
	check(
		'wie niet heeft ingevuld valt terug op de PLACEHOLDER-seed',
		ctx.people
			.filter((p) => ![A, B].includes(p.name))
			.every((p) => {
				const fs = ctx.facts.filter((f) => f.person_id === p.id);
				return fs.length === 3 && fs.every((f) => f.is_placeholder);
			})
	);
	check(
		'effectiveFacts: per soort, ingevuld gaat voor PLACEHOLDER',
		effectiveFacts([
			{ id: '1', person_id: 'p', kind: 'photo', value: '/x.svg', is_placeholder: true },
			{ id: '2', person_id: 'p', kind: 'quote', value: 'ph', is_placeholder: true },
			{ id: '3', person_id: 'p', kind: 'quote', value: 'echt', is_placeholder: false }
		])
			.map((f) => f.id)
			.join() === '1,3'
	);
	check(
		'het register: velden kinderfoto (foto) en stopzin (zin), beide verplicht',
		FORM_FIELDS.map((f) => `${f.key}:${f.factKind}`).join() === 'kinderfoto:photo,stopzin:quote' &&
			REQUIRED_FIELDS.join() === 'kinderfoto,stopzin'
	);

	// Formulieren sluiten = het spel starten.
	const st = await startGame(db, gameId);
	check('formulieren sluiten (spel start)', st.ok);
	const sClosed = await saveForm(db, store, tokenOf(A), {
		text: { stopzin: 'Te laat' },
		photos: { kinderfoto: new Uint8Array(original) }
	});
	check(
		'na de start: aanpassen geweigerd (forms_closed), niets geüpload',
		!sClosed.ok && sClosed.reason === 'forms_closed' && store.objects.size === 2
	);
	const raceDirect = pg.sql(
		`SELECT public.familie_invite_save('${tokenOf(A)}', '[{"field":"stopzin","kind":"quote","value":"Via de database"}]'::jsonb, '["stopzin"]'::jsonb)::text;`,
		'service_role'
	).out;
	check(
		'ook rechtstreeks in de database: forms_closed',
		JSON.parse(raceDirect).reason === 'forms_closed'
	);
	const faClosed = await openForm(db, tokenOf(A), SECRET);
	check(
		'na de start: eigen antwoorden nog te zien, formulier dicht',
		faClosed?.open === false &&
			faClosed.answers.stopzin?.type === 'text' &&
			faClosed.answers.stopzin.value === quoteA
	);
	const reseed = await seedDevPeople(db, gameId);
	check(
		'familie opnieuw inladen na invullen: geweigerd',
		!reseed.ok && reseed.reason === 'people_locked'
	);

	// Speel "Wie is dit?" tot de foto van A voorbijkomt.
	const ref = async (): Promise<TurnRef> => {
		const s = (await loadConsoleState(db, gameId))!;
		return { gameId, teamId: s.game.current_team_id!, expectedTurn: s.game.turn_number };
	};
	let found: ChallengeRun | null = null;
	for (let i = 0; i < 12 && !found; i++) {
		const r = await ref();
		await claimTurn(db, r);
		const stc = await startChallenge(db, r, { types: [wieIsDit] });
		const run = JSON.parse(
			pg.sql(
				`SELECT to_jsonb(r)::text FROM familie_challenge_runs r WHERE id = '${stc.ok ? stc.runId : ''}';`
			).out
		) as ChallengeRun;
		const items = run.items as StoredItem<{ subject_id: string }>[];
		if (items.some((it) => it.display.value === `store:${nameA2}`)) {
			found = run;
			break;
		}
		await submitChallenge(
			db,
			gameId,
			run.id,
			items.map(() => null)
		);
		await ackChallenge(db, gameId, run.id);
		await endTurn(db, r);
	}
	check(`de ingevulde foto van ${A} komt in een challenge`, !!found);
	if (found) {
		const view = signChallengeView(await consoleChallenge(db, gameId), SECRET, now);
		const jv = JSON.stringify(view);
		const photoItems = view?.phase === 'play' ? view.items.filter((it) => it.kind === 'photo') : [];
		const signed = photoItems.find((it) => it.value.startsWith('/familie/foto/'));
		check(
			'console: de foto als ondertekende URL, nooit store:',
			!!signed &&
				!jv.includes('store:') &&
				verifyPhotoToken(signed.value.split('/').pop()!, SECRET, now) === nameA2
		);
		const tvRaw = JSON.parse(
			pg.sql(rpcSql('familie_tv_challenge', { p_game_id: gameId }), 'anon').out
		);
		const tvItems = signItems(tvRaw.items as { kind: string; value: string }[], SECRET, now);
		const jtv = JSON.stringify(tvItems);
		check(
			'TV: na ondertekenen ook alleen /familie/foto/…; geen naam van wie erop staat',
			!jtv.includes('store:') &&
				jtv.includes('/familie/foto/') &&
				!jtv.includes(A) &&
				!jtv.includes(personIdA)
		);
		check(
			'de ruwe TV-waarde (anon) is alleen de willekeurige naam: niets af te leiden',
			(tvRaw.items as { value: string }[]).some((it) => objectNameOf(it.value) === nameA2) &&
				!JSON.stringify(tvRaw).includes(A)
		);
	}
}

main()
	.then(() => {
		const failed = checks.filter((c) => !c.pass);
		console.log(`\n${checks.length - failed.length}/${checks.length} controles geslaagd`);
		if (failed.length) {
			console.log('MISLUKT:');
			for (const f of failed) console.log(`  ✗ ${f.name}  ${f.detail}`);
			process.exit(1);
		}
		process.exit(0);
	})
	.catch((e) => {
		console.error(e);
		process.exit(1);
	});
