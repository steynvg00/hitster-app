/**
 * Winterberg (Treasure Hunt): teams, kaarten, minigames en spelregels voor de console.
 * De waarden en sleutels zijn die van het spel zelf (static/winterberg/leeft/spel/regels.js en
 * kaarten.json). Verandert daar iets, pas het dan ook hier aan.
 */
/** De naam van het spel dat voor iedereen klaarstaat. */
export const SPELNAAM = 'De verloren schat van Winterberg';

export const TEAMS = [
	{ slug: 'kahler-asten', naam: 'Kahler Asten', bestand: 'kahlerasten', kleur: '#4f8f86' },
	{ slug: 'bremberg', naam: 'Bremberg', bestand: 'bremberg', kleur: '#8fb4d8' },
	{ slug: 'surenberg', naam: 'Sürenberg', bestand: 'surenberg', kleur: '#c98a3a' },
	{ slug: 'poppenberg', naam: 'Poppenberg', bestand: 'poppenberg', kleur: '#a8242b' }
] as const;
/** Zoveel naamvelden per team: 4, 4, 3 en 3, samen 14 personen. */
export const PLEKKEN = [4, 4, 3, 3];

export const BEELD = '/winterberg/leeft/spel';
export const teamBeeld = (naam: string) =>
	`${BEELD}/teams/${TEAMS.find((t) => t.naam === naam)?.bestand ?? 'kahlerasten'}.jpg`;

export const KARAKTERS = [
	['vroegboeker', 'Vroegboeker'],
	['helikopter', 'Helikopter'],
	['gastekarte', 'Gästekarte'],
	['freerider', 'Freerider'],
	['gps-tracker', 'GPS-tracker'],
	['huttenwirt', 'Hüttenwirt'],
	['pistenbully', 'Pistenbully']
].map(([id, naam]) => ({ id: `skill-${id}`, naam }));
export const AVONTUUR = [
	['langlaufer', 'Langlaufer'],
	['bushopper', 'Bushopper'],
	['thuisberg', 'Thuisberg'],
	['schatjager', 'Schatjager'],
	['gelukszoeker', 'Gelukszoeker'],
	['verkenner', 'Verkenner'],
	['spaarvarken', 'Spaarvarken'],
	['huttenprofi', 'Hüttenprofi'],
	['bobbaan-held', 'Bobbaan-held'],
	['rodelkoning', 'Rodelkoning']
].map(([id, naam]) => ({ id: `secret-${id}`, naam }));
export const SABOTAGE = [
	['lift-kapot', 'Lift kapot'],
	['busstaking', 'Busstaking'],
	['sneeuwstorm', 'Sneeuwstorm'],
	['zakkenroller', 'Zakkenroller'],
	['verkeerde-bordjes', 'Verkeerde bordjes'],
	['uitdager', 'Uitdager']
].map(([id, naam]) => ({ id: `secret-${id}`, naam }));
export const GEHEIM = [...AVONTUUR, ...SABOTAGE];
/** Het spel deelt vast twee geheime opdrachten per team uit. */
export const GEHEIM_PER_TEAM = 2;

export type Minigame = { id: string; naam: string; nodig: string; beeld: string | null };
const mini = (id: string, naam: string, nodig: string, beeld: string | null = id): Minigame => ({
	id,
	naam,
	nodig,
	beeld
});
export const MINIGAMES: Minigame[] = [
	mini('bobbaan', 'Bobbaan', 'Tv en telefoons'),
	mini('rodelbaan', 'Rodelbaan', 'Tv met camera'),
	mini('halfpipe', 'Halfpipe', 'Tv met camera'),
	mini('slalom', 'Skislalom', 'Tv met twee controllers'),
	mini('langlauf', 'Langlauf', 'iPad of controllers'),
	mini('feesthut', 'Feesthut', 'Koptelefoon en microfoon'),
	mini('boswachter', 'Boswachtershuisje', 'iPad', 'dieren'),
	mini('mijn', 'Mijn', 'Nog niet speelbaar', null)
];
/** De minigame op het grote scherm; `telefoon` is de pagina voor wie meedoet. */
export const miniLink = (gameId: string, id: string, test = false) =>
	`/winterberg/mini/index.html?spel=${gameId}${test ? '&test=1' : ''}#${minigame(id)?.beeld ?? id}`;
