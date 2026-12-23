/**
 * Intakeformulieren voor Winterberg 2027.
 *
 *   FAMILIE_INTAKE  het echte formulier achter /familie/formulier/[token]:
 *                   dezelfde twee vragen als het formulier uit 0085 (kinderfoto
 *                   en stopzin), zodat de challenges ze blijven vinden. De echte
 *                   vragen komen later; ze erbij zetten = hier een regel.
 *   DEMO_INTAKE     alle 28 veldtypes, voor /familie/voorbeeld/formulier.
 *                   De vragen zijn VOORBEELDEN.
 */
import type { IntakeConfig } from './types.ts';

const T = '/themes/winterberg';

const COMMON = {
	welcome: {
		title: 'Hoi {naam}!',
		lines: [
			'Een paar vragen over jou, voor het spel in Winterberg.',
			'Niemand ziet je antwoorden vóór het spel, ook de spelleider niet.',
			'Weet je iets niet? Dan sla je het gewoon over.'
		],
		button: 'Beginnen'
	},
	review: { title: 'Alles goed zo?', button: 'Versturen' },
	sent: {
		title: 'Dank je wel!',
		lines: [
			'Je antwoorden zijn binnen. Je kunt dit scherm sluiten.',
			'Wil je nog iets veranderen? Open dan gewoon weer je link.'
		]
	},
	locked: {
		title: 'Bedankt!',
		lines: ['Het spel begint bijna. Je antwoorden staan vast.']
	}
};

export const FAMILIE_INTAKE: IntakeConfig = {
	id: 'familie',
	...COMMON,
	welcome: {
		...COMMON.welcome,
		lines: ['Twee vragen, een paar minuten.', ...COMMON.welcome.lines.slice(1)]
	},
	fields: [
		{
			id: 'kinderfoto',
			type: 'old_photo',
			eyebrow: 'Over jou',
			label: 'Een foto van jezelf als baby of kind',
			help: 'Hoe jonger, hoe leuker. Liefst alleen jij erop. We maken hem kleiner en halen de plek en datum eruit.',
			required: true,
			fact: 'photo'
		},
		{
			id: 'stopzin',
			type: 'quote',
			eyebrow: 'Over jou',
			label: 'Welke zin zeg jij altijd?',
			help: 'Kort en herkenbaar. Je eigen naam hoeft er niet in.',
			placeholder: 'Eerst koffie, dan praten.',
			maxLength: 120,
			required: true,
			fact: 'quote'
		}
	]
};

