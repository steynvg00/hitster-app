import type { IcoonNaam } from './iconen';

export type Voortgang = 'app' | 'bouw' | 'proto' | 'nieuw';
export const VOORTGANG: Record<Voortgang, [tekst: string, kleur: string]> = {
	app: ['In de app', 'aan'],
	bouw: ['Gebouwd, nog niet live', 'let-op'],
	proto: ['Werkt als prototype', 'blauw'],
	nieuw: ['Nog te maken', '']
};

type Groep = 'voor' | 'speel' | 'poort' | 'winst' | 'beeld';
export const GROEPEN: readonly [Groep, string][] = [
	['voor', 'Voor het spel'],
	['speel', 'Tijdens het spel'],
	['poort', 'Vóór een bouwsteen'],
	['winst', 'Te winnen'],
	['beeld', 'Scherm en stijl']
];

type Bouwsteen = {
	naam: string;
	icoon: IcoonNaam;
	groep: Groep;
	uitleg: string;
	stand: Voortgang;
};
/** De onderdelen waar elk spel van gemaakt wordt. */
export const BOUWSTENEN: readonly Bouwsteen[] = [
	{ naam: 'Teams', icoon: 'users', groep: 'voor', uitleg: 'Wie speelt met wie', stand: 'app' },
	{
		naam: 'Intake',
		icoon: 'list',
		groep: 'voor',
		uitleg: 'Vragen vooraf, voor persoonlijke rondes',
		stand: 'bouw'
	},
	{
		naam: 'Startvolgorde',
		icoon: 'order',
		groep: 'voor',
		uitleg: 'Wie mag er eerst',
		stand: 'proto'
	},
	{
		naam: 'Tijd',
		icoon: 'clock',
		groep: 'voor',
		uitleg: 'Tijd per challenge en voor het hele spel',
		stand: 'app'
	},
	{
		naam: 'Muziekchallenge',
		icoon: 'music',
		groep: 'speel',
		uitleg: 'Hitster, Anthems, Icons en meer',
		stand: 'app'
	},
	{
		naam: 'Vraag',
		icoon: 'vraag',
		groep: 'speel',
		uitleg: 'Quizvraag of iets over een speler',
		stand: 'bouw'
	},
	{
		naam: 'Rad',
		icoon: 'rad',
		groep: 'speel',
		uitleg: 'Draaien voor munten, kaarten of pech',
		stand: 'bouw'
	},
	{
		naam: 'Minigame',
		icoon: 'bolt',
		groep: 'speel',
		uitleg: 'Bobbaan, Langlauf, Feesthut en meer',
		stand: 'proto'
	},
	{
		naam: 'Stemronde',
		icoon: 'vote',
		groep: 'speel',
		uitleg: 'Iedereen stemt op de telefoon',
		stand: 'nieuw'
	},
	{
		naam: 'Scan',
		icoon: 'tag',
		groep: 'speel',
		uitleg: 'NFC-tag, voorwerp of checkpoint',
		stand: 'app'
	},
	{
		naam: 'Show',
		icoon: 'film',
		groep: 'speel',
		uitleg: 'Video, 3D-wereld of tussenscherm',
		stand: 'proto'
	},
	{
		naam: 'Zoektocht',
		icoon: 'map',
		groep: 'speel',
		uitleg: 'Hints verzamelen en de schat vinden',
		stand: 'bouw'
	},
	{
		naam: 'Cadeau',
		icoon: 'gift',
		groep: 'speel',
		uitleg: 'Geeft meteen iets, zonder opdracht',
		stand: 'nieuw'
	},
	{
		naam: 'Bestaande set',
		icoon: 'copy',
		groep: 'speel',
		uitleg: 'Een spel dat je al hebt klaarstaan',
		stand: 'nieuw'
	},
	{ naam: 'Punten', icoon: 'star', groep: 'winst', uitleg: 'Bepaalt wie er wint', stand: 'app' },
	{ naam: 'Munten', icoon: 'munt', groep: 'winst', uitleg: 'Verdienen en uitgeven', stand: 'bouw' },
	{
		naam: 'Powerups',
		icoon: 'bolt',
		groep: 'winst',
		uitleg: 'Shield, Freeze, Lucky Dice en meer',
		stand: 'app'
	},
	{
		naam: 'Kaarten',
		icoon: 'card',
		groep: 'winst',
		uitleg: 'Karakterkaarten en geheime opdrachten',
		stand: 'bouw'
	},
	{
		naam: 'Kroon',
		icoon: 'kroon',
		groep: 'winst',
		uitleg: 'Een beloning die van team wisselt',
		stand: 'app'
	},
	{
		naam: 'Nakijken',
		icoon: 'check',
		groep: 'winst',
		uitleg: 'Antwoorden zelf goed- of afkeuren',
		stand: 'app'
	},
	{
		naam: 'Hint',
		icoon: 'map',
		groep: 'poort',
		uitleg: 'Eerst een hint oplossen, dan pas spelen',
		stand: 'app'
	},
	{ naam: 'Winkel', icoon: 'shop', groep: 'winst', uitleg: 'Tokenshop en boosts', stand: 'app' },
	{
		naam: 'Tv-scherm',
		icoon: 'live',
		groep: 'beeld',
		uitleg: 'Wat iedereen samen ziet',
		stand: 'app'
	},
	{
		naam: 'Thema',
		icoon: 'eye',
		groep: 'beeld',
		uitleg: 'Kleur, achtergrond en sfeer',
		stand: 'bouw'
	}
];

export const SPEELWIJZEN: readonly { naam: string; uitleg: string }[] = [
	{ naam: 'Vrije borden', uitleg: 'Teams lopen rond en kiezen zelf de volgorde' },
	{ naam: 'Rondes', uitleg: 'Iedereen speelt tegelijk, ronde na ronde' },
	{ naam: 'Spelbord', uitleg: 'Teams zijn om de beurt en lopen over een kaart' },
	{ naam: 'Hoofdstukken', uitleg: 'Een verhaal dat hoofdstuk voor hoofdstuk verder gaat' }
];
