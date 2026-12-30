// Contrastaudit (WCAG 2.x) voor het challenge-scherm in een Winterberg-skin.
//
//   npm run dev            (in een andere terminal)
//   node scripts/contrast-winterberg.mjs [skin=d] [baseUrl]     /dev/winterberg (skin wb-*)
//   node scripts/contrast-winterberg.mjs --ui [baseUrl]         /dev/winterberg-ui (A + B, iPad + TV)
//
// Methode — werkt ook op tekst boven een foto/illustratie, waar je de
// achtergrondkleur niet uit de CSS kunt lezen:
//   1. screenshot met ALLE tekst onzichtbaar (kleur transparant) → wat er
//      werkelijk achter elke letter staat, scrim en kaarten inbegrepen;
//   2. per element met eigen tekst: de rechthoek van die tekst, de kleur;
//   3. in de pagina: per pixel in die rechthoek het contrast met de tekstkleur,
//      en daarvan het 5e percentiel (slechtste plekken, zonder losse uitschieters).
// Drempel: 4,5:1, of 3:1 voor grote tekst (>= 24px, of >= 18,66px vet).
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const UI = args.includes('--ui');
const rest = args.filter((a) => !a.startsWith('--'));
const skin = UI ? null : (rest[0] ?? 'd');
const BASE = (UI ? rest[0] : rest[1]) ?? 'http://localhost:5173';
const VIEWPORTS = UI
	? [
			...['a', 'b'].flatMap((v) => [
				{
					name: `${v} · iPad 1180x820`,
					width: 1180,
					height: 820,
					dpr: 1,
					path: `/dev/winterberg-ui?v=${v}&screen=ipad&shot=1`
				},
				{
					name: `${v} · TV 1920x1080`,
					width: 1920,
					height: 1080,
					dpr: 1,
					path: `/dev/winterberg-ui?v=${v}&screen=tv&shot=1`
				}
			]),
			...['kahler-asten', 'bremberg', 'surenberg', 'poppenberg'].map((t) => ({
				name: `b · iPad 1180x820 · ${t}`,
				width: 1180,
				height: 820,
				dpr: 1,
				path: `/dev/winterberg-ui?v=b&screen=ipad&team=${t}&shot=1`
			}))
		]
	: [
			{ name: '390x844', width: 390, height: 844, dpr: 1, screen: 'challenge' },
			{ name: 'ipad-landscape', width: 1180, height: 820, dpr: 1, screen: 'challenge' },
			{ name: 'laptop-1440x900', width: 1440, height: 900, dpr: 1, screen: 'challenge' },
			{
				name: 'tv-1280x720 (leaderboard)',
				width: 1280,
				height: 720,
				dpr: 1,
				screen: 'leaderboard'
			},
			{
				name: 'tv-1920x1080 (leaderboard)',
				width: 1920,
				height: 1080,
				dpr: 1,
				screen: 'leaderboard'
			}
		].map((vp) => ({ ...vp, path: `/dev/winterberg?skin=${skin}&screen=${vp.screen}&shot=1` }));

