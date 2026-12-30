/** Titellogo van M!XTER, getekend uit de naam van de set: roze naar cyaan, zoals het M!XUP-logo. */
const LETTER = (i: 0 | 1, n: number) => `${i ? 800 : 900} ${n}px "Barlow Condensed"`;
const gemaakt = new Map<string, string>();
let letters: Promise<unknown> | undefined;

function doek(b: number, h: number) {
	const c = document.createElement('canvas');
	c.width = b;
	c.height = h;
	return c;
}

/** Korte namen op een regel, lange op twee ongeveer even lange. */
function verdeel(naam: string): string[] {
	const w = naam.trim().split(/\s+/);
	if (w.length < 2 || naam.length <= 13) return [naam.trim()];
	const knip = w
		.map((_, i) => ({
			i,
			d: Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length)
		}))
		.slice(1)
		.sort((a, b) => a.d - b.d)[0].i;
	return [w.slice(0, knip).join(' '), w.slice(knip).join(' ')];
}

function teken(naam: string): string {
	const B = 1500;
	const meet = doek(1, 1).getContext('2d')!;
	const regels = verdeel(naam).map((r) => r.toUpperCase());
	let y = 40;
	const plan = regels.map((tekst) => {
		meet.font = LETTER(0, 100);
		const n = Math.min(
			regels.length > 1 ? 300 : 380,
			((B - 170) / meet.measureText(tekst).width) * 100
		);
		const basis = y + n * 0.84;
		y += n * 0.9;
		return { tekst, n, basis };
	});
	const H = Math.ceil(y + 70);
	const c = doek(B, H);
	const x = c.getContext('2d')!;

	for (const { tekst, n, basis } of plan) {
		const laag = (doe: (q: CanvasRenderingContext2D) => void) => {
			const l = doek(B, H);
			const q = l.getContext('2d')!;
			q.font = LETTER(0, n);
			q.textAlign = 'center';
			q.lineJoin = 'round';
			doe(q);
			return l;
		};
		const vul = (q: CanvasRenderingContext2D) => q.fillText(tekst, B / 2, basis);
		const lijn = (q: CanvasRenderingContext2D) => q.strokeText(tekst, B / 2, basis);

		const rand = laag((q) => {
			q.lineWidth = n * 0.16;
			q.strokeStyle = '#160a36';
			lijn(q);
		});
		x.save();
		x.shadowColor = 'rgba(10,3,40,.8)';
		x.shadowBlur = 40;
		x.shadowOffsetY = 18;
		x.drawImage(rand, 0, n * 0.03);
		x.restore();

		const diepte = laag((q) => {
			q.fillStyle = '#5a1a9c';
			vul(q);
		});
		for (let k = Math.ceil(n * 0.05); k > 0; k -= 2) x.drawImage(diepte, 0, k);

		x.drawImage(
			laag((q) => {
				const half = q.measureText(tekst).width / 2;
				const verloop = q.createLinearGradient(B / 2 - half, 0, B / 2 + half, 0);
				['#ff2f92', '#e13bd0', '#8a4dff', '#2f9bff', '#22dcff'].forEach((k, i) =>
					verloop.addColorStop(i / 4, k)
				);
				q.fillStyle = verloop;
				vul(q);
				q.globalCompositeOperation = 'source-atop';
				const glans = q.createLinearGradient(0, basis - n * 0.8, 0, basis + n * 0.14);
				[
					'rgba(255,255,255,.6)',
					'rgba(255,255,255,.12)',
					'rgba(255,255,255,0)',
					'rgba(30,0,90,.35)'
				].forEach((k, i) => glans.addColorStop(i / 3, k));
				q.fillStyle = glans;
				q.fillRect(0, 0, B, H);
				q.lineWidth = n * 0.024;
				q.strokeStyle = 'rgba(255,255,255,.55)';
				lijn(q);
			}),
			0,
			0
		);
	}
	return c.toDataURL('image/webp', 0.92);
}

export async function titelLogo(naam: string): Promise<string> {
	letters ??= document.fonts.load(LETTER(0, 80), 'Wa').catch(() => {});
	await letters;
	let u = gemaakt.get(naam);
	if (!u) gemaakt.set(naam, (u = teken(naam)));
	return u;
}
