// BIJSTUREN TIJDENS EEN LOPEND SPEL, met echte schermen naast elkaar.
//
//   npm run bots:verify-bijsturen
//
// verify-host-tools.ts bewijst dat de vier ingrepen de goede rijen schrijven.
// Dat was in augustus ook al groen, en toch haperde het op de avond zelf: de
// fouten zaten niet in wat er geschreven werd maar in wat de ANDERE schermen
// ermee deden (een herladen telefoon, een slapende iPad, een telefoon die na een
// reset nog openstond). Daarom draait dit bestand twee telefoons en twee
// host-schermen tegen een echte database met echte realtime.
//
// Vereist: `npm run dev` tegen een LOKALE Supabase met alle migraties. Het
// script wist en vult speltabellen en weigert daarom elke andere database.

import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const env = Object.fromEntries(
	readFileSync('.env', 'utf8')
		.split('\n')
		.filter((r) => r.includes('=') && !r.startsWith('#'))
		.map((r) => [r.slice(0, r.indexOf('=')), r.slice(r.indexOf('=') + 1).trim()])
);
const BASE = process.env.BOT_BASE_URL ?? 'http://localhost:5173';
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(env.PUBLIC_SUPABASE_URL + '/')) {
	console.error('Dit script wist speltabellen en draait alleen tegen een lokale Supabase.');
	process.exit(1);
}
const db = createClient(env.PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

const uitslag: Array<{ naam: string; goed: boolean }> = [];
function toets(naam: string, goed: boolean, detail = '') {
	uitslag.push({ naam, goed });
	console.log(`  ${goed ? '✓' : '✗'} ${naam}${detail ? `  (${detail})` : ''}`);
}
const wacht = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function totdat(f: () => Promise<boolean>, ms = 6000): Promise<boolean> {
	const eind = Date.now() + ms;
	while (Date.now() < eind) {
		if (await f().catch(() => false)) return true;
		await wacht(150);
	}
	return false;
}
async function moet<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
	const { data, error } = await p;
	if (error) throw new Error(error.message);
	return data;
}

// ─── Wereld ──────────────────────────────────────────────────────────────────
type Wereld = { setId: string; ch: string[]; blauw: string; geel: string; speler: string };

async function bouwWereld(): Promise<Wereld> {
	const niets = '00000000-0000-0000-0000-000000000000';
	for (const t of ['activity_log', 'team_effects', 'team_powerups', 'submissions'])
		await moet(db.from(t).delete().neq('id', niets).select('id'));
	for (const t of ['challenge_attempts', 'players', 'set_challenges', 'game_sets', 'challenges'])
		await moet(db.from(t).delete().neq('id', niets).select('id'));
	await moet(db.from('teams').update({ score: 0, current_streak: 0 }).neq('id', niets).select());

	const teams = await moet(db.from('teams').select('id, color'));
	const id = (kleur: string) => teams!.find((t) => t.color === kleur)!.id as string;
	const track = await moet(
		db
			.from('tracks')
			.insert({ artist: 'Testartiest', title: 'Testtitel', year: 2010 })
			.select()
			.single()
	);
	const ch: string[] = [];
	for (const titel of ['Alfa', 'Bravo']) {
		const c = await moet(
			db
				.from('challenges')
				.insert({
					variant: 'standard',
					title: titel,
					timer_seconds: 100,
					status: 'active',
					is_active: true
				})
				.select()
				.single()
		);
		const tab = await moet(
			db.from('challenge_tabs').insert({ challenge_id: c.id, position: 0 }).select().single()
		);
		await moet(
			db
				.from('challenge_tab_source_tracks')
				.insert({ tab_id: tab.id, track_id: track.id, sort_order: 0 })
				.select()
		);
		ch.push(c.id);
	}
	const set = await moet(
		db
			.from('game_sets')
			.insert({
				name: 'Bijstuurtest',
				status: 'active',
				play_state: 'playing',
				team_count: 2,
				started_at: new Date().toISOString(),
				powerups_enabled: false
			})
			.select()
			.single()
	);
	for (const [i, c] of ch.entries())
		await moet(
			db.from('set_challenges').insert({ set_id: set.id, challenge_id: c, position: i }).select()
		);
	const spelers = await moet(
		db
			.from('players')
			.insert(
				['blue', 'yellow'].map((k) => ({
					name: k,
					display_name: k,
					set_id: set.id,
					team_id: id(k),
					session_expires_at: new Date(Date.now() + 864e5).toISOString()
				}))
			)
			.select()
	);
	return { setId: set.id, ch, blauw: id('blue'), geel: id('yellow'), speler: spelers![0].id };
}

