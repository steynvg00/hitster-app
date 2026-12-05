/**
 * Familie-editie · challenge-engine: gedeelde typen.
 *
 * Een challengetype is een plug-in met drie functies:
 *
 *   generate(ctx)        de vragen voor DEZE beurt, mét antwoordsleutel
 *                        (StoredItem.key). Draait op de server; het resultaat
 *                        gaat zo de database in (familie_challenge_runs.items).
 *   publicPart(items)    wat de console mag zien: alleen StoredItem.display en
 *                        de keuzelijst. Nooit `key`.
 *   judge(items, answers) het oordeel, op de server.
 *
 * De TV leest niet via publicPart maar via familie_tv_challenge() in de
 * database, die van elk item ook alleen display.kind/display.value doorgeeft.
 * Een nieuw type houdt zich dus aan één regel: alles wat publiek is staat in
 * `display`, alles wat geheim is in `key`.
 */

export type FactKind = 'photo' | 'quote';

export type Person = { id: string; name: string; team_id: string | null };
export type PersonFact = {
	id: string;
	person_id: string;
	kind: FactKind;
	/** photo: een statisch pad (PLACEHOLDER) of `store:<naam>.jpg` (privé-bucket); quote: de zin. */
	value: string;
	/** PLACEHOLDER uit de ontwikkel-seed; ingevulde formulierantwoorden gaan voor. */
	is_placeholder?: boolean;
};

/** Wat iedereen mag zien: de foto (URL) of de zin. */
export type PublicItem = { kind: FactKind; value: string };

/** Een vraag zoals hij in de database staat. `key` is geheim. */
export type StoredItem<K = Record<string, unknown>> = { display: PublicItem; key: K };

/** Eén antwoord per item: een person-id, of null (niet ingevuld). */
export type Answers = (string | null)[];

export type JudgeResult = {
	correct: number;
	total: number;
	/** Per item goed of fout, in dezelfde volgorde als de items. */
	per_item: boolean[];
	/**
	 * Per item het juiste antwoord als tekst ("Dit was …"). Komt uit de
	 * geheime sleutel en wordt pas bij afronden in run.result opgeslagen.
	 */
	reveal: string[];
};

/** Een eerdere run, alleen voor het spreiden van onderwerpen. */
export type PastRun = { team_id: string; kind: string; turn_number: number; items: StoredItem[] };

export type GenerateContext = {
	/** Alle personen van het spel (ook het team aan de beurt). */
	people: Person[];
	facts: PersonFact[];
	/** Team aan de beurt. */
	teamId: string;
	/**
	 * Wie GEEN onderwerp mag zijn: de leden van het team aan de beurt,
	 * INCLUSIEF wie los meetelt (Steyn bij de teams van 3).
	 */
	members: ReadonlySet<string>;
	/** Aantal vragen: de werkelijke teamgrootte (zonder wie los meetelt). */
	count: number;
	pastRuns: PastRun[];
	/** Toeval in [0, 1). Injecteerbaar voor tests. */
	rng: () => number;
};

export type PersonOption = { id: string; name: string };

/** Wat de console van een lopende challenge krijgt. Geen antwoorden. */
export type PublicChallenge = {
	kind: string;
	title: string;
	prompt: string;
	items: PublicItem[];
	/**
	 * Keuzelijst, alfabetisch: alle personen van het spel. Elke naam mag één
	 * keer gekozen worden.
	 */
	options: PersonOption[];
};

export type ChallengeType = {
	kind: string;
	title: string;
	prompt: string;
	/** null: met deze familie kan dit type nu geen enkele vraag maken. */
	generate(ctx: GenerateContext): StoredItem[] | null;
	publicPart(items: StoredItem[], people: Person[]): PublicChallenge;
	judge(items: StoredItem[], answers: Answers): JudgeResult;
};
