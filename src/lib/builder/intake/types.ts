/**
 * Game builder · het intakeformulier: config en antwoorden.
 *
 * Een formulier is een lijst velden; elk veld is één scherm. Een veld heeft
 * een type (28 soorten, zie FIELD_TYPES), een titel, eventueel een kleine kop
 * erboven (eyebrow) en hulptekst, verplicht of niet, en een grootte van het
 * vraagvak. De rest is per type.
 */

export const FIELD_TYPES = [
	// tekst
	'short_text',
	'long_text',
	'number',
	'date',
	// kiezen
	'choice',
	'multi_choice',
	'binary',
	'image_choice',
	'ranking',
	// schaal
	'slider',
	'rating',
	'emoji_scale',
	'percent',
	// spelvragen
	'two_truths',
	'secret_fact',
	'quote',
	'prediction',
	'pick_person',
	'never_have_i',
	'guess_group',
	// media
	'photo',
	'old_photo',
	'voice',
	'drawing',
	'song',
	// overig
	'map_point',
	'color',
	'consent'
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export type Option = { id: string; label: string; image?: string; other?: boolean };

/** klein = past op één scherm met ruimte voor het dorp; groot = groeit mee met tekst */
export type FieldSize = 'klein' | 'middel' | 'groot';

/** Doorschrijven naar de challenges (familie_person_facts.kind). */
export type FactKind = 'photo' | 'quote';

type Base<T extends FieldType> = {
	id: string;
	type: T;
	label: string;
	eyebrow?: string;
	help?: string;
	required?: boolean;
	size?: FieldSize;
	fact?: FactKind;
};

export type ShortTextField = Base<'short_text'> & { placeholder?: string; maxLength?: number };
export type LongTextField = Base<'long_text'> & { placeholder?: string; maxLength?: number };
export type NumberField = Base<'number'> & {
	min?: number;
	max?: number;
	step?: number;
	unit?: string;
};
export type DateField = Base<'date'> & { min?: string; max?: string };
export type ChoiceField = Base<'choice'> & { options: Option[] };
export type MultiChoiceField = Base<'multi_choice'> & {
	options: Option[];
	min?: number;
	max?: number;
};
export type BinaryField = Base<'binary'> & { options?: [Option, Option] };
export type ImageChoiceField = Base<'image_choice'> & { options: Option[] };
export type RankingField = Base<'ranking'> & { items: Option[] };
export type SliderField = Base<'slider'> & {
	min: number;
	max: number;
	step?: number;
	unit?: string;
	/** 'height': waarde in cm, getoond als "1,72 m" met een meegroeiend silhouet */
	display?: 'height';
	start?: number;
};
export type RatingField = Base<'rating'> & { max?: 5 | 10; style?: 'stars' | 'numbers' };
export type EmojiScaleField = Base<'emoji_scale'> & { emojis?: string[]; labels?: string[] };
export type PercentField = Base<'percent'>;
export type TwoTruthsField = Base<'two_truths'>;
export type SecretFactField = Base<'secret_fact'> & { placeholder?: string; maxLength?: number };
export type QuoteField = Base<'quote'> & { placeholder?: string; maxLength?: number };
export type PredictionField = Base<'prediction'> & { excludeSelf?: boolean };
export type PickPersonField = Base<'pick_person'> & { excludeSelf?: boolean };
export type NeverHaveIField = Base<'never_have_i'> & { statement: string };
export type GuessGroupField = Base<'guess_group'> & {
	options: Option[];
	ownLabel?: string;
	guessLabel?: string;
};
export type PhotoField = Base<'photo'>;
export type OldPhotoField = Base<'old_photo'>;
export type VoiceField = Base<'voice'> & { maxSeconds?: number };
export type DrawingField = Base<'drawing'>;
export type SongField = Base<'song'>;
export type MapPointField = Base<'map_point'> & { center?: [number, number]; zoom?: number };
export type ColorField = Base<'color'> & { swatches?: string[] };
export type ConsentField = Base<'consent'> & { text: string };

export type Field =
	| ShortTextField
	| LongTextField
	| NumberField
	| DateField
	| ChoiceField
	| MultiChoiceField
	| BinaryField
	| ImageChoiceField
	| RankingField
	| SliderField
	| RatingField
	| EmojiScaleField
	| PercentField
	| TwoTruthsField
	| SecretFactField
	| QuoteField
	| PredictionField
	| PickPersonField
	| NeverHaveIField
	| GuessGroupField
	| PhotoField
	| OldPhotoField
	| VoiceField
	| DrawingField
	| SongField
	| MapPointField
	| ColorField
	| ConsentField;

export type FieldOf<T extends FieldType> = Extract<Field, { type: T }>;

export type IntakeConfig = {
	/** uniek per spel; sleutel in builder_intake_answers.form_id */
	id: string;
	welcome: {
		/** "{naam}" wordt vervangen door de voornaam */
		title: string;
		lines: string[];
		button?: string;
	};
	review: { title: string; button?: string };
	sent: { title: string; lines: string[] };
	locked: { title: string; lines: string[] };
	fields: Field[];
	/** ISO-tijd waarna niets meer te wijzigen is (naast: het spel is gestart) */
	lockAt?: string | null;
};

/** Een persoon in het spel (voor kies-een-persoon en voorspelling). */
export type Person = { id: string; name: string };

/** Een opgeslagen media-antwoord zoals de browser het ziet: altijd ondertekend. */
export type MediaView = { src: string; seconds?: number };

/**
 * Wat het formulier krijgt. `answers` per veld-id: de opgeslagen waarde, of
 * voor media een MediaView. Nooit andermans antwoorden.
 */
export type IntakeView = {
	name: string;
	gameName: string;
	/** wijzigen kan nog */
	open: boolean;
	submitted: boolean;
	position: number;
	answers: Record<string, unknown>;
	people: Person[];
	selfId: string | null;
};
