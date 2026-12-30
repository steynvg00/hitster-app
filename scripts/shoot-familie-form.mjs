// Screenshots van het invulformulier van de Familie-editie.
//
//   npm run dev            (in een andere terminal)
//   node scripts/shoot-familie-form.mjs [baseUrl]
//
// Bron: /familie/voorbeeld?scherm=formulier… (dev-only, PLACEHOLDER-data,
// dezelfde componenten als /familie/formulier/[token] en de spelleider-
// pagina) — zolang migratie 0085 niet in Supabase staat, kan de echte route
// nog niets laden.
// Uitvoer: design/screens/winterberg-ui/form/
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'http://localhost:5173';
const DIR = 'design/screens/winterberg-ui/form';
const PHONE = { w: 390, h: 844, dpr: 3, full: true };
const DESK = { w: 1280, h: 800, dpr: 2, full: false };

const shots = [
	{ file: 'formulier-leeg-390.png', q: 'scherm=formulier', ...PHONE },
	{ file: 'formulier-fout-390.png', q: 'scherm=formulier-fout', ...PHONE },
	{ file: 'formulier-ingevuld-390.png', q: 'scherm=formulier-ingevuld', ...PHONE },
	{ file: 'formulier-aanpassen-390.png', q: 'scherm=formulier-aanpassen', ...PHONE },
	{ file: 'formulier-dicht-390.png', q: 'scherm=formulier-dicht', ...PHONE },
	{ file: 'spelleider-formulieren-1280.png', q: 'scherm=spelleider-formulieren', ...DESK }
];

mkdirSync(DIR, { recursive: true });
const browser = await chromium.launch();
for (const s of shots) {
	const ctx = await browser.newContext({
		viewport: { width: s.w, height: s.h },
		deviceScaleFactor: s.dpr,
		isMobile: s.w < 600,
		hasTouch: s.w < 600
	});
	const page = await ctx.newPage();
	await page.goto(`${BASE}/familie/voorbeeld?${s.q}`, { waitUntil: 'networkidle' });
	// DevNav-knop (alleen in dev aanwezig) hoort niet op de schermafdruk.
	await page.addStyleTag({ content: '.z-\\[9999\\]{display:none!important}' });
	await page.evaluate(() => document.fonts.ready);
	await page.evaluate(() =>
		Promise.all([...document.images].map((i) => i.decode().catch(() => null)))
	);
	// De spelleider-kaart heeft geen gotische titel.
	const want = ['700 16px Nunito', '700 16px Alegreya SC'];
	if (s.q !== 'scherm=spelleider-formulieren') want.push('16px UnifrakturMaguntia');
	const fontsOk = await page.evaluate((fs) => fs.every((f) => document.fonts.check(f)), want);
	await page.waitForTimeout(300);
	const path = `${DIR}/${s.file}`;
	await page.screenshot({ path, fullPage: s.full });
	console.log(`${path}${fontsOk ? '' : '  (LET OP: webfonts niet geladen)'}`);
	await ctx.close();
}
await browser.close();