export const DEMO_INTAKE: IntakeConfig = {
	id: 'demo',
	...COMMON,
	fields: [
		{
			id: 'bijnaam',
			type: 'short_text',
			eyebrow: 'Over jou',
			label: 'Hoe noemt de familie jou?',
			placeholder: 'Typ hier…',
			size: 'klein'
		},
		{
			id: 'verhaal',
			type: 'long_text',
			eyebrow: 'Over jou',
			label: 'Wat is je mooiste vakantieherinnering?',
			help: 'Een paar zinnen is genoeg.',
			size: 'groot',
			placeholder: 'Typ hier…'
		},
		{
			id: 'schoenmaat',
			type: 'number',
			eyebrow: 'Getal',
			label: 'Welke schoenmaat heb je?',
			min: 15,
			max: 50,
			step: 1
		},
		{
			id: 'verjaardag',
			type: 'date',
			eyebrow: 'Datum',
			label: 'Wanneer ben je jarig?',
			min: '1925-01-01',
			max: '2026-12-31'
		},
		{
			id: 'drankje',
			type: 'choice',
			eyebrow: 'Kies er één',
			label: 'Wat drink je in de skihut?',
			options: [
				{ id: 'gluhwein', label: 'Glühwein' },
				{ id: 'bier', label: 'Bier' },
				{ id: 'chocomel', label: 'Warme chocomel' },
				{ id: 'anders', label: 'Iets anders', other: true }
			]
		},
		{
			id: 'hobbys',
			type: 'multi_choice',
			eyebrow: 'Kies er een paar',
			label: 'Wat doe je graag in de sneeuw?',
			max: 3,
			options: [
				{ id: 'skien', label: 'Skiën' },
				{ id: 'sleeen', label: 'Sleeën' },
				{ id: 'wandelen', label: 'Wandelen' },
				{ id: 'binnen', label: 'Binnen bij de kachel' },
				{ id: 'sneeuwpop', label: 'Sneeuwpop bouwen' }
			]
		},
		{
			id: 'koffie_thee',
			type: 'binary',
			eyebrow: 'Dit of dat',
			label: 'Koffie of thee?',
			options: [
				{ id: 'koffie', label: 'Koffie' },
				{ id: 'thee', label: 'Thee' }
			]
		},
		{
			id: 'team_icoon',
			type: 'image_choice',
			eyebrow: 'Kies een plaatje',
			label: 'Welk vaandel past bij jou?',
			options: [
				{ id: 'toren', label: 'De toren', image: `${T}/intake/icon_kahlerasten.png` },
				{ id: 'gondel', label: 'De gondel', image: `${T}/intake/icon_bremberg.png` },
				{ id: 'skis', label: 'De ski’s', image: `${T}/intake/icon_surenberg.png` },
				{ id: 'lantaarn', label: 'De lantaarn', image: `${T}/intake/icon_poppenberg.png` }
			]
		},
		{
			id: 'winterfavoriet',
			type: 'ranking',
			eyebrow: 'Op volgorde',
			label: 'Zet op volgorde: wat vind je het leukst?',
			help: 'Gebruik de pijltjes. Bovenaan = het leukst.',
			items: [
				{ id: 'sneeuw', label: 'Verse sneeuw' },
				{ id: 'kerst', label: 'Kerstmarkt' },
				{ id: 'haard', label: 'Open haard' },
				{ id: 'apres', label: 'Après-ski' }
			]
		},
		{
			id: 'lengte',
			type: 'slider',
			eyebrow: 'Hoe lang ben je?',
			label: 'Hoe lang ben je?',
			min: 100,
			max: 210,
			step: 1,
			unit: 'cm',
			display: 'height',
			start: 170
		},
		{
			id: 'skikunst',
			type: 'rating',
			eyebrow: 'Schaal',
			label: 'Hoe goed kun je skiën?',
			max: 5,
			style: 'stars'
		},
		{
			id: 'zin',
			type: 'emoji_scale',
			eyebrow: 'Hoe voel je je?',
			label: 'Hoeveel zin heb je in het weekend?',
			labels: ['Slaap', 'Mwah', 'Gaat wel', 'Leuk', 'Heel leuk', 'Kan niet wachten']
		},
		{
			id: 'zeker',
			type: 'percent',
			eyebrow: 'Percentage',
			label: 'Hoe zeker weet je dat jij de sneeuwpopwedstrijd wint?'
		},
		{
			id: 'waarheden',
			type: 'two_truths',
			eyebrow: '2 waarheden, 1 leugen',
			label: 'Schrijf twee dingen die waar zijn en één die verzonnen is.',
			help: 'Tik daarna aan welke de leugen is.',
			size: 'groot'
		},
		{
			id: 'geheim',
			type: 'secret_fact',
			eyebrow: 'Nooit geraden',
			label: 'Wat weet niemand van jou?',
			placeholder: 'Typ hier…',
			size: 'middel'
		},
		{
			id: 'uitspraak',
			type: 'quote',
			eyebrow: 'Wie zei dit?',
			label: 'Welke uitspraak hoort echt bij jou?',
			placeholder: 'Typ hier…'
		},
		{
			id: 'eerste_val',
			type: 'prediction',
			eyebrow: 'Voorspelling',
			label: 'Wie valt als eerste in de sneeuw?',
			excludeSelf: false
		},
		{
			id: 'lijkt_op',
			type: 'pick_person',
			eyebrow: 'Kies een persoon',
			label: 'Wie lijkt het meest op jou?',
			excludeSelf: true
		},
		{
			id: 'nooit_ski',
			type: 'never_have_i',
			eyebrow: 'Ik heb nog nooit…',
			label: 'Ik heb nog nooit…',
			statement: '…op ski’s gestaan.'
		},
		{
			id: 'raad_eten',
			type: 'guess_group',
			eyebrow: 'Raad mijn antwoord',
			label: 'Wat is het lekkerste wintereten?',
			ownLabel: 'Wat vind jij?',
			guessLabel: 'Wat zegt de meerderheid?',
			options: [
				{ id: 'fondue', label: 'Kaasfondue' },
				{ id: 'erwtensoep', label: 'Erwtensoep' },
				{ id: 'stamppot', label: 'Stamppot' },
				{ id: 'oliebol', label: 'Oliebollen' }
			]
		},
		{ id: 'foto', type: 'photo', eyebrow: 'Foto', label: 'Een foto van jou in de sneeuw' },
		{
			id: 'babyfoto',
			type: 'old_photo',
			eyebrow: 'Oude foto',
			label: 'Een foto van jezelf als baby of kind',
			help: 'We maken hem kleiner en halen de plek en datum eruit.'
		},
		{
			id: 'neurie',
			type: 'voice',
			eyebrow: 'Spraakopname',
			label: 'Neurie je favoriete winterliedje',
			help: 'Hooguit 30 seconden. Je kunt het opnieuw doen.',
			maxSeconds: 30
		},
		{
			id: 'tekening',
			type: 'drawing',
			eyebrow: 'Tekening',
			label: 'Teken een sneeuwpop',
			help: 'Met je vinger op het scherm.',
			size: 'groot'
		},
		{
			id: 'liedje',
			type: 'song',
			eyebrow: 'Liedje',
			label: 'Welk liedje moet er op het feest gedraaid worden?'
		},
		{
			id: 'geboorteplek',
			type: 'map_point',
			eyebrow: 'Kaart',
			label: 'Waar ben je geboren?',
			help: 'Tik de plek aan. Inzoomen kan met + en −.',
			center: [52.1, 5.3],
			zoom: 6
		},
		{ id: 'kleur', type: 'color', eyebrow: 'Kleur', label: 'Wat is je lievelingskleur?' },
		{
			id: 'akkoord',
			type: 'consent',
			eyebrow: 'Akkoord',
			label: 'Mag je foto op de TV?',
			text: 'Ja, mijn foto mag tijdens het spel op de TV.',
			required: true
		}
	]
};

export const INTAKES: Record<string, IntakeConfig> = {
	familie: FAMILIE_INTAKE,
	demo: DEMO_INTAKE
};
