// Screenshots van de Familie-editie (console per team, doorgeefscherm, TV).
//
//   npm run dev            (in een andere terminal)
//   node scripts/shoot-familie.mjs [baseUrl]
//
// Bron: /familie/voorbeeld (dev-only, vaste data, dezelfde componenten als de
// echte routes) — zolang migratie 0083 niet in Supabase staat kunnen de echte
// routes nog geen spel tonen.
// Uitvoer: design/screens/winterberg-ui/console/
//   {team}.png               console, iPad 1180x820 @2x
//   {team}-doorgeven.png     doorgeefscherm in het thema van dat team
//   blut-surenberg.png       "Je moet bijverdienen" (alles te duur, grijs)
//   gereisd-poppenberg.png   na de verplaatsing
//   tv-1920x1080.png         TV-minimaal
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'http://localhost:5173';
const DIR = 'design/screens/winterberg-ui/console';
const TEAMS = ['kahler-asten', 'bremberg', 'surenberg', 'poppenberg'];
const IPAD = { w: 1180, h: 820, dpr: 2 };
const TV = { w: 1920, h: 1080, dpr: 1 };

const shots = [
	...TEAMS.map((t) => ({ file: `${t}.png`, q: `team=${t}&scherm=console`, ...IPAD })),
	...TEAMS.map((t) => ({ file: `${t}-doorgeven.png`, q: `team=${t}&scherm=doorgeven`, ...IPAD })),
	{ file: 'blut-surenberg.png', q: 'team=surenberg&scherm=blut', ...IPAD },
	{ file: 'gereisd-poppenberg.png', q: 'team=poppenberg&scherm=gereisd', ...IPAD },
	{ file: 'tv-1920x1080.png', q: 'scherm=tv', ...TV }
];

mkdirSync(DIR, { recursive: true });
const browser = await chromium.launch();
for (const s of shots) {
	const ctx = await browser.newContext({
		viewport: { width: s.w, height: s.h },
		deviceScaleFactor: s.dpr
	});
	const page = await ctx.newPage();
	await page.goto(`${BASE}/familie/voorbeeld?${s.q}`, { waitUntil: 'networkidle' });
	// DevNav-knop (alleen in dev aanwezig) hoort niet op de schermafdruk.
	await page.addStyleTag({ content: '.z-\\[9999\\]{display:none!important}' });
	await page.evaluate(() => document.fonts.ready);
	const fontsOk = await page.evaluate(() =>
		['16px UnifrakturMaguntia', '700 16px Nunito'].every((f) => document.fonts.check(f))
	);
	await page.waitForTimeout(300);
	const path = `${DIR}/${s.file}`;
	await page.screenshot({ path });
	console.log(`${path}${fontsOk ? '' : '  (LET OP: webfonts niet geladen)'}`);
	await ctx.close();
}
await browser.close();