/** Bij deze minigames doet iedereen mee met de eigen telefoon. */
export const MET_TELEFOON = ['bobbaan', 'rodelbaan'];
export const minigame = (id: string | null | undefined) => MINIGAMES.find((m) => m.id === id);

type Keus = readonly [waarde: string | number, tekst: string];
export type Regel = { id: string; naam: string; keuzes: readonly Keus[] };
const getal = (id: string, naam: string, l: number[]): Regel => ({
	id,
	naam,
	keuzes: l.map((n) => [n, String(n)])
});
const keus = (id: string, naam: string, keuzes: Keus[]): Regel => ({ id, naam, keuzes });

/** Alles wat het spel laat instellen, gegroepeerd zoals in de console. */
export const REGELS: { kop: string; regels: Regel[] }[] = [
	{
		kop: 'Munten en stappen',
		regels: [
			getal('startmunten', 'Munten bij de start (0 is eerst aan het rad)', [0, 1, 2, 3, 4, 5, 6]),
			getal('stappen', 'Stappen per beurt, maximaal', [3, 4, 5, 6]),
			getal('lift', 'Een lift kost', [1, 2, 3]),
			getal('bus', 'Een busrit kost, per halte', [0, 1, 2]),
			keus('boosts', 'Boosts kopen met munten', [
				['ja', 'Ja'],
				['nee', 'Alleen uit lootboxen']
			]),
			getal('pExtra', 'Boost Vers gewaxt kost', [1, 2, 3, 4]),
			getal('pLift', 'Boost Dagskipas kost', [1, 2, 3, 4]),
			getal('pTaxi', 'Boost Sneeuwtaxi kost', [2, 3, 4, 5, 6]),
			getal('pSchild', 'Boost Geluksklaver kost', [1, 2, 3, 4])
		]
	},
	{
		kop: 'Skihutten en minigames',
		regels: [
			keus('hutStukken', 'Schatstukken per bezoek', [
				['een', 'Eén stuk per opdracht'],
				['alle', 'Alle stukken die er liggen']
			]),
			keus('hutBlijf', 'Tweede opdracht in dezelfde skihut', [
				['ja', 'Blijven mag, kost een beurt'],
				['nee', 'Eerst weg, later terug']
			]),
			keus('hutFoutStuk', 'Fout antwoord geeft ook een schatstuk', [
				['ja', 'Ja, maar minder munten'],
				['nee', 'Nee, later opnieuw']
			]),
			getal('hutGoed', 'Goed antwoord, munten', [2, 3, 4, 5]),
			getal('hutFout', 'Fout antwoord, munten', [0, 1, 2]),
			getal('bobPrijs', 'Minigame winnen, munten', [1, 2, 3, 4, 5, 6]),
			keus('lijst', 'Ranglijst, munten voor plek 1 tot 4', [
				['3-2-1-1', '3, 2, 1 en 1'],
				['4-3-2-1', '4, 3, 2 en 1'],
				['5-3-2-1', '5, 3, 2 en 1'],
				['3-2-1-0', '3, 2, 1 en 0']
			])
		]
	},
	{
		kop: 'De schat',
		regels: [
			keus('verdeling', 'Welk schatstuk ligt waar', [
				['team', 'Voor elk team anders'],
				['zelfde', 'Voor elk team gelijk']
			]),
			keus('schat', 'Graafplek van de schat', [
				['?', 'Verrassing'],
				...Array.from({ length: 40 }, (_, i): Keus => [String(i + 1), `Plek ${i + 1}`])
			]),
			getal('mis', 'Mis graven kost, naast de beurt', [0, 1, 2, 3]),
			keus('kist', 'Kist zonder sleutel', [
				['iedereen', 'Blijft voor iedereen staan'],
				['eigen', 'Alleen voor de vinder']
			]),
			keus('transport', 'Graafmiddel', [
				['schep', 'Schep'],
				['sneeuwscooter', 'Sneeuwscooter']
			])
		]
	}
];

