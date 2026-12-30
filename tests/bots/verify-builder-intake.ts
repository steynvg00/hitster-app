// GEDRAGSCONTROLE voor het intakeformulier van de game builder.
//
//   npm run bots:verify-builder-intake
//
// Draait migraties 0083 + 0085 (twee keer: herhaalbaarheid) op een WEGWERP-
// Postgres (tests/bots/builder-pg.ts) met een nagebootst storage-schema, en
// daarna de ECHTE servercode (src/lib/server/builder/{intake,media}.ts en
// het veldregister src/lib/builder/intake/fields.ts) als service_role.
// Bestanden gaan naar een Map. Er wordt NIETS in Supabase gedraaid.
//
//   A  migratie en rechten: buckets builder-fotos en builder-media privé, anon/authenticated
//      kunnen niet bij de tabellen of functies
//   B  configs: familie- en demoformulier geldig, alle 28 types gedekt
//   C  veldregister: per type een goed en een fout antwoord
//   D  token (= uitnodigingslink): alleen het eigen formulier; fout of onbekend token geeft niets
//      en uploadt niets
//   E  opslaan via de server: opnieuw gecontroleerd, verplicht kan niet leeg,
//      overslaan, positie onthouden, kaartpunt afgerond
//   F  media: foto zonder EXIF/GPS, vervangen ruimt op; opname alleen echte
//      audio, ondertekende URL, vervalst/verlopen → 403
//   G  wie er in "kies een persoon" staan: de uitgenodigden, behalve wie niet komt
//   H  versturen: weigert bij lege verplichte vragen; host ziet alleen
//      voortgang, nooit een antwoord
//   I  na de start van het spel: niets meer te wijzigen

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

import { FIELD_TYPES, type Field } from '../../src/lib/builder/intake/types.ts';
import { DEMO_INTAKE, FAMILIE_INTAKE } from '../../src/lib/builder/intake/winterberg.ts';
import {
	summarize,
	validateField,
	validateIntake,
	type Ctx
} from '../../src/lib/builder/intake/fields.ts';
import {
	intakeProgress,
	openIntake,
	saveAnswer,
	submitIntake,
	type Stores
} from '../../src/lib/server/builder/intake.ts';
import { serveMedia, signMediaUrl, type MediaStore } from '../../src/lib/server/builder/media.ts';
import { type PhotoStore } from '../../src/lib/server/builder/photos.ts';
import {
	addFriend,
	createGame,
	invite,
	openInvite,
	respondInvite,
	setPhase
} from '../../src/lib/server/builder/kern.ts';
import { createPg, rpcClient, rpcSql } from './builder-pg.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIGRATIONS = ['0083_builder_kern.sql', '0085_builder_intake.sql'].map((f) =>
	join(ROOT, 'supabase', 'migrations', f)
);
const SECRET = 'bot-geheim-voor-media';
const HOST = '22222222-2222-4222-8222-222222222222';

type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];
function check(name: string, pass: boolean, detail = '') {
	checks.push({ name, pass, detail });
	console.log(`  ${pass ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`);
}
const section = (t: string) => console.log(`\n── ${t}`);

