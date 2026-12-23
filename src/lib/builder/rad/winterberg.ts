/**
 * De drie raderen van Winterberg 2027 (winterberg/rad/rad-ontwerp.md, v1):
 * startrad (8 vakken, 3–6 munten), gewone tegel (8), kans groen (12) en
 * kans goud (12). Vakvolgorde en
 * kleuren uit de mockup; elk vak even groot, dus elk vak 1/n kans.
 *
 * Effecten (data, de Winterberg-spelregels passen ze toe):
 *   coins { amount }                 munten erbij of eraf (nooit onder 0)
 *   steps { amount }                 meteen gratis lopen
 *   item  { item: 'bobslee_turbo' }  voor de volgende beurt
 *   swap  { what: 'secret'|'skill', mode: 'blind'|'choose3'|'team' }
 *   none
 */
import type { RadConfig, Segment } from './types.ts';

const I = '/themes/winterberg/rad';

type Def = Omit<Segment, 'id'>;

const coins = (n: number, icon?: string): Def => ({
	label: n > 0 ? `+${n}` : n === 0 ? '0' : `−${-n}`,
	sub: n === 0 ? 'niets' : Math.abs(n) === 1 ? 'munt' : 'munten',
	icon,
	title: n === 0 ? 'Niets' : `+${n} ${n === 1 ? 'munt' : 'munten'}`,
	text: n === 0 ? 'Geen munten deze keer.' : `Pak ${n} ${n === 1 ? 'munt' : 'munten'} uit de bank.`,
	effect: n === 0 ? { kind: 'none' } : { kind: 'coins', amount: n }
});

const STEP_NOTE =
	'De tegel waar je stopt doet niets, behalve een skihut, lootbox of speciale plek.';
const SECRET_NOTE = 'Wat je met de oude kaart al verdiende, hou je.';

const O: Record<string, Def> = {
	n0: coins(0),
	n1: coins(1),
	n2: coins(2),
	g1: coins(1, `${I}/pouch.png`),
	g2: coins(2, `${I}/pouch.png`),
	g3: coins(3, `${I}/pouch.png`),
	gm: {
		label: '−1',
		icon: `${I}/storm.png`,
		title: 'Lekke skipas',
		text: 'Lever 1 munt in. Heb je er geen, dan gebeurt er niets.',
		effect: { kind: 'coins', amount: -1 },
		fill: '#3a2a2a',
		ink: '#f3c9bd'
	},
	gs: {
		label: '+2 stap',
		icon: `${I}/snowboard.png`,
		title: '+2 gratis stappen',
		text: 'Loop meteen 2 stappen zonder te betalen (een lift telt als 2).',
		note: STEP_NOTE,
		effect: { kind: 'steps', amount: 2 }
	},
	turbo: {
		label: 'Turbo',
		icon: `${I}/sled.png`,
		title: 'Bobslee-turbo',
		text: 'Neem dit item. Volgende beurt is elke munt 2 stappen waard, en je mag 2× zo ver.',
		effect: { kind: 'item', item: 'bobslee_turbo' }
	},
	gk: {
		label: 'Secret',
		icon: `${I}/keyhole.png`,
		title: 'Secret wisselen',
		text: 'Verplicht: leg 1 van je 2 secrets af, behaald of niet. Trek blind een nieuwe van de stapel.',
		note: SECRET_NOTE,
		effect: { kind: 'swap', what: 'secret', mode: 'blind' }
	},
	gl: {
		label: 'Skill',
		icon: `${I}/ticket.png`,
		title: 'Skill wisselen',
		text: 'Ruil je skill-pas blind met een pas uit de pot.',
		note: 'Geen pot (alleen 4 skills in het spel)? Ruil dan met een team naar keuze.',
		effect: { kind: 'swap', what: 'skill', mode: 'blind' }
	},
	o4: coins(4, `${I}/pouch.png`),
	s3: coins(3, `${I}/pouch.png`),
	s4: coins(4, `${I}/pouch.png`),
	s5: coins(5, `${I}/piggy.png`),
	s6: coins(6, `${I}/chest.png`),
	o6: {
		label: '+6',
		icon: `${I}/chest.png`,
		title: 'Schatkist! +6',
		text: 'Pak 6 munten uit de bank.',
		effect: { kind: 'coins', amount: 6 },
		fill: '#8a6118',
		ink: '#fff3c8'
	},
	om: {
		label: '−2',
		icon: `${I}/storm.png`,
		title: 'Sneeuwstorm',
		text: 'Lever 2 munten in (nooit onder 0).',
		effect: { kind: 'coins', amount: -2 },
		fill: '#3a2230',
		ink: '#f3c9bd'
	},
	os: {
		label: '+3 stap',
		icon: `${I}/snowboard.png`,
		title: '+3 gratis stappen',
		text: 'Loop meteen 3 stappen zonder te betalen (een lift telt als 2).',
		note: STEP_NOTE,
		effect: { kind: 'steps', amount: 3 }
	},
	ok: {
		label: 'Secret',
		icon: `${I}/keyhole.png`,
		title: 'Secret kiezen',
		text: 'Verplicht: leg 1 van je 2 secrets af, behaald of niet. Trek er 3 van de stapel, kies er 1, de rest gaat onderop.',
		note: SECRET_NOTE,
		effect: { kind: 'swap', what: 'secret', mode: 'choose3' }
	},
	ol: {
		label: 'Skill',
		icon: `${I}/ticket.png`,
		title: 'Skill ruilen',
		text: 'Ruil je skill-pas met een team naar keuze. Zij krijgen de jouwe.',
		effect: { kind: 'swap', what: 'skill', mode: 'team' }
	}
};

