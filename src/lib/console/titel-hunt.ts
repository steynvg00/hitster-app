/** Titellogo van Treasure Hunt: goud met sneeuw, in de letters van de Winterberg-marquee. */
const GROOT = (n: number) => `400 ${n}px UnifrakturMaguntia`;
const KLEIN = (n: number) => `700 ${n}px Cinzel`;
const BRON =
	'https://fonts.googleapis.com/css2?family=Cinzel:wght@700&family=UnifrakturMaguntia&display=swap';
const B = 1500;
const gemaakt = new Map<string, Promise<string>>();

function doek(b: number, h: number) {
	const c = document.createElement('canvas');
	c.width = b;
	c.height = h;
	return c;
}
const pen = (c: HTMLCanvasElement) => c.getContext('2d')!;

let letters: Promise<unknown> | undefined;
/** De lettertypes horen alleen bij dit logo, dus ze laden pas als het nodig is. */
function laadLetters() {
	const css = document.createElement('link');
	css.rel = 'stylesheet';
	css.href = BRON;
	const geladen = new Promise((ok) => {
		css.onload = css.onerror = ok;
		setTimeout(ok, 4000);
	});
	document.head.append(css);
	return geladen
		.then(() =>
			Promise.all([document.fonts.load(GROOT(80), 'Wa'), document.fonts.load(KLEIN(80), 'Wa')])
		)
		.catch(() => {});
}

function teken(naam: string): string {
	const woorden = naam.trim().split(/\s+/);
	const meet = pen(doek(1, 1));
	const regels: { tekst: string; hoofd: boolean; n: number; basis: number }[] = [];
	let y = 40;
	const erbij = (tekst: string, hoofd: boolean) => {
		meet.font = (hoofd ? GROOT : KLEIN)(100);
		const past = ((B - (hoofd ? 170 : 420)) / meet.measureText(tekst).width) * 100;
		const n = Math.min(hoofd ? 400 : 104, past);
		regels.push({ tekst, hoofd, n, basis: y + n * (hoofd ? 0.86 : 1) });
		y += n * 1.12;
	};
	// het laatste woord groot, wat ervoor staat klein erboven
	if (woorden.length > 1) erbij(woorden.slice(0, -1).join(' ').toUpperCase(), false);
	erbij(woorden.at(-1) ?? '', true);

	const H = Math.ceil(y + 70);
	const c = doek(B, H);
	const x = pen(c);

	for (const { tekst, hoofd, n, basis } of regels) {
		const laag = (doe: (q: CanvasRenderingContext2D) => void) => {
			const l = doek(B, H);
			const q = pen(l);
			q.font = (hoofd ? GROOT : KLEIN)(n);
			q.textAlign = 'center';
			q.lineJoin = 'round';
			doe(q);
			return l;
		};
		const vul = (q: CanvasRenderingContext2D) => q.fillText(tekst, B / 2, basis);
		const lijn = (q: CanvasRenderingContext2D) => q.strokeText(tekst, B / 2, basis);
		const verloop = (q: CanvasRenderingContext2D, ...kleuren: string[]) => {
			const v = q.createLinearGradient(0, basis - n * 0.8, 0, basis + n * 0.14);
			kleuren.forEach((k, i) => v.addColorStop(i / (kleuren.length - 1), k));
			return v;
		};

		const diep = hoofd ? 0.045 : 0.03;
		const rand = laag((q) => {
			q.lineWidth = n * (hoofd ? 0.1 : 0.13);
			q.strokeStyle = '#2a1004';
			lijn(q);
			vul(q);
		});
		x.save();
		x.shadowColor = 'rgba(4,6,30,.85)';
		x.shadowBlur = 36;
		x.shadowOffsetY = 16;
		x.drawImage(rand, 0, n * diep);
		x.restore();

		const kant = (kleur: string) =>
			laag((q) => {
				q.lineWidth = n * 0.035;
				q.strokeStyle = q.fillStyle = kleur;
				lijn(q);
				vul(q);
			});
		const onder = kant('#5c2708');
		const boven = kant('#8a4310');
		for (let k = Math.ceil(n * diep); k >= 0; k -= 2)
			x.drawImage(k > n * diep * 0.5 ? onder : boven, 0, k);

		x.drawImage(
			laag((q) => {
				q.fillStyle = verloop(q, '#fffbe0', '#ffe07a', '#e09a1c', '#a85a0c', '#f7c04a');
				vul(q);
				q.globalCompositeOperation = 'source-atop';
				q.lineWidth = n * 0.022;
				q.strokeStyle = 'rgba(255,250,215,.85)';
				lijn(q);
			}),
			0,
			0
		);

		if (hoofd) {
			// sneeuw op de bovenrand van elke letter
			const rand = laag((q) => {
				q.fillStyle = '#fff';
				vul(q);
				q.globalCompositeOperation = 'destination-out';
				q.fillText(tekst, B / 2, basis + n * 0.034);
			});
			const sneeuw = laag((q) => {
				q.filter = 'blur(1.6px)';
				q.drawImage(rand, 0, 0);
				q.drawImage(rand, 0, 0);
				q.filter = 'none';
				q.globalCompositeOperation = 'source-in';
				q.fillStyle = verloop(q, '#ffffff', '#eaf4ff', '#c9dcf7');
				q.fillRect(0, 0, B, H);
			});
			x.save();
			x.shadowColor = 'rgba(60,90,160,.7)';
			x.shadowBlur = 3;
			x.shadowOffsetY = 3;
			x.drawImage(sneeuw, 0, -n * 0.012);
			x.restore();
			continue;
		}
		// een gouden streep met een ruitje aan beide kanten
		x.font = KLEIN(n);
		const half = x.measureText(tekst).width / 2 + 46;
		const hoog = basis - n * 0.34;
		for (const kant of [-1, 1]) {
			const a = B / 2 + kant * half;
			const e = B / 2 + kant * Math.min(B / 2 - 40, half + 190);
			const v = x.createLinearGradient(a, 0, e, 0);
			v.addColorStop(0, '#ffe07a');
			v.addColorStop(1, 'rgba(255,200,90,0)');
			x.fillStyle = v;
			x.fillRect(Math.min(a, e), hoog, Math.abs(e - a), 6);
			x.save();
			x.translate(a, hoog + 3);
			x.rotate(Math.PI / 4);
			x.fillStyle = '#ffe07a';
			x.fillRect(-10, -10, 20, 20);
			x.restore();
		}
	}
	return c.toDataURL('image/webp', 0.92);
}

export function titelHunt(naam: string): Promise<string> {
	let u = gemaakt.get(naam);
	if (!u) {
		letters ??= laadLetters();
		u = letters.then(() => teken(naam));
		gemaakt.set(naam, u);
	}
	return u;
}
