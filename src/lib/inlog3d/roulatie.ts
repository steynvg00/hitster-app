// Welk logo is aan de beurt? Elk bezoek aan het inlogscherm het volgende van de zes, elk met zijn eigen
// achtergrond. De keuze blijft staan, zodat na terugkomst van Google hetzelfde logo zijn entree speelt.

export const SCHERMEN = [
	{ stijl: 'uitroep', achtergrond: 'eigenUitroep', rust: 0.3 },
	{ stijl: 'spiraal', achtergrond: 'eigenSpiraal', rust: 0.35 },
	{ stijl: 'shatter', achtergrond: 'eigenShatter', rust: 0.45 },
	{ stijl: 'twist', achtergrond: 'eigenTwist', rust: 0.5 },
	{ stijl: 'spin', achtergrond: 'eigenSpin', rust: 0.4 },
	{ stijl: 'drip', achtergrond: 'eigenDrip', rust: 0.35 }
] as const;

const SLEUTEL = 'mixup_inlogscherm';

/** Cookie die zegt: net ingelogd, speel één keer de entree van het logo boven het dashboard. */
export const KNAL_COOKIE = 'mixup_knal';

function lees(): number {
	try {
		const n = parseInt(localStorage.getItem(SLEUTEL) ?? '', 10);
		return n >= 0 && n < SCHERMEN.length ? n : -1;
	} catch {
		return -1;
	}
}

export function volgendScherm() {
	const n = (lees() + 1) % SCHERMEN.length;
	try {
		localStorage.setItem(SLEUTEL, String(n));
	} catch {
		// geen opslag (privévenster): dan steeds een willekeurig scherm
		return SCHERMEN[Math.floor(Math.random() * SCHERMEN.length)];
	}
	return SCHERMEN[n];
}

export const huidigScherm = () => SCHERMEN[Math.max(0, lees())];
