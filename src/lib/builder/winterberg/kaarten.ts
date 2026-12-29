/**
 * Winterberg · de kaarten (overgenomen uit winterberg/editor/kaarten/kaarten.json,
 * 2026-12-23). Afbeeldingen horen bij het scherm, niet bij de regels: alleen de
 * bestandsnaam staat hier.
 */
export type SecretCard = {
	id: string;
	kind: 'secret';
	soort: 'avontuur' | 'sabotage';
	titel: string;
	opdracht: string;
	beloning: string;
	afbeelding: string;
};
export type SkillCard = {
	id: string;
	kind: 'skill';
	naam: string;
	voordeel: string;
	nadeel: string;
	afbeelding: string;
};
export type Card = SecretCard | SkillCard;

export const SECRETS: SecretCard[] = [
	{
		id: 'secret-bobbaan-held',
		kind: 'secret',
		soort: 'avontuur',
		titel: 'Bobbaan-held',
		opdracht: 'Win een battle op de Bobbaan.',
		beloning: '4 munten · ★★',
		afbeelding: 'secret-bobbaan-held.jpg'
	},
	{
		id: 'secret-langlaufer',
		kind: 'secret',
		soort: 'avontuur',
		titel: 'Langlaufer',
		opdracht: 'Bezoek de Langlaufclub.',
		beloning: '3 munten · ★',
		afbeelding: 'secret-langlaufer.jpg'
	},
	{
		id: 'secret-rodelkoning',
		kind: 'secret',
		soort: 'avontuur',
		titel: 'Rodelkoning',
		opdracht: 'Daag op de Rodelbaan Astenstraße een team uit en win.',
		beloning: '4 munten · ★★',
		afbeelding: 'secret-rodelkoning.jpg'
	},
	{
		id: 'secret-bushopper',
		kind: 'secret',
		soort: 'avontuur',
		titel: 'Bushopper',
		opdracht: 'Rijd in één beurt met de bus van Winterberg naar de eindhalte Kahler Asten.',
		beloning: '3 munten · ★',
		afbeelding: 'secret-bushopper.jpg'
	},
	{
		id: 'secret-thuisberg',
		kind: 'secret',
		soort: 'avontuur',
		titel: 'Thuisberg',
		opdracht: 'Doe als eerste team de skihut-opdracht op de berg van je eigen team.',
		beloning: '2 munten · ★★★',
		afbeelding: 'secret-thuisberg.jpg'
	},
	{
		id: 'secret-schatjager',
		kind: 'secret',
		soort: 'avontuur',
		titel: 'Schatjager',
		opdracht: 'Open twee lootboxen.',
		beloning: '2 munten · ★★',
		afbeelding: 'secret-schatjager.jpg'
	},
	{
		id: 'secret-gelukszoeker',
		kind: 'secret',
		soort: 'avontuur',
		titel: 'Gelukszoeker',
		opdracht: 'Eindig je beurt op een gouden kans-tegel.',
		beloning: '3 munten · ★',
		afbeelding: 'secret-gelukszoeker.jpg'
	},
	{
		id: 'secret-verkenner',
		kind: 'secret',
		soort: 'avontuur',
		titel: 'Verkenner',
		opdracht: 'Sta een keer op de Herrlohkopf én een keer op de Kappe.',
		beloning: '2 munten · ★★',
		afbeelding: 'secret-verkenner.jpg'
	},
	{
		id: 'secret-spaarvarken',
		kind: 'secret',
		soort: 'avontuur',
		titel: 'Spaarvarken',
		opdracht: 'Heb aan het eind van je beurt 10 munten of meer.',
		beloning: '★★',
		afbeelding: 'secret-spaarvarken.jpg'
	},
	{
		id: 'secret-huttenprofi',
		kind: 'secret',
		soort: 'avontuur',
		titel: 'Hüttenprofi',
		opdracht: 'Beantwoord in één skihut alle vragen goed.',
		beloning: '3 munten · ★★',
		afbeelding: 'secret-huttenprofi.jpg'
	},
	{
		id: 'secret-lift-kapot',
		kind: 'secret',
		soort: 'sabotage',
		titel: 'Lift kapot',
		opdracht: 'Kies een lift. Die ligt 2 rondes stil voor alle andere teams.',
		beloning: '★',
		afbeelding: 'secret-lift-kapot.jpg'
	},
	{
		id: 'secret-busstaking',
		kind: 'secret',
		soort: 'sabotage',
		titel: 'Busstaking',
		opdracht: 'De bus rijdt 2 rondes niet voor de andere teams.',
		beloning: '★',
		afbeelding: 'secret-busstaking.jpg'
	},
	{
		id: 'secret-sneeuwstorm',
		kind: 'secret',
		soort: 'sabotage',
		titel: 'Sneeuwstorm',
		opdracht: 'Kies een team. Dat team slaat zijn volgende beurt over.',
		beloning: '★',
		afbeelding: 'secret-sneeuwstorm.jpg'
	},
	{
		id: 'secret-zakkenroller',
		kind: 'secret',
		soort: 'sabotage',
		titel: 'Zakkenroller',
		opdracht: 'Pak 2 munten af van een team naar keuze.',
		beloning: '★',
		afbeelding: 'secret-zakkenroller.jpg'
	},
	{
		id: 'secret-verkeerde-bordjes',
		kind: 'secret',
		soort: 'sabotage',
		titel: 'Verkeerde bordjes',
		opdracht: 'Zet een ander team 1 tegel terug, langs een pad of piste naar keuze.',
		beloning: '★',
		afbeelding: 'secret-verkeerde-bordjes.jpg'
	},
	{
		id: 'secret-uitdager',
		kind: 'secret',
		soort: 'sabotage',
		titel: 'Uitdager',
		opdracht:
			'Daag het team met de meeste hints uit voor een battle. Win je, dan krijg je 3 munten van hen.',
		beloning: '★★',
		afbeelding: 'secret-uitdager.jpg'
	}
];