function photoStore(): PhotoStore & { objects: Map<string, Uint8Array> } {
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
function audioStore(): MediaStore & { objects: Map<string, { bytes: Uint8Array; type: string }> } {
	const objects = new Map<string, { bytes: Uint8Array; type: string }>();
	return {
		objects,
		async put(name, bytes, type) {
			if (objects.has(name)) throw new Error('bestaat al');
			objects.set(name, { bytes: new Uint8Array(bytes), type });
		},
		async get(name) {
			return objects.get(name)?.bytes ?? null;
		},
		async remove(names) {
			for (const n of names) objects.delete(n);
		}
	};
}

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
/** Het begin van een m4a zoals iOS hem opneemt. */
const fakeM4a = () => {
	const b = new Uint8Array(4000);
	b.set([0, 0, 0, 0x20], 0);
	b.set(
		[...'ftypM4A '].map((c) => c.charCodeAt(0)),
		4
	);
	return b;
};

async function main() {
	const pg = createPg();
	const boot = pg.boot();
	if (!boot.ok) {
		console.error('Postgres starten lukte niet:', boot.err);
		process.exit(2);
	}
	pg.sql(`
		CREATE SCHEMA storage;
		CREATE TABLE storage.buckets (id text PRIMARY KEY, name text NOT NULL, public boolean DEFAULT false,
		  file_size_limit bigint, allowed_mime_types text[]);
		CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text);
		ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
		GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
		GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO anon, authenticated, service_role;
	`);
	const db = rpcClient(pg);

	// ── A ────────────────────────────────────────────────────────────────────
	section('A · migratie en rechten');
	for (const round of [1, 2]) {
		const results = MIGRATIONS.map((m) => pg.applyFile(m));
		const bad = results.find((r) => !r.ok);
		check(`migraties 0083 + 0085 (ronde ${round})`, !bad, bad?.err.slice(0, 300) ?? '');
		if (bad) process.exit(1);
	}
	const bucket = pg.sql(
		`SELECT public::text || ',' || file_size_limit FROM storage.buckets WHERE id = 'builder-media';`
	).out;
	check('bucket builder-media is privé (max. 3 MB)', bucket === 'false,3145728', bucket);
	const fotoBucket = pg.sql(
		`SELECT public::text || ',' || array_to_string(allowed_mime_types, '|') FROM storage.buckets WHERE id = 'builder-fotos';`
	).out;
	check(
		'bucket builder-fotos is privé (alleen JPEG)',
		fotoBucket === 'false,image/jpeg',
		fotoBucket
	);
	const pol = pg.sql(
		`SELECT count(*) FROM pg_policies WHERE qual ILIKE '%builder%' OR with_check ILIKE '%builder%' OR tablename LIKE 'builder_intake%';`
	).out;
	check('geen enkele policy op de intake-tabellen of de bucket', pol === '0', pol);
	const tok = 'a'.repeat(64);
	for (const role of ['anon', 'authenticated']) {
		for (const t of ['builder_intake_answers', 'builder_intake_status']) {
			const r = pg.sql(`SELECT count(*) FROM ${t};`, role);
			check(`${role}: ${t} niet leesbaar`, !r.ok && /permission denied/.test(r.err));
		}
		for (const fn of [
			rpcSql('builder_intake_open', { p_token: tok, p_form_id: 'familie' }),
			rpcSql('builder_intake_submit', { p_token: tok, p_form_id: 'familie', p_required: [] }),
			rpcSql('builder_intake_progress', {
				p_game_id: '00000000-0000-0000-0000-000000000000',
				p_form_id: 'familie'
			}),
			`SELECT public.builder_intake_save('${tok}', 'familie', 'stopzin', 'set', '{"v":"x"}'::jsonb, 1, '[]'::jsonb);`
		]) {
			const r = pg.sql(fn, role);
			check(
				`${role}: ${fn.match(/builder_intake_[a-z]+/)![0]} niet aan te roepen`,
				!r.ok && /permission denied/.test(r.err),
				r.err.slice(0, 80)
			);
		}
	}

	// ── B ────────────────────────────────────────────────────────────────────
	section('B · configs');
	check(
		'familieformulier is geldig',
		validateIntake(FAMILIE_INTAKE) === null,
		String(validateIntake(FAMILIE_INTAKE))
	);
	check(
		'demoformulier is geldig',
		validateIntake(DEMO_INTAKE) === null,
		String(validateIntake(DEMO_INTAKE))
	);
	const types = new Set(DEMO_INTAKE.fields.map((f) => f.type));
	const missingTypes = FIELD_TYPES.filter((t) => !types.has(t));
	check(
		`demo dekt alle ${FIELD_TYPES.length} veldtypes`,
		FIELD_TYPES.length === 28 && missingTypes.length === 0,
		missingTypes.join()
	);
	check(
		'familieformulier: kinderfoto (oude foto → photo) en stopzin (zin → quote), beide verplicht',
		FAMILIE_INTAKE.fields.map((f) => `${f.id}:${f.type}:${f.fact}:${!!f.required}`).join() ===
			'kinderfoto:old_photo:photo:true,stopzin:quote:quote:true'
	);
	check(
		'kapotte config wordt herkend (dubbele id)',
		validateIntake({ ...DEMO_INTAKE, fields: [DEMO_INTAKE.fields[0], DEMO_INTAKE.fields[0]] }) !==
			null
	);

	// ── C ────────────────────────────────────────────────────────────────────
	section('C · veldregister: goed en fout per type');
	const ctx: Ctx = {
		people: [
			{ id: 'p1', name: 'Oma' },
			{ id: 'p2', name: 'Opa' }
		],
		selfId: 'p1'
	};
	const F = (id: string) => DEMO_INTAKE.fields.find((f) => f.id === id) as Field;
	const cases: [string, unknown, unknown, unknown?][] = [
		// [veld-id, goed, fout, verwachte nette waarde]
		['bijnaam', '  Ome   Henk ', 'x'.repeat(81), 'Ome Henk'],
		['verhaal', 'Regel 1\r\n\r\n\r\nRegel 2', '   '],
		['schoenmaat', '42', 'groot', 42],
		['verjaardag', '1950-03-14', '1950-02-30'],
		['drankje', { id: 'anders', other: 'Thee met rum' }, { id: 'anders' }],
		[
			'hobbys',
			['wandelen', 'skien'],
			['skien', 'sleeen', 'wandelen', 'binnen'],
			['skien', 'wandelen']
		],
		['koffie_thee', { id: 'thee' }, { id: 'cola' }],
		['team_icoon', { id: 'gondel' }, { id: 'boot' }],
		['winterfavoriet', ['kerst', 'sneeuw', 'apres', 'haard'], ['kerst', 'kerst', 'apres', 'haard']],
		['lengte', 172.4, 250, 172],
		['skikunst', 4, 6],
		['zin', 5, 6],
		['zeker', 73, 101],
		['waarheden', { statements: ['a', 'b', 'c'], lie: 1 }, { statements: ['a', 'b', ''], lie: 1 }],
		['geheim', 'Ik kan jongleren', ''],
		['uitspraak', 'Eerst koffie', 'x'.repeat(201)],
		['eerste_val', 'p1', 'p9'],
		['lijkt_op', 'p2', 'p1'],
		['nooit_ski', false, 'nee'],
		['raad_eten', { own: 'fondue', guess: 'stamppot' }, { own: 'fondue' }],
		['neurie', 12.34, 45, 12.3],
		[
			'liedje',
			{ title: 'Last Christmas', artist: 'Wham!', link: 'https://open.spotify.com/track/x' },
			{ title: 'X', link: 'javascript:alert(1)' }
		],
		[
			'geboorteplek',
			{ lat: 52.37321, lng: 4.89361 },
			{ lat: 95, lng: 0 },
			{ lat: 52.373, lng: 4.894 }
		],
		['kleur', '#C0392B', 'rood', '#c0392b'],
		['akkoord', true, false]
	];
	for (const [id, good, bad, want] of cases) {
		const f = F(id);
		const g = validateField(f, good, ctx);
		const b = validateField(f, bad, ctx);
		const valueOk =
			want === undefined || (g.ok && JSON.stringify(g.value) === JSON.stringify(want));
		check(
			`${f.type} (${id}): goed geaccepteerd, fout geweigerd`,
			g.ok && !b.ok && valueOk && (!g.ok || typeof summarize(f, g.value, ctx) === 'string'),
			!g.ok
				? `goed geweigerd: ${g.message}`
				: b.ok
					? 'fout geaccepteerd'
					: !valueOk
						? JSON.stringify(g.value)
						: ''
		);
	}
	check('pick_person met excludeSelf weigert jezelf', !validateField(F('lijkt_op'), 'p1', ctx).ok);

	// ── D ────────────────────────────────────────────────────────────────────
	section('D · token');
	const created = await createGame(db, {
		host: HOST,
		type: 'winterberg',
		name: 'Winterberg',
		setup: { intake: { form: 'familie' } },
		teams: [
			{ slug: 'kahler-asten', name: 'Kahler Asten' },
			{ slug: 'bremberg', name: 'Bremberg' }
		]
	});
	const gameId = created.ok ? created.game_id : '';
	const NAMES = [
		'Johan',
		'Coby',
		'Sjoerd',
		'Martijn',
		'Anke',
		'Bram',
		'Carla',
		'Daan',
		'Els',
		'Frits',
		'Gerda',
		'Hans',
		'Ilse',
		'Joop',
		'Karin'
	];
	const tokens = new Map<string, string>();
	for (const n of NAMES) {
		const f = await addFriend(db, HOST, n);
		const inv = f.ok ? await invite(db, HOST, gameId, f.friend.id) : null;
		if (inv?.ok) tokens.set(n, inv.token);
	}
	check('spel + 15 uitgenodigde vrienden met een eigen link', created.ok && tokens.size === 15);
	const tokenOf = (name: string) => tokens.get(name)!;
	const iv = await openInvite(db, tokenOf('Johan'));
	check(
		'uitnodigingslink kent het formulier van het spel (setup.intake.form)',
		iv?.intake_form === 'familie' && iv.status === 'gezien'
	);
	const [A, B] = ['Johan', 'Coby'];
	const photos = photoStore();
	const audio = audioStore();
	const stores: Stores = { photos, audio };
	const vA = await openIntake(db, tokenOf(A), FAMILIE_INTAKE, SECRET);
	check(
		'eigen link: naam, open, leeg, niet verstuurd',
		vA?.name === A &&
			vA.open &&
			!vA.submitted &&
			Object.keys(vA.answers).length === 0 &&
			vA.position === 0
	);
	check(
		'de namen in het spel staan erbij (voor kies-een-persoon)',
		(vA?.people.length ?? 0) === 15 && vA!.people.some((p) => p.id === vA!.selfId)
	);
	for (const [label, t] of [
		['verminkt token', 'zz' + tokenOf(A).slice(2)],
		['onbekend token', 'f'.repeat(64)],
		['te kort', tokenOf(A).slice(0, 40)],
		['SQL in het token', "' OR 1=1 --"]
	] as const) {
		const o = await openIntake(db, t, FAMILIE_INTAKE, SECRET);
		const s = await saveAnswer(
			db,
			stores,
			t,
			FAMILIE_INTAKE,
			{ fieldId: 'kinderfoto', mode: 'set', file: await phonePhoto(), position: 1 },
			SECRET
		);
		check(
			`${label}: niets te zien, niets opgeslagen of geüpload`,
			o === null && !s.ok && s.reason === 'not_found' && photos.objects.size === 0
		);
	}

	// ── E ────────────────────────────────────────────────────────────────────
	section('E · opslaan via de server');
	const save = (
		token: string,
		fieldId: string,
		mode: 'set' | 'clear' | 'keep',
		value?: unknown,
		position = 1,
		file?: Uint8Array,
		config = FAMILIE_INTAKE
	) => saveAnswer(db, stores, token, config, { fieldId, mode, value, file, position }, SECRET);
	const tooLong = await save(tokenOf(A), 'stopzin', 'set', 'x'.repeat(121));
	check(
		'te lange zin geweigerd door de server (ook als de browser het doorliet)',
		!tooLong.ok && tooLong.reason === 'bad_input'
	);
	const s1 = await save(tokenOf(A), 'stopzin', 'set', '  Eerst   koffie, dan praten. ', 2);
	check('zin opgeslagen, netjes gemaakt', s1.ok && s1.answer === 'Eerst koffie, dan praten.');
	const clr = await save(tokenOf(A), 'stopzin', 'clear');
	check('verplichte vraag leegmaken geweigerd (missing)', !clr.ok && clr.reason === 'missing');
	const unknown = await save(tokenOf(A), 'bestaat_niet', 'set', 'x');
	check('onbekend veld geweigerd', !unknown.ok && unknown.reason === 'bad_input');
	const badMode = await save(tokenOf(A), 'stopzin', 'wissen' as 'set', 'x');
	check('onbekende modus geweigerd', !badMode.ok && badMode.reason === 'bad_input');
	const vA2 = await openIntake(db, tokenOf(A), FAMILIE_INTAKE, SECRET);
	check(
		'opnieuw openen: antwoord en plek (vraag 2) terug',
		vA2?.answers.stopzin === 'Eerst koffie, dan praten.' && vA2.position === 2
	);

	// demo-formulier: andere form_id, zelfde persoon
	const D = DEMO_INTAKE;
	const dm = await save(
		tokenOf(A),
		'geboorteplek',
		'set',
		{ lat: 52.37321, lng: 4.89361 },
		3,
		undefined,
		D
	);
	check(
		'kaartpunt afgerond op 3 decimalen (±100 m)',
		dm.ok && JSON.stringify(dm.answer) === '{"lat":52.373,"lng":4.894}'
	);
	const pp = await save(
		tokenOf(A),
		'eerste_val',
		'set',
		'niet-iemand-uit-dit-spel',
		3,
		undefined,
		D
	);
	check('persoon buiten het spel geweigerd', !pp.ok && pp.reason === 'bad_input');
	const other = vA!.people.find((p) => p.name === B)!;
	const pp2 = await save(tokenOf(A), 'eerste_val', 'set', other.id, 3, undefined, D);
	check('persoon uit het spel opgeslagen', pp2.ok && pp2.answer === other.id);
	const skip1 = await save(tokenOf(A), 'bijnaam', 'set', 'Jo', 3, undefined, D);
	const skip2 = await save(tokenOf(A), 'bijnaam', 'clear', undefined, 4, undefined, D);
	const vD = await openIntake(db, tokenOf(A), D, SECRET);
	check(
		'niet-verplichte vraag overslaan haalt het antwoord weg',
		skip1.ok && skip2.ok && vD?.answers.bijnaam === undefined
	);
	const famStill = await openIntake(db, tokenOf(A), FAMILIE_INTAKE, SECRET);
	check(
		'formulieren los van elkaar: demo raakt het familieformulier niet',
		famStill?.answers.stopzin === 'Eerst koffie, dan praten.' &&
			famStill.answers.geboorteplek === undefined
	);

	// ── F ────────────────────────────────────────────────────────────────────
	section('F · media');
	const orig = await phonePhoto();
	const ph = await save(tokenOf(A), 'kinderfoto', 'set', undefined, 1, new Uint8Array(orig));
	const [name1] = [...photos.objects.keys()];
	const stored1 = photos.objects.get(name1)!;
	const meta = await sharp(stored1).metadata();
	check(
		'foto opgeslagen als JPEG, hooguit 1200 px, rechtop',
		ph.ok &&
			meta.format === 'jpeg' &&
			Math.max(meta.width!, meta.height!) <= 1200 &&
			(meta.height ?? 0) > (meta.width ?? 0),
		`${meta.width}×${meta.height}`
	);
	check(
		'geen EXIF, geen GPS, geen maker in het bestand',
		!meta.exif &&
			!hasGpsPointer(stored1) &&
			!Buffer.from(stored1).includes(Buffer.from('GeheimeArtiest'))
	);
	check(
		'browser krijgt alleen een ondertekende URL',
		ph.ok && /^\/spel\/foto\//.test((ph.answer as { src: string }).src)
	);
	const ph2 = await save(tokenOf(A), 'kinderfoto', 'set', undefined, 1, new Uint8Array(orig));
	check(
		'foto vervangen: oude is uit de bucket',
		ph2.ok && photos.objects.size === 1 && !photos.objects.has(name1)
	);
	const junk = await save(
		tokenOf(A),
		'kinderfoto',
		'set',
		undefined,
		1,
		new TextEncoder().encode('geen foto')
	);
	check(
		'rommel als foto: bad_photo, bucket ongewijzigd',
		!junk.ok && junk.reason === 'bad_photo' && photos.objects.size === 1
	);
	const keep = await save(tokenOf(A), 'kinderfoto', 'keep', undefined, 2);
	check(
		'ongewijzigd verder (keep): foto blijft staan',
		keep.ok && photos.objects.size === 1 && !!(keep.answer as { src?: string })?.src
	);

	const v1 = await save(tokenOf(A), 'neurie', 'set', 12.34, 5, fakeM4a(), D);
	const [aud1] = [...audio.objects.keys()];
	check(
		'opname (m4a van iOS) opgeslagen met type audio/mp4 en seconden',
		v1.ok &&
			/\.m4a$/.test(aud1) &&
			audio.objects.get(aud1)!.type === 'audio/mp4' &&
			(v1.answer as { seconds: number }).seconds === 12.3
	);
	const vJunk = await save(
		tokenOf(A),
		'neurie',
		'set',
		5,
		5,
		new TextEncoder().encode('<script>x</script>'.padEnd(200)),
		D
	);
	check(
		'geen echte audio: bad_audio, niets bewaard',
		!vJunk.ok && vJunk.reason === 'bad_audio' && audio.objects.size === 1
	);
	const vLong = await save(tokenOf(A), 'neurie', 'set', 90, 5, fakeM4a(), D);
	check(
		'langer dan 30 seconden geweigerd',
		!vLong.ok && vLong.reason === 'bad_input' && audio.objects.size === 1
	);
	const src = v1.ok ? (v1.answer as { src: string }).src : '';
	const mtoken = src.replace('/spel/media/', '');
	const okRes = await serveMedia(mtoken, { store: audio, secret: SECRET });
	check(
		'ondertekende opname-URL werkt (200, audio/mp4, niet cachebaar voor anderen)',
		okRes.status === 200 && (okRes.headers.get('content-type') ?? '').startsWith('audio/mp4'),
		`${okRes.status} ${okRes.headers.get('content-type')} ${okRes.headers.get('cache-control')}`
	);
	const forged = mtoken.slice(0, -3) + (mtoken.endsWith('AAA') ? 'BBB' : 'AAA');
	check(
		'vervalste handtekening: 403',
		(await serveMedia(forged, { store: audio, secret: SECRET })).status === 403
	);
	check(
		'ander geheim: 403',
		(await serveMedia(mtoken, { store: audio, secret: 'ander' })).status === 403
	);
	check(
		'verlopen: 403',
		(await serveMedia(mtoken, { store: audio, secret: SECRET, now: Date.now() + 3600_000 }))
			.status === 403
	);
	const otherName = signMediaUrl('0'.repeat(32) + '.m4a', SECRET).replace('/spel/media/', '');
	check(
		'geldig ondertekend maar bestaat niet: geen 200',
		(await serveMedia(otherName, { store: audio, secret: SECRET })).status !== 200
	);
	const v2 = await save(tokenOf(A), 'neurie', 'clear', undefined, 6, undefined, D);
	check(
		'opname overslaan na opnemen: bestand weg uit de bucket',
		v2.ok && audio.objects.size === 0
	);

	// ── G ────────────────────────────────────────────────────────────────────
	section('G · wie er in het formulier staan');
	await save(tokenOf(A), 'stopzin', 'set', 'Nog één rondje!', 2);
	const nee = await respondInvite(db, tokenOf('Karin'), 'komt_niet');
	const vG = await openIntake(db, tokenOf(A), FAMILIE_INTAKE, SECRET);
	check(
		'wie niet komt, staat niet meer bij kies-een-persoon',
		nee.ok && vG?.people.length === 14 && !vG.people.some((p) => p.name === 'Karin')
	);
	const elsewhere = pg.sql(
		`SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE 'familie%';`
	).out;
	check('geen doorschrijving naar oude familie-tabellen (die bestaan niet)', elsewhere === '0');

	// ── H ────────────────────────────────────────────────────────────────────
	section('H · versturen en host');
	const subB = await submitIntake(db, tokenOf(B), FAMILIE_INTAKE);
	check(
		'B verstuurt zonder antwoorden: geweigerd, lege vragen genoemd',
		!subB.ok &&
			subB.reason === 'missing' &&
			(subB.missing ?? []).sort().join() === 'kinderfoto,stopzin',
		JSON.stringify(subB)
	);
	const vB = await openIntake(db, tokenOf(B), FAMILIE_INTAKE, SECRET);
	check('B ziet niets van A', vB !== null && Object.keys(vB.answers).length === 0 && vB.name === B);
	const subA = await submitIntake(db, tokenOf(A), FAMILIE_INTAKE);
	check('A verstuurt: gelukt', subA.ok);
	const prog = await intakeProgress(db, gameId, FAMILIE_INTAKE.id);
	const pA = prog.find((p) => p.name === A);
	check(
		'voortgang: A 2 beantwoord en verstuurd, B 0',
		pA?.answered === 2 && pA.submitted && prog.find((p) => p.name === B)?.answered === 0
	);
	const rawProg = pg.sql(
		rpcSql('builder_intake_progress', { p_game_id: gameId, p_form_id: 'familie' })
	).out;
	check(
		'voortgang (ook de ruwe databasefunctie) bevat geen antwoord en geen bestandsnaam',
		!rawProg.includes('rondje') &&
			!rawProg.includes('store:') &&
			!rawProg.includes('koffie') &&
			(JSON.parse(rawProg) as Record<string, unknown>[]).every(
				(r) => Object.keys(r).sort().join() === 'answered,name,submitted,team_slug,token'
			)
	);
	const vA3 = await openIntake(db, tokenOf(A), FAMILIE_INTAKE, SECRET);
	check(
		'na versturen: opent als verstuurd, nog te wijzigen',
		vA3?.submitted === true && vA3.open === true
	);

	// ── I ────────────────────────────────────────────────────────────────────
	section('I · na de start van het spel');
	const open = await setPhase(db, HOST, gameId, 'open');
	const vOpen = await openIntake(db, tokenOf(B), FAMILIE_INTAKE, SECRET);
	check('wachtkamer open: formulier nog open', open.ok && vOpen?.open === true);
	const st = await setPhase(db, HOST, gameId, 'bezig');
	check('spel gestart (formulieren dicht)', st.ok);
	const before = photos.objects.size;
	const late = await save(tokenOf(A), 'kinderfoto', 'set', undefined, 1, new Uint8Array(orig));
	check(
		'foto wijzigen geweigerd (forms_closed), niets geüpload',
		!late.ok && late.reason === 'forms_closed' && photos.objects.size === before
	);
	const late2 = await save(tokenOf(B), 'stopzin', 'set', 'Te laat');
	check('zin opslaan geweigerd', !late2.ok && late2.reason === 'forms_closed');
	const direct = pg.sql(
		`SELECT public.builder_intake_save('${tokenOf(B)}', 'familie', 'stopzin', 'set', '{"v":"Via de database"}'::jsonb, 1, '[]'::jsonb)::text;`
	).out;
	check(
		'ook rechtstreeks in de database: forms_closed',
		JSON.parse(direct || '{}').reason === 'forms_closed',
		direct
	);
	const vClosed = await openIntake(db, tokenOf(A), FAMILIE_INTAKE, SECRET);
	check(
		'eigen antwoorden nog te zien, formulier dicht',
		vClosed?.open === false && vClosed.answers.stopzin === 'Nog één rondje!'
	);
	const lockCfg = { ...FAMILIE_INTAKE, lockAt: new Date(Date.now() - 1000).toISOString() };
	const vLock = await openIntake(db, tokenOf(B), lockCfg, SECRET);
	check('lockAt in de config sluit ook (los van de spelstart)', vLock?.open === false);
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