const teken = (v: string) =>
	`${v}.${createHmac('sha256', env.COOKIE_SECRET).update(v).digest('base64url')}`;

/**
 * Een toestel dat in slaap kan vallen: geen netwerk, en de live-verbinding valt
 * echt weg. setOffline alleen is niet genoeg, want een open websocket overleeft
 * dat in Chromium en levert de gemiste berichten alsnog af.
 */
const kabels = new WeakMap<BrowserContext, { dicht: boolean; knip: Array<() => void> }>();
async function metKabel(ctx: BrowserContext) {
	const k = { dicht: false, knip: [] as Array<() => void> };
	kabels.set(ctx, k);
	await ctx.routeWebSocket(/realtime/, (ws) => {
		if (k.dicht) return void ws.close();
		ws.connectToServer();
		k.knip.push(() => void ws.close());
	});
}
async function slaap(ctx: BrowserContext) {
	const k = kabels.get(ctx)!;
	k.dicht = true;
	k.knip.splice(0).forEach((f) => f());
	await ctx.setOffline(true);
}
async function wakker(ctx: BrowserContext) {
	kabels.get(ctx)!.dicht = false;
	await ctx.setOffline(false);
}

async function telefoon(b: Browser, w: Wereld): Promise<{ ctx: BrowserContext; p: Page }> {
	const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
	ctx.setDefaultTimeout(6000);
	await metKabel(ctx);
	await ctx.addCookies([
		{ name: 'hitster_team', value: teken(`${w.blauw}.${Date.now()}`), url: BASE },
		{ name: 'hitster_player', value: teken(`${w.speler}.${Date.now()}`), url: BASE }
	]);
	return { ctx, p: await ctx.newPage() };
}
async function hostScherm(b: Browser): Promise<{ ctx: BrowserContext; p: Page }> {
	const ctx = await b.newContext({ viewport: { width: 1180, height: 820 } });
	ctx.setDefaultTimeout(6000);
	await metKabel(ctx);
	const p = await ctx.newPage();
	await p.goto(`${BASE}/admin/live`);
	await p.getByRole('button', { name: 'Ingrijpen', exact: true }).first().waitFor();
	await wacht(1200); // hydratie + realtime-abonnementen
	return { ctx, p };
}

