/**
 * Familie-editie · ONTWIKKEL-SEED. Alles hieronder is PLACEHOLDER.
 *
 *   namen       de echte 15 namen
 *   teams       PLACEHOLDER-indeling 4+4+3+3, Steyn los (team_slug null)
 *   foto's      neutrale avatars (static/familie-placeholder/). De
 *               bestandsnamen zijn willekeurig: een foto-URL mag nooit
 *               verraden wie erop staat
 *   zinnen      neutrale zinnen met "[PLACEHOLDER]" ervoor, zonder namen
 *
 * Wordt ingeladen via familie_set_people (spelleider, alleen in dev) en door
 * tests/bots/verify-familie-challenges.ts. De echte foto's en zinnen komen
 * later via het formulier.
 */
import type { TeamSlug } from '../types.ts';
import type { FactKind } from './types.ts';

export type SeedPerson = {
	name: string;
	team_slug: TeamSlug | null;
	facts: { kind: FactKind; value: string; is_placeholder: true }[];
};

const P = (file: string) => `/familie-placeholder/${file}.svg`;
const Q = (s: string) => `[PLACEHOLDER] ${s}`;

const RAW: [name: string, team: TeamSlug | null, photo: string, quotes: [string, string]][] = [
	[
		'Steyn',
		null,
		'1cd43854',
		['Nog één afdaling en dan stoppen we echt.', 'Wie heeft de laatste koffie gepakt?']
	],
	[
		'Johan',
		'kahler-asten',
		'ff5f54b5',
		['Dat had ik zelf ook kunnen bedenken.', 'Eerst eten, dan praten.']
	],
	[
		'Josta',
		'kahler-asten',
		'61d0c58e',
		['Ik zei het toch al vanochtend.', 'Wie doet er mee met een spelletje?']
	],
	[
		'Yara',
		'kahler-asten',
		'c7ff656a',
		['Mag de muziek iets harder?', 'Volgend jaar gaan we naar de zon.']
	],
	[
		'Sophie',
		'kahler-asten',
		'717b7614',
		['Ik heb het al drie keer gevraagd.', 'Wie heeft mijn handschoenen gezien?']
	],
	[
		'Coby',
		'bremberg',
		'238ddb2a',
		['Even rustig aan, het is vakantie.', 'Zullen we nog een rondje?']
	],
	[
		'Jacotine',
		'bremberg',
		'f577ec0e',
		['Ik weet precies hoe het zit.', 'Dat is toch geen weer om binnen te zitten.']
	],
	['Evert', 'bremberg', '9a6dbf0a', ['Dat regelen we morgen wel.', 'Wie wil er nog iets drinken?']],
	[
		'Maria',
		'bremberg',
		'ccfe98ae',
		['Eerst de afwas, dan het spel.', 'Ik ben er klaar voor, jullie ook?']
	],
	[
		'Sjoerd',
		'surenberg',
		'e20f2f91',
		['Volgens mij is dit een kortere weg.', 'Ik doe nog één poging.']
	],
	[
		'Oona',
		'surenberg',
		'5751c6a6',
		['Wanneer gaan we weer naar buiten?', 'Ik wil ook een keer winnen.']
	],
	[
		'Brigitte',
		'surenberg',
		'74c4ad81',
		['Niet zo hard rennen in de gang.', 'Wie heeft er zin in warme chocolademelk?']
	],
	[
		'Martijn',
		'poppenberg',
		'291d1cbb',
		['Dit is echt de laatste keer.', 'Laten we eerst de regels lezen.']
	],
	[
		'Paulina',
		'poppenberg',
		'86caece2',
		['Ik heb een heel goed plan.', 'Kunnen we niet gewoon de lift nemen?']
	],
	[
		'Tim',
		'poppenberg',
		'17bfd16f',
		['Dat telt niet, opnieuw.', 'Ik heb honger, wat eten we vanavond?']
	]
];

/**
 * De familie zonder feiten: namen en (PLACEHOLDER-)teamindeling. Hiermee maakt
 * de spelleider in productie de 15 personen en hun formulierlinks aan; de
 * foto's en zinnen komen dan uit het formulier.
 */
export const FAMILIE_ROSTER: SeedPerson[] = RAW.map(([name, team_slug]) => ({
	name,
	team_slug,
	facts: []
}));

export const DEV_SEED_PEOPLE: SeedPerson[] = RAW.map(([name, team_slug, photo, quotes]) => ({
	name,
	team_slug,
	facts: [
		{ kind: 'photo', value: P(photo), is_placeholder: true },
		...quotes.map((q) => ({ kind: 'quote' as const, value: Q(q), is_placeholder: true as const }))
	]
}));