export type Regels = Record<string, string | number>;
/** Gelijk aan Regels.DEFAULTS in het spel. */
export const STANDAARD: Regels = {
	startmunten: 0,
	stappen: 4,
	pad: 1,
	bus: 1,
	lift: 2,
	hutGoed: 3,
	hutFout: 1,
	hutStukken: 'een',
	hutFoutStuk: 'ja',
	hutBlijf: 'ja',
	boosts: 'ja',
	pExtra: 2,
	pLift: 2,
	pTaxi: 4,
	pSchild: 2,
	mis: 0,
	bobPrijs: 3,
	lijst: '3-2-1-1',
	schat: '?',
	verdeling: 'team',
	kist: 'iedereen',
	transport: 'schep'
};

/** Houdt alleen keuzes over die het spel kent. */
export function geldigeRegels(o: unknown): Regels {
	const uit: Regels = {};
	if (!o || typeof o !== 'object') return uit;
	for (const { regels } of REGELS)
		for (const r of regels) {
			const v = (o as Record<string, unknown>)[r.id];
			const k = r.keuzes.find(([w]) => String(w) === String(v));
			if (k) uit[r.id] = k[0];
		}
	return uit;
}

export const BORDEN: Record<string, string> = {
	wereld: 'Winterberg leeft',
	main: 'Mijn indeling',
	'voorstel-2912': 'Voorstel 29-12',
	'voorstel-2412': 'Voorstel 24-12',
	'voorstel-2112': 'Voorstel 21-12'
};

/** Waar een minigame in de 3D-wereld staat: de namen van `__naarPlek` in wereld.js. */
export const IN_WERELD: Record<string, string> = {
	bobbaan: 'bob',
	rodelbaan: 'rodel',
	langlauf: 'lang',
	halfpipe: 'half',
	slalom: 'slalom',
	feesthut: 'feesthut',
	mijn: 'mijn',
	boswachter: 'boswachter'
};
/** Momenten om los te testen. De sleutels zijn die van TESTS in static/winterberg/leeft/spel/play.js. */
export const BORDTESTS: { kop: string; tests: [id: string, naam: string, uitleg: string][] }[] = [
	{
		kop: 'Tegels en rad',
		tests: [
			['begin', 'Eerste beurt', 'Kaarten bekijken en aan het rad draaien'],
			['skihut', 'Skihut', 'Vraag beantwoorden en schatstuk krijgen'],
			['rad', 'Gewoon rad', 'Een team landt op een rad-tegel'],
			['kans_groen', 'Kans groen', 'Het groene kansrad'],
			['kans_goud', 'Kans goud', 'Het gouden kansrad'],
			['loot', 'Lootbox', 'Een dichte lootbox openen'],
			['boosts', 'Boosts', 'Boosts kopen en gebruiken'],
			['nul', 'Geen munten meer', 'Eerst aan het rad']
		]
	},
	{
		kop: 'De schat',
		tests: [
			['zoek', 'Graafplekken wegstrepen', 'De GPS met alleen X en Z'],
			['gps', 'GPS met alle hints', 'Er blijft één graafplek over'],
			['sein', 'Coördinaat gesignaleerd', 'De GPS vangt een Y op'],
			['graaf', 'Graven', 'Op de goede plek, met alles bij je'],
			['mis', 'Mis graven', 'Met een schep op de verkeerde plek'],
			['kist', 'Kist zonder sleutel', 'Opgraven kan, openen niet'],
			['einde', 'Einduitslag', 'Het winscherm']
		]
	},
	{
		kop: 'Kaarten en wereld',
		tests: [
			['menu', 'Een kaart uitproberen', 'Kies onderaan de lijst een kaart'],
			['wereld', 'Winterberg bekijken', 'Vrij rondkijken in de 3D-wereld']
		]
	}
];
