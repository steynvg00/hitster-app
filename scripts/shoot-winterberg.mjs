// Screenshots van de Winterberg-skinmockups.
//
//   npm run dev            (in een andere terminal)
//   node scripts/shoot-winterberg.mjs [baseUrl]          A/B/C-stijlmockups
//   node scripts/shoot-winterberg.mjs --bg [baseUrl]     skin D (dorp-achtergrond)
//
// Zonder --bg: design/screens/winterberg-{a,b,c}/{challenge,hub,leaderboard,board}.png,
// telefoon-schermen op 390x844 @2x (volle paginahoogte), TV-schermen op 1280x720 @1.5x.
// Met --bg: design/screens/winterberg-bg/ — challenge op 390x844, iPad landscape en laptop 1440x900, leaderboard op TV 1080p;
// venstergrootte (geen volle paginahoogte — de achtergrond is fixed).
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const BG = args.includes('--bg');
const BASE = args.find((a) => !a.startsWith('--')) ?? 'http://localhost:5173';
const SKINS = BG ? ['d'] : ['a', 'b', 'c'];
const BG_SCREENS = [
	{ id: 'challenge', file: 'challenge-390x844', w: 390, h: 844, dpr: 2, full: false },
	{ id: 'challenge', file: 'challenge-ipad-landscape', w: 1180, h: 820, dpr: 2, full: false },
	{ id: 'challenge', file: 'challenge-laptop-1440x900', w: 1440, h: 900, dpr: 2, full: false },
	{ id: 'leaderboard', file: 'leaderboard-tv-1080p', w: 1280, h: 720, dpr: 1.5, full: false }
];
const SCREENS = BG
	? BG_SCREENS
	: [
			{ id: 'challenge', w: 390, h: 844, dpr: 2, full: true },
			{ id: 'hub', w: 390, h: 844, dpr: 2, full: true },
			{ id: 'leaderboard', w: 1280, h: 720, dpr: 1.5, full: false },
			{ id: 'board', w: 1280, h: 720, dpr: 1.5, full: false }
		];

const browser = await chromium.launch();
for (const skin of SKINS) {
	const dir = BG ? 'design/screens/winterberg-bg' : `design/screens/winterberg-${skin}`;
	mkdirSync(dir, { recursive: true });
	for (const s of SCREENS) {
		const ctx = await browser.newContext({
			viewport: { width: s.w, height: s.h },
			deviceScaleFactor: s.dpr
		});
		const page = await ctx.newPage();
		await page.goto(`${BASE}/dev/winterberg?skin=${skin}&screen=${s.id}&shot=1`, {
			waitUntil: 'networkidle'
		});
		// DevNav-knop (alleen in dev aanwezig) hoort niet in de mockup.
		await page.addStyleTag({ content: '.z-\\[9999\\]{display:none!important}' });
		await page.evaluate(() => document.fonts.ready);
		const fontsOk = await page.evaluate(
			() =>
				document.fonts.check('900 20px "Barlow Condensed"') &&
				document.fonts.check('800 12px Rubik')
		);
		await page.waitForTimeout(400);
		const path = `${dir}/${s.file ?? s.id}.png`;
		await page.screenshot({ path, fullPage: s.full });
		console.log(`${path}${fontsOk ? '' : '  (LET OP: webfonts niet geladen)'}`);
		await ctx.close();
	}
}
await browser.close();