function build(seq: string[], colors: Partial<Record<string, [string, string]>> = {}): Segment[] {
	return seq.map((code, i) => {
		const d = O[code];
		const c = colors[code];
		return { ...d, id: `${code}-${i}`, ...(c ? { fill: c[0], ink: c[1] } : {}) };
	});
}

export const RAD_GEWOON: RadConfig = {
	id: 'gewoon',
	name: 'Gewone tegel',
	sub: '8 vakken. Landen op een gewone tegel: draai en pak munten.',
	segments: build(['n1', 'n0', 'n1', 'n2', 'n1', 'n0', 'n1', 'n2'], {
		n0: ['#47301c', '#f3e3b5'],
		n1: ['#f3e3b5', '#47301c'],
		n2: ['#8a2a1f', '#f3e3b5']
	}),
	palette: [['#f3e3b5', '#47301c']],
	rim: ['#7a5129', '#3b2613'],
	peg: '#e8c46a',
	hub: 'M!XUP'
};

export const RAD_GROEN: RadConfig = {
	id: 'groen',
	name: 'Kans groen',
	sub: '12 vakken. Klein en veilig: vooral munten, soms een wissel.',
	segments: build(['g2', 'gk', 'g1', 'gs', 'g2', 'gl', 'gm', 'g3', 'gs', 'gk', 'g2', 'turbo']),
	palette: [
		['#1f4a35', '#f3e3b5'],
		['#2f6b4c', '#f3e3b5']
	],
	rim: ['#7a5129', '#3b2613'],
	peg: '#e8c46a',
	hub: 'M!XUP'
};

export const RAD_GOUD: RadConfig = {
	id: 'goud',
	name: 'Kans goud',
	sub: '12 vakken. Groter en wilder: meer munten, je kiest zelf bij een wissel.',
	segments: build(['o4', 'ok', 'turbo', 'ol', 'os', 'om', 'o4', 'ok', 'o6', 'ol', 'os', 'turbo']),
	palette: [
		['#16233f', '#f6dc8f'],
		['#22345a', '#f6dc8f']
	],
	rim: ['#f0cd70', '#8a6118'],
	peg: '#fff3c8',
	hub: 'M!XUP'
};

/** Eerste beurt: elk team begint met 0 munten en draait voor 3 tot 6. */
export const RAD_START: RadConfig = {
	id: 'start',
	name: 'Startrad',
	sub: 'Eerste beurt: 3 tot 6 munten om mee te beginnen.',
	segments: build(['s3', 's4', 's5', 's6', 's3', 's4', 's5', 's6']),
	palette: [
		['#f3e3b5', '#47301c'],
		['#8a2a1f', '#f3e3b5']
	],
	rim: ['#f0cd70', '#8a6118'],
	peg: '#fff3c8',
	hub: 'M!XUP'
};

export const WINTERBERG_RADEREN: Record<string, RadConfig> = {
	start: RAD_START,
	gewoon: RAD_GEWOON,
	groen: RAD_GROEN,
	goud: RAD_GOUD
};