const klok = async (p: Page): Promise<number | null> => {
	const m = (await p.locator('body').innerText()).match(/\b(\d{1,2}):(\d{2})\b/);
	return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const startKnop = (p: Page) => p.getByRole('button', { name: /start/i }).first();
const inleverKnop = (p: Page) => p.getByRole('button', { name: /^inleveren$/i }).first();

async function begin(p: Page, ch: string) {
	await p.goto(`${BASE}/challenge/${ch}`);
	await startKnop(p).waitFor();
	await wacht(700);
	await startKnop(p).click();
	await inleverKnop(p).waitFor({ timeout: 10_000 });
	await wacht(1200);
}

async function open(p: Page, ingreep: string) {
	await p.getByRole('button', { name: 'Ingrijpen', exact: true }).first().click();
	await p.getByRole('button', { name: ingreep }).first().click();
	await p.locator('input[name=reason]').fill('test');
}
async function geefTijd(p: Page, sec: 30 | 60 | 120) {
	await open(p, 'Extra tijd');
	await p.getByRole('button', { name: `+${sec}s`, exact: true }).click();
	await p.getByRole('button', { name: `+${sec}s geven` }).click();
}
async function zetTerug(p: Page, titel: string) {
	await open(p, 'Challenge terugzetten');
	await p.locator('select[name=challenge_id]').selectOption({ label: titel });
	await p.getByRole('button', { name: 'Challenge terugzetten…' }).click();
	await p.getByRole('button', { name: /^Ja,/ }).click();
}
const stip = (p: Page, rij: number) =>
	p
		.locator('button[title*=": "]')
		.nth(rij * 2)
		.getAttribute('title');
const score = async (team: string) =>
	(await moet(db.from('teams').select('score').eq('id', team).single()))!.score as number;
const beurten = async (w: Wereld, c: string) =>
	(await moet(
		db.from('challenge_attempts').select('*').eq('team_id', w.blauw).eq('challenge_id', c)
	))!;
const inleveringen = async (w: Wereld, c: string) =>
	(await moet(db.from('submissions').select('*').eq('team_id', w.blauw).eq('challenge_id', c)))!;

/** Direct een host-action posten, zonder het formulier; voor herhaalde verzoeken. */
const post = (p: Page, actie: string, velden: Record<string, string>) =>
	p.evaluate(
		async ([a, v]) => {
			const fd = new FormData();
			for (const [k, x] of Object.entries(v as Record<string, string>)) fd.set(k, x);
			const r = await fetch(`/admin/live?/${a}`, {
				method: 'POST',
				body: fd,
				headers: { 'x-sveltekit-action': 'true' }
			});
			return r.text();
		},
		[actie, velden] as const
	);

// ─── Scenario's. Elk bouwt zijn eigen wereld, dus ze staan los van elkaar. ───
const scenarios: Record<string, (b: Browser) => Promise<void>> = {
	async tijd(b) {
		const w = await bouwWereld();
		const t1 = await telefoon(b, w);
		await begin(t1.p, w.ch[0]);
		const t2 = await telefoon(b, w); // teamgenoot, zelfde challenge
		await t2.p.goto(`${BASE}/challenge/${w.ch[0]}`);
		await wacht(1500);
		const h = await hostScherm(b);

		await geefTijd(h.p, 120);
		toets(
			'extra tijd staat op telefoon 1',
			await totdat(async () => ((await klok(t1.p)) ?? 0) > 150),
			`${await klok(t1.p)}s`
		);
		toets(
			'en op de telefoon van de teamgenoot',
			await totdat(async () => ((await klok(t2.p)) ?? 0) > 150),
			`${await klok(t2.p)}s`
		);
		await t1.p.reload();
		await wacht(2000);
		toets('blijft staan na herladen', ((await klok(t1.p)) ?? 0) > 150, `${await klok(t1.p)}s`);
		toets(
			'host-scherm telt de extra tijd mee',
			await totdat(async () => Number(/: (\d+):/.exec((await stip(h.p, 0)) ?? '')?.[1] ?? 0) >= 2),
			`${await stip(h.p, 0)}`
		);

		await slaap(t2.ctx);
		await geefTijd(h.p, 120);
		await totdat(async () => ((await klok(t1.p)) ?? 0) > 250);
		await wakker(t2.ctx);
		toets(
			'telefoon die even geen verbinding had haalt het in',
			await totdat(
				async () => Math.abs(((await klok(t2.p)) ?? 0) - ((await klok(t1.p)) ?? 999)) <= 3,
				20_000
			),
			`${await klok(t2.p)}s tegen ${await klok(t1.p)}s`
		);
	},

	async einde(b) {
		// De klok op de telefoon loopt af terwijl de extra tijd nog niet is
		// doorgekomen: vóór het automatisch inleveren hoort hij het na te vragen.
		const w = await bouwWereld();
		const t = await telefoon(b, w);
		await db.from('challenges').update({ timer_seconds: 12 }).eq('id', w.ch[0]);
		await t.p.route(/realtime/, (r) => r.abort());
		await t.p.routeWebSocket(/realtime/, (ws) => void ws.close());
		await begin(t.p, w.ch[0]);
		const h = await hostScherm(b);
		await geefTijd(h.p, 60);
		await wacht(13_000);
		toets(
			'levert niet te vroeg in als het live-bericht gemist is',
			(await inleveringen(w, w.ch[0])).length === 0,
			`klok ${await klok(t.p)}s`
		);
	},

	async resetTijdensSpelen(b) {
		const w = await bouwWereld();
		const t = await telefoon(b, w);
		await begin(t.p, w.ch[0]);
		const h = await hostScherm(b);
		await geefTijd(h.p, 120);
		await wacht(1500);
		await zetTerug(h.p, 'Alfa');
		toets(
			'telefoon gaat vanzelf terug naar het startscherm',
			await totdat(
				async () => (await inleverKnop(t.p).count()) === 0 && (await startKnop(t.p).isVisible())
			)
		);
		await begin(t.p, w.ch[0]);
		const s = (await klok(t.p)) ?? 0;
		toets('nieuwe poging begint met een schone klok', s > 80 && s <= 100, `${s}s`);
		const titel = await stip(h.p, 0);
		toets(
			'host-scherm toont dezelfde klok',
			await totdat(async () => /: 1:[0-4]\d/.test((await stip(h.p, 0)) ?? '')),
			`${titel}`
		);
	},

	async oudeTelefoon(b) {
		// Telefoon zonder verbinding tijdens de reset; levert daarna alsnog in.
		const w = await bouwWereld();
		const t = await telefoon(b, w);
		await t.p.route(/realtime|beurt/, (r) => r.abort());
		await t.p.routeWebSocket(/realtime/, (ws) => void ws.close());
		await begin(t.p, w.ch[0]);
		const h = await hostScherm(b);
		await zetTerug(h.p, 'Alfa');
		await totdat(async () => (await beurten(w, w.ch[0])).length === 0);
		if ((await inleverKnop(t.p).count()) > 0)
			await inleverKnop(t.p)
				.click({ timeout: 2000 })
				.catch(() => {});
		await wacht(2500);
		toets(
			'oude poging kan na een reset niet meer inleveren',
			(await inleveringen(w, w.ch[0])).length === 0
		);
	},

	async resetNaInleveren(b) {
		const w = await bouwWereld();
		const t = await telefoon(b, w);
		await begin(t.p, w.ch[0]);
		const h1 = await hostScherm(b);
		const h2 = await hostScherm(b);
		await inleverKnop(t.p).click();
		await totdat(async () => (await inleveringen(w, w.ch[0])).length === 1);
		toets(
			'tweede host-scherm ziet de inlevering',
			await totdat(async () => /Done|Klaar/.test((await stip(h2.p, 0)) ?? ''))
		);
		await zetTerug(h1.p, 'Alfa');
		toets(
			'host-scherm 1 bijgewerkt na reset',
			await totdat(async () => /—/.test((await stip(h1.p, 0)) ?? '')),
			`${await stip(h1.p, 0)}`
		);
		await begin(t.p, w.ch[0]);
		toets(
			'tweede host-scherm ziet de nieuwe poging lopen',
			await totdat(async () => /\d:\d\d/.test((await stip(h2.p, 0)) ?? ''), 14_000),
			`${await stip(h2.p, 0)}`
		);
		await h2.p.getByRole('button', { name: 'Ingrijpen', exact: true }).first().click();
		await h2.p.getByRole('button', { name: 'Extra tijd' }).first().click();
		toets(
			'en kan daar extra tijd op geven',
			await totdat(async () => (await h2.p.getByText('Lopende challenge').count()) > 0, 1500)
		);
	},

	async slapendeIpad(b) {
		const w = await bouwWereld();
		const h = await hostScherm(b);
		await slaap(h.ctx);
		await db.from('teams').update({ score: 33 }).eq('id', w.blauw);
		const t = await telefoon(b, w);
		await begin(t.p, w.ch[0]);
		await wakker(h.ctx);
		toets(
			'iPad haalt gemiste beurt in',
			await totdat(async () => /\d:\d\d/.test((await stip(h.p, 0)) ?? ''), 14_000),
			`${await stip(h.p, 0)}`
		);
		toets(
			'iPad haalt gemiste score in',
			await totdat(async () => (await h.p.locator('body').innerText()).includes('33'), 14_000)
		);
	},

	async punten(b) {
		const w = await bouwWereld();
		const h = await hostScherm(b);
		// Tien ingrepen door elkaar: geen enkele mag een andere wegschrijven.
		await Promise.all(
			Array.from({ length: 10 }, (_, i) =>
				post(h.p, 'adjustScore', {
					team_id: w.blauw,
					set_id: w.setId,
					delta: '5',
					reason: 'test',
					request_id: `r${i}`
				})
			)
		);
		toets(
			'tien gelijktijdige correcties tellen allemaal',
			(await score(w.blauw)) === 50,
			`${await score(w.blauw)} van 50`
		);
		const voor = await score(w.blauw);
		for (let i = 0; i < 2; i++)
			await post(h.p, 'adjustScore', {
				team_id: w.blauw,
				set_id: w.setId,
				delta: '5',
				reason: 'test',
				request_id: 'zelfde'
			});
		toets(
			'hetzelfde verzoek twee keer telt één keer',
			(await score(w.blauw)) === voor + 5,
			`+${(await score(w.blauw)) - voor}`
		);
	},

	async wegvallendeWifi(b) {
		const w = await bouwWereld();
		const h = await hostScherm(b);
		await open(h.p, 'Punten');
		await h.p.getByRole('button', { name: '+5', exact: true }).click();
		await h.ctx.setOffline(true);
		await h.p.getByRole('button', { name: /punten erbij/ }).click();
		await wacht(1500);
		toets(
			'formulier blijft staan zonder verbinding',
			(await h.p.locator('input[name=reason]').count()) === 1
		);
		await h.ctx.setOffline(false);
		await h.p
			.getByRole('button', { name: /punten erbij/ })
			.click({ timeout: 2000 })
			.catch(() => {});
		toets(
			'opnieuw proberen lukt',
			await totdat(async () => (await score(w.blauw)) === 5),
			`${await score(w.blauw)}`
		);
	},

	async tweedeKans(b) {
		// Reset terwijl er een Resurrection openstaat.
		const w = await bouwWereld();
		const t = await telefoon(b, w);
		await begin(t.p, w.ch[0]);
		await inleverKnop(t.p).click();
		await totdat(async () => (await inleveringen(w, w.ch[0])).length === 1);
		await db.from('submissions').update({ is_final: false }).eq('team_id', w.blauw);
		await db
			.from('challenge_attempts')
			.update({ ended_at: null, started_at: new Date().toISOString(), timer_override_seconds: 40 })
			.eq('team_id', w.blauw);
		await moet(
			db
				.from('team_effects')
				.insert({
					team_id: w.blauw,
					set_id: w.setId,
					effect_type: 'resurrection',
					payload: { challenge_id: w.ch[0], old_final: 0, score_mode: 'replace' }
				})
				.select()
		);
		const h = await hostScherm(b);
		await zetTerug(h.p, 'Alfa');
		await totdat(async () => (await beurten(w, w.ch[0])).length === 0);
		await begin(t.p, w.ch[0]);
		await inleverKnop(t.p).click();
		toets(
			'na reset tijdens een tweede kans is weer in te leveren',
			await totdat(async () => (await inleveringen(w, w.ch[0])).length === 1)
		);
	}
};

const keuze = process.argv.slice(2);
const browser = await chromium.launch({ channel: process.env.BOT_CHANNEL });
for (const [naam, f] of Object.entries(scenarios)) {
	if (keuze.length && !keuze.includes(naam)) continue;
	console.log(`\n── ${naam} ──`);
	try {
		await f(browser);
	} catch (e) {
		toets(`${naam} liep door`, false, (e as Error).message.split('\n').slice(0, 4).join(' '));
		if (process.env.BOT_BEELD)
			for (const [i, p] of browser
				.contexts()
				.flatMap((c) => c.pages())
				.entries())
				await p.screenshot({ path: `${process.env.BOT_BEELD}/${naam}-${i}.png` }).catch(() => {});
	}
	for (const c of browser.contexts()) await c.close();
}
await browser.close();
const fout = uitslag.filter((u) => !u.goed);
console.log(`\n${uitslag.length - fout.length} van ${uitslag.length} goed`);
process.exit(fout.length ? 1 : 0);
