// Screenshots van de Winterberg-skinmockups.
//
//   npm run dev            (in een andere terminal)
//   node scripts/shoot-winterberg.mjs [baseUrl]          A/B/C-stijlmockups
//   node scripts/shoot-winterberg.mjs --ui [baseUrl]     Winterberg-UI A/B (iPad + TV)
//   node scripts/shoot-winterberg.mjs --bg [baseUrl]     skin D (dorp-achtergrond)
//   node scripts/shoot-winterberg.mjs --borders [baseUrl] B-console per teamthema (iPad)
//
// Zonder --bg: design/screens/winterberg-{a,b,c}/{challenge,hub,leaderboard,board}.png,
// telefoon-schermen op 390x844 @2x (volle paginahoogte), TV-schermen op 1280x720 @1.5x.
// Met --bg: design/screens/winterberg-bg/ — challenge op 390x844, iPad landscape en laptop 1440x900, leaderboard op TV 1080p;
// venstergrootte (geen volle paginahoogte — de achtergrond is fixed).
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const BG = args.includes('--bg');
const UI = args.includes('--ui');
const BORDERS = args.includes('--borders');
const TEAMS = ['kahler-asten', 'bremberg', 'surenberg', 'poppenberg'];
const BASE = args.find((a) => !a.startsWith('--')) ?? 'http://localhost:5173';
const SKINS = BORDERS ? TEAMS : UI ? ['a', 'b'] : BG ? ['d'] : ['a', 'b', 'c'];
// --ui: /dev/winterberg-ui, iPad liggend @2x en TV op ware 1080p
const UI_SCREENS = [
	{ id: 'ipad', file: 'ipad-1180x820', w: 1180, h: 820, dpr: 2, full: false },
	{ id: 'tv', file: 'tv-1920x1080', w: 1920, h: 1080, dpr: 1, full: false }
];
const BG_SCREENS = [
	{ id: 'challenge', file: 'challenge-390x844', w: 390, h: 844, dpr: 2, full: false },
	{ id: 'challenge', file: 'challenge-ipad-landscape', w: 1180, h: 820, dpr: 2, full: false },
	{ id: 'challenge', file: 'challenge-laptop-1440x900', w: 1440, h: 900, dpr: 2, full: false },
	{ id: 'leaderboard', file: 'leaderboard-tv-1080p', w: 1280, h: 720, dpr: 1.5, full: false }
];
const SCREENS = BORDERS
	? [{ id: 'ipad', file: 'ipad-1180x820', w: 1180, h: 820, dpr: 2, full: false }]
	: UI
		? UI_SCREENS
		: BG
			? BG_SCREENS
			: [
					{ id: 'challenge', w: 390, h: 844, dpr: 2, full: true },
					{ id: 'hub', w: 390, h: 844, dpr: 2, full: true },
					{ id: 'leaderboard', w: 1280, h: 720, dpr: 1.5, full: false },
					{ id: 'board', w: 1280, h: 720, dpr: 1.5, full: false }
				];

const browser = await chromium.launch();
for (const skin of SKINS) {
	const dir = BORDERS
		? 'design/screens/winterberg-ui/borders'
		: UI
			? `design/screens/winterberg-ui/${skin}`
			: BG
				? 'design/screens/winterberg-bg'
				: `design/screens/winterberg-${skin}`;
	mkdirSync(dir, { recursive: true });
	for (const s of SCREENS) {
		const ctx = await browser.newContext({
			viewport: { width: s.w, height: s.h },
			deviceScaleFactor: s.dpr
		});
		const page = await ctx.newPage();
		const url = BORDERS
			? `${BASE}/dev/winterberg-ui?v=b&screen=ipad&team=${skin}&shot=1`
			: UI
				? `${BASE}/dev/winterberg-ui?v=${skin}&screen=${s.id}&shot=1`
				: `${BASE}/dev/winterberg?skin=${skin}&screen=${s.id}&shot=1`;
		await page.goto(url, {
			waitUntil: 'networkidle'
		});
		// DevNav-knop (alleen in dev aanwezig) hoort niet in de mockup.
		await page.addStyleTag({ content: '.z-\\[9999\\]{display:none!important}' });
		await page.evaluate(() => document.fonts.ready);
		const need = BORDERS
			? ['20px "UnifrakturMaguntia"', '700 20px "Alegreya SC"', '800 20px Nunito']
			: UI
				? skin === 'a'
					? ['700 20px "Zilla Slab"', '800 20px Nunito']
					: [
							'20px "UnifrakturMaguntia"',
							'700 20px "Alegreya SC"',
							'800 20px Nunito',
							...(s.id === 'tv' ? ['700 20px Kalam'] : [])
						]
				: ['900 20px "Barlow Condensed"', '800 12px Rubik'];
		const fontsOk = await page.evaluate((list) => list.every((f) => document.fonts.check(f)), need);
		await page.waitForTimeout(400);
		const path = BORDERS ? `${dir}/${skin}.png` : `${dir}/${s.file ?? s.id}.png`;
		await page.screenshot({ path, fullPage: s.full });
		console.log(`${path}${fontsOk ? '' : '  (LET OP: webfonts niet geladen)'}`);
		await ctx.close();
	}
}
await browser.close();
