/**
 * Familie-editie · wat de console van een challenge te zien krijgt, en hoe
 * dat uit een run (mét antwoordsleutel) wordt gemaakt. Puur: geen database.
 *
 * De bouwers hieronder zijn de ENIGE weg van een run naar de console. Ze
 * nemen van elk item alleen `display` over; `key` gaat nooit mee. Het juiste
 * antwoord ("Dit was …") komt uitsluitend uit run.result.reveal, en
 * buildResultView weigert een run die nog niet is afgerond.
 * tests/bots/verify-familie-challenges.ts controleert dat op de uitvoer.
 */
import { challengeType } from './index.ts';
import type {
	Answers,
	JudgeResult,
	Person,
	PersonOption,
	PublicItem,
	StoredItem
} from './types.ts';

/** Een rij uit familie_challenge_runs (server-only: bevat de sleutel). */
export type ChallengeRun = {
	id: string;
	game_id: string;
	team_id: string;
	turn_number: number;
	kind: string;
	state: 'running' | 'judged';
	started_at: string;
	deadline_at: string;
	items: StoredItem[];
	answers: Answers;
	result: JudgeResult | null;
	coins: number | null;
	judged_via: 'submit' | 'deadline' | null;
	judged_at: string | null;
	acknowledged_at: string | null;
};

export type ChallengePlayView = {
	phase: 'play';
	runId: string;
	kind: string;
	title: string;
	prompt: string;
	items: PublicItem[];
	options: PersonOption[];
	/** Het opgeslagen concept (de eigen keuzes van het team). */
	answers: Answers;
	/** Deadline en servertijd in ms; de console rekent de klokafwijking uit. */
	deadlineMs: number;
	serverNowMs: number;
	totalSeconds: number;
};

export type ChallengeResultView = {
	phase: 'result';
	runId: string;
	kind: string;
	title: string;
	/** Per item: wat er te zien was, wat het team koos, goed of fout, en wie het was. */
	items: { display: PublicItem; picked: string | null; correct: boolean; answer: string }[];
	correct: number;
	total: number;
	coins: number;
	/** 'deadline': de tijd was om en de server verstuurde het concept. */
	via: 'submit' | 'deadline';
};

export type ChallengeView = ChallengePlayView | ChallengeResultView;

const ms = (iso: string) => Date.parse(iso);

export function buildPlayView(
	run: ChallengeRun,
	people: Person[],
	serverNow: string
): ChallengePlayView {
	const type = challengeType(run.kind);
	if (!type) throw new Error(`onbekend challengetype ${run.kind}`);
	const pub = type.publicPart(run.items, people);
	const n = run.items.length;
	return {
		phase: 'play',
		runId: run.id,
		kind: pub.kind,
		title: pub.title,
		prompt: pub.prompt,
		items: pub.items,
		options: pub.options,
		answers: Array.from({ length: n }, (_, i) => {
			const a = run.answers?.[i];
			return typeof a === 'string' ? a : null;
		}),
		deadlineMs: ms(run.deadline_at),
		serverNowMs: ms(serverNow),
		totalSeconds: Math.round((ms(run.deadline_at) - ms(run.started_at)) / 1000)
	};
}

export function buildResultView(run: ChallengeRun, people: Person[]): ChallengeResultView {
	// Alleen een AFGERONDE run heeft een result met de juiste antwoorden.
	if (run.state !== 'judged' || !run.result)
		throw new Error('buildResultView: run is nog niet afgerond');
	const type = challengeType(run.kind);
	const result = run.result;
	const nameOf = new Map(people.map((p) => [p.id, p.name]));
	return {
		phase: 'result',
		runId: run.id,
		kind: run.kind,
		title: type?.title ?? run.kind,
		items: run.items.map((item, i) => {
			const a = run.answers?.[i];
			return {
				display: { kind: item.display.kind, value: item.display.value },
				// Wat het team koos.
				picked: typeof a === 'string' ? (nameOf.get(a) ?? null) : null,
				correct: result.per_item[i] === true,
				// Wie het was: uit de afgeronde run, niet uit de sleutel.
				answer: result.reveal?.[i] ?? '?'
			};
		}),
		correct: result.correct,
		total: result.total,
		coins: run.coins ?? 0,
		via: run.judged_via ?? 'submit'
	};
}
