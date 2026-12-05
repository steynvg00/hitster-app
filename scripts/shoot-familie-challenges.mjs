// Screenshots van de challenge-schermen van de Familie-editie.
//
//   npm run dev            (in een andere terminal)
//   node scripts/shoot-familie-challenges.mjs [baseUrl]
//
// Bron: /familie/voorbeeld (dev-only, vaste PLACEHOLDER-data uit de seed,
// dezelfde componenten als de echte routes) — zolang migratie 0084 niet in
// Supabase staat kunnen de echte routes nog geen challenge tonen.
// Uitvoer: design/screens/winterberg-ui/challenges/
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'http://localhost:5173';
const DIR = 'design/screens/winterberg-ui/challenges';
const IPAD = { w: 1180, h: 820, dpr: 2 };
const TV = { w: 1920, h: 1080, dpr: 1 };

const shots = [
	{ file: 'console-bijverdienen-kahler-asten.png', q: 'team=kahler-asten&scherm=console', ...IPAD },
	{ file: 'wie-is-dit-kahler-asten.png', q: 'team=kahler-asten&scherm=foto', ...IPAD },
	{ file: 'wie-is-dit-bremberg.png', q: 'team=bremberg&scherm=foto', ...IPAD },
	{ file: 'wie-zei-dit-surenberg.png', q: 'team=surenberg&scherm=zin', ...IPAD },
	{ file: 'wie-zei-dit-poppenberg.png', q: 'team=poppenberg&scherm=zin', ...IPAD },
	{ file: 'resultaat-bremberg.png', q: 'team=bremberg&scherm=resultaat', ...IPAD },
	{ file: 'resultaat-surenberg.png', q: 'team=surenberg&scherm=resultaat', ...IPAD },
	{ file: 'tv-wie-is-dit-1920x1080.png', q: 'team=poppenberg&scherm=tv-foto', ...TV },
	{ file: 'tv-wie-zei-dit-1920x1080.png', q: 'team=kahler-asten&scherm=tv-zin', ...TV },
	{ file: 'tv-resultaat-1920x1080.png', q: 'team=bremberg&scherm=tv-resultaat', ...TV }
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
	await page.evaluate(() =>
		Promise.all([...document.images].map((i) => i.decode().catch(() => null)))
	);
	// Kalam (krijt/zinnen) laadt de browser alleen waar hij gebruikt wordt.
	const want = ['16px UnifrakturMaguntia', s.w === TV.w ? '900 16px Nunito' : '700 16px Nunito'];
	if (/zin/.test(s.q)) want.push('700 16px Kalam');
	const fontsOk = await page.evaluate((fs) => fs.every((f) => document.fonts.check(f)), want);
	await page.waitForTimeout(300);
	const path = `${DIR}/${s.file}`;
	await page.screenshot({ path });
	console.log(`${path}${fontsOk ? '' : '  (LET OP: webfonts niet geladen)'}`);
	await ctx.close();
}
await browser.close();
