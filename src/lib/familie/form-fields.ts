/**
 * Familie-editie · de velden van het invulformulier, als register.
 *
 * Een veld toevoegen = hier een regel toevoegen. De route
 * (/familie/formulier/[token]), de server (src/lib/server/familie/forms.ts)
 * en de opslag volgen het register vanzelf:
 *   type 'photo'  upload; de server verkleint, haalt EXIF weg en bewaart hem
 *                 onder een willekeurige naam in de privé-bucket
 *   type 'text'   kort tekstveld
 * `factKind` bepaalt in welke challenges het antwoord meedoet ('photo' →
 * "Wie is dit?", 'quote' → "Wie zei dit?"). Een nieuwe soort feit vraagt ook
 * een migratie (CHECK op familie_person_facts.kind).
 *
 * `key` is de naam in de database (familie_person_facts.field):
 * kleine letters en underscores.
 */
import type { FactKind } from './challenges/types.ts';

type Base = {
	key: string;
	label: string;
	help: string;
	required: boolean;
	factKind: FactKind;
};
export type PhotoField = Base & { type: 'photo'; factKind: 'photo' };
export type TextField = Base & {
	type: 'text';
	factKind: 'quote';
	placeholder: string;
	maxLength: number;
};
export type FormField = PhotoField | TextField;

export const FORM_FIELDS: readonly FormField[] = [
	{
		key: 'kinderfoto',
		type: 'photo',
		factKind: 'photo',
		label: 'Een foto van jezelf als baby of kind',
		help: 'Hoe jonger, hoe leuker. Liefst alleen jij erop. We maken hem kleiner en halen de plek en datum eruit.',
		required: true
	},
	{
		key: 'stopzin',
		type: 'text',
		factKind: 'quote',
		label: 'Welke zin zeg jij altijd?',
		help: 'Kort en herkenbaar. Je eigen naam hoeft er niet in.',
		placeholder: 'Eerst koffie, dan praten.',
		maxLength: 120,
		required: true
	}
];

export const REQUIRED_FIELDS = FORM_FIELDS.filter((f) => f.required).map((f) => f.key);

export function formField(key: string): FormField | undefined {
	return FORM_FIELDS.find((f) => f.key === key);
}

/** Een eigen antwoord zoals het formulier het terugziet (foto als ondertekende URL). */
export type FormAnswer = { type: 'photo'; src: string } | { type: 'text'; value: string };

/** Wat de formulierpagina krijgt: alleen de eigen naam, status en antwoorden. */
export type FormView = {
	name: string;
	gameName: string;
	/** Het spel staat nog in de lobby: aanpassen kan. */
	open: boolean;
	/** Alle verplichte velden hebben een antwoord. */
	complete: boolean;
	answers: Record<string, FormAnswer>;
};