export const SKILLS: SkillCard[] = [
	{
		id: 'skill-vroegboeker',
		kind: 'skill',
		naam: 'Vroegboeker',
		voordeel: 'Liften kosten jou 1 munt minder.',
		nadeel: 'Je begint met 3 munten minder.',
		afbeelding: 'skill-vroegboeker.jpg'
	},
	{
		id: 'skill-helikopter',
		kind: 'skill',
		naam: 'Helikopter',
		voordeel: '1x per spel vlieg je gratis naar elke tegel, behalve een skihut.',
		nadeel: 'Te chic voor de bus: jij mag de bus niet nemen.',
		afbeelding: 'skill-helikopter.jpg'
	},
	{
		id: 'skill-gastekarte',
		kind: 'skill',
		naam: 'Gästekarte',
		voordeel: 'De bus is voor jou gratis.',
		nadeel: 'Liften kosten jou 1 munt extra.',
		afbeelding: 'skill-gastekarte.jpg'
	},
	{
		id: 'skill-freerider',
		kind: 'skill',
		naam: 'Freerider',
		voordeel:
			'1x per beurt mag je gratis off-piste naar een tegel die naast je ligt, ook zonder pad.',
		nadeel: 'Draai je 0 op een rad-tegel, dan lever je 1 munt in.',
		afbeelding: 'skill-freerider.jpg'
	},
	{
		id: 'skill-gps-tracker',
		kind: 'skill',
		naam: 'GPS-tracker',
		voordeel: '1x per spel mag je één schat-hint van een ander team bekijken.',
		nadeel: 'Batterij leeg: na het afkijken sla je je volgende beurt over.',
		afbeelding: 'skill-gps-tracker.jpg'
	},
	{
		id: 'skill-huttenwirt',
		kind: 'skill',
		naam: 'Hüttenwirt',
		voordeel: 'Elke skihut-opdracht levert jou 1 munt extra op.',
		nadeel: 'Kater: de eerste rad-tegel na een skihut levert jou altijd 0 op.',
		afbeelding: 'skill-huttenwirt.jpg'
	},
	{
		id: 'skill-pistenbully',
		kind: 'skill',
		naam: 'Pistenbully',
		voordeel: 'Sabotagekaarten werken niet op jou.',
		nadeel: 'Rustig aan: je zet maximaal 3 stappen per beurt.',
		afbeelding: 'skill-pistenbully.jpg'
	}
];

export const CARD_BACK = 'secret-achterkant.jpg';

const ALL = new Map<string, Card>([...SECRETS, ...SKILLS].map((c) => [c.id, c]));
export const cardById = (id: string): Card | undefined => ALL.get(id);
export const cardName = (id: string): string => {
	const c = ALL.get(id);
	return !c ? id : c.kind === 'skill' ? c.naam : c.titel;
};