const browser = await chromium.launch();
let failures = 0;
for (const vp of VIEWPORTS) {
	const ctx = await browser.newContext({
		viewport: { width: vp.width, height: vp.height },
		deviceScaleFactor: vp.dpr
	});
	const page = await ctx.newPage();
	await page.goto(`${BASE}${vp.path}`, {
		waitUntil: 'networkidle'
	});
	await page.addStyleTag({ content: '.z-\\[9999\\]{display:none!important}' });
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(300);

	// Tekstelementen + hun kleur, VOORDAT de tekst verdwijnt.
	const items = await page.evaluate(() => {
		const out = [];
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		const seen = new Set();
		while (walker.nextNode()) {
			const node = walker.currentNode;
			const text = node.textContent.trim();
			if (!text) continue;
			const el = node.parentElement;
			if (!el || seen.has(el)) continue;
			const cs = getComputedStyle(el);
			if (cs.visibility === 'hidden' || cs.display === 'none') continue;
			// Visueel verborgen tekst (screenreader-only) telt niet mee.
			if (el.closest('.sr-only')) continue;
			const er = el.getBoundingClientRect();
			if (er.width <= 1 || er.height <= 1) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			const r = range.getBoundingClientRect();
			if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
			seen.add(el);
			// SVG-tekst kleurt via fill, niet via color.
			const isSvg = el instanceof SVGElement;
			out.push({
				text: text.slice(0, 28),
				color: isSvg ? cs.fill : cs.color,
				size: parseFloat(cs.fontSize),
				weight: parseInt(cs.fontWeight, 10),
				rect: { x: r.x, y: r.y, w: r.width, h: r.height }
			});
		}
		// Placeholders tellen ook mee.
		for (const inp of document.querySelectorAll('input[placeholder]')) {
			if (inp.value) continue;
			const r = inp.getBoundingClientRect();
			const cs = getComputedStyle(inp, '::placeholder');
			const pcs = getComputedStyle(inp);
			out.push({
				text: `[placeholder] ${inp.placeholder.slice(0, 18)}`,
				color: cs.color,
				size: parseFloat(pcs.fontSize),
				weight: parseInt(pcs.fontWeight, 10),
				rect: {
					x: r.x + parseFloat(pcs.paddingLeft),
					y: r.y + r.height / 2 - 9,
					w: Math.min(140, r.width - 28),
					h: 18
				}
			});
		}
		return out;
	});

	const style = await page.addStyleTag({
		content:
			'*,*::placeholder{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important} text,tspan{fill:transparent!important;stroke:transparent!important}'
	});
	await page.waitForTimeout(100);
	const shot = (await page.screenshot()).toString('base64');
	await style.evaluate((n) => n.remove());

	const results = await page.evaluate(
		async ({ shot, items }) => {
			const img = new Image();
			img.src = `data:image/png;base64,${shot}`;
			await img.decode();
			const c = document.createElement('canvas');
			c.width = img.width;
			c.height = img.height;
			const g = c.getContext('2d');
			g.drawImage(img, 0, 0);
			const scale = img.width / innerWidth;
			const lin = (v) => {
				v /= 255;
				return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
			};
			const L = (r, gg, b) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b);
			const parse = (s) => s.match(/[\d.]+/g).map(Number);
			return items.map((it) => {
				const [r, gg, b, a = 1] = parse(it.color);
				const x = Math.max(0, Math.round(it.rect.x * scale));
				const y = Math.max(0, Math.round(it.rect.y * scale));
				const w = Math.max(1, Math.min(c.width - x, Math.round(it.rect.w * scale)));
				const h = Math.max(1, Math.min(c.height - y, Math.round(it.rect.h * scale)));
				const d = g.getImageData(x, y, w, h).data;
				const ratios = [];
				for (let i = 0; i < d.length; i += 4) {
					// Tekst met alfa < 1: vooraf mengen met de achtergrondpixel.
					const tr = r * a + d[i] * (1 - a);
					const tg = gg * a + d[i + 1] * (1 - a);
					const tb = b * a + d[i + 2] * (1 - a);
					const l1 = L(tr, tg, tb);
					const l2 = L(d[i], d[i + 1], d[i + 2]);
					ratios.push((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05));
				}
				ratios.sort((p, q) => p - q);
				const p5 = ratios[Math.floor(ratios.length * 0.05)];
				const large = it.size >= 24 || (it.size >= 18.66 && it.weight >= 700);
				return { ...it, ratio: Math.round(p5 * 100) / 100, need: large ? 3 : 4.5 };
			});
		},
		{ shot, items }
	);

	console.log(`\n── ${skin ?? 'ui'} · ${vp.name} ──`);
	for (const r of results.sort((p, q) => p.ratio / p.need - q.ratio / q.need)) {
		const ok = r.ratio >= r.need;
		if (!ok) failures++;
		console.log(
			`${ok ? 'ok  ' : 'FAIL'} ${String(r.ratio).padStart(5)} (≥${r.need})  ${r.size}px/${r.weight}  ${r.text}`
		);
	}
	await ctx.close();
}
await browser.close();
console.log(failures ? `\n${failures} onder de AA-drempel` : '\nAlles AA');
process.exit(failures ? 1 : 0);
