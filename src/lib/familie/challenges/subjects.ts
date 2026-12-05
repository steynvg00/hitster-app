/**
 * Familie-editie · wie hoort bij welk team, en over wie mag een vraag gaan.
 *
 * Onderwerpregel: de persoon waar een vraag over gaat zit NOOIT in het team
 * aan de beurt — anders weet dat team het antwoord al.
 *
 * Wie los staat (team_id NULL; in de familie is dat Steyn) telt voor die
 * regel mee als lid van elk team dat kleiner is dan het grootste team. Met
 * 4+4+3+3 is hij dus lid van beide teams van 3: zijn foto's en zinnen gaan
 * alleen naar de teams van 4. Zijn alle teams even groot, dan is wie los
 * staat van niemand lid en mag hij overal onderwerp zijn.
 *
 * Het AANTAL vragen is iets anders: dat is de werkelijke teamgrootte
 * (teamSize), zonder wie los meetelt. Een ronde van 4+4+3+3 vraagt dus naar
 * 14 personen.
 */
import type { FactKind, PastRun, Person, PersonFact, StoredItem } from './types.ts';

/** teamId → personen die meetellen als lid (inclusief wie los meetelt). */
export function teamMembership(
	people: Person[],
	teamIds: readonly string[]
): Map<string, Set<string>> {
	const members = new Map<string, Set<string>>(teamIds.map((id) => [id, new Set<string>()]));
	for (const p of people) if (p.team_id) members.get(p.team_id)?.add(p.id);
	const largest = Math.max(0, ...[...members.values()].map((s) => s.size));
	const floating = people.filter((p) => !p.team_id);
	for (const set of members.values()) {
		if (set.size < largest) for (const p of floating) set.add(p.id);
	}
	return members;
}

/** Werkelijke teamgrootte: personen met dit team_id. Bepaalt het aantal vragen. */
export function teamSize(people: Person[], teamId: string): number {
	return people.filter((p) => p.team_id === teamId).length;
}

/**
 * Welke feiten meedoen. Per persoon en per soort (foto, zin): heeft iemand
 * het formulier ingevuld, dan alleen die antwoorden; anders de PLACEHOLDER-
 * feiten uit de ontwikkel-seed (als die er zijn). Zo blijft testen werken
 * terwijl nog niet iedereen heeft ingevuld, en komt een placeholder nooit
 * naast een echt antwoord in het spel.
 */
export function effectiveFacts(facts: PersonFact[]): PersonFact[] {
	const real = new Set(
		facts.filter((f) => !f.is_placeholder).map((f) => `${f.person_id}|${f.kind}`)
	);
	return facts.filter((f) => !f.is_placeholder || !real.has(`${f.person_id}|${f.kind}`));
}

/** Wie onderwerp mag zijn voor dit team, voor dit soort feit. */
export function eligibleSubjects(
	people: Person[],
	facts: PersonFact[],
	members: ReadonlySet<string>,
	factKind: FactKind
): Person[] {
	const withFact = new Set(facts.filter((f) => f.kind === factKind).map((f) => f.person_id));
	return people.filter((p) => !members.has(p.id) && withFact.has(p.id));
}

type SubjectKey = { subject_id: string; fact_id: string };

function keysOf(runs: PastRun[]): { team_id: string; key: Partial<SubjectKey> }[] {
	return runs.flatMap((r) =>
		(r.items as StoredItem<Partial<SubjectKey>>[]).map((i) => ({
			team_id: r.team_id,
			key: i.key ?? {}
		}))
	);
}

function shuffle<T>(xs: T[], rng: () => number): T[] {
	const a = [...xs];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(rng() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

/**
 * Kies `count` VERSCHILLENDE onderwerpen (elke naam mag in één challenge maar
 * één keer het antwoord zijn) en per onderwerp één feit.
 *
 * Spreiding: wie het minst vaak onderwerp was in dit spel gaat voor (daarna:
 * wie dit team het minst zag, daarna toeval). Lukt het niet zonder herhaling,
 * dan wordt er herhaald — met het minst gebruikte feit van die persoon.
 * Zijn er minder geschikte personen dan `count`, dan worden het er minder.
 */
export function pickSubjects(input: {
	candidates: Person[];
	facts: PersonFact[];
	factKind: FactKind;
	count: number;
	teamId: string;
	pastRuns: PastRun[];
	rng: () => number;
}): { person: Person; fact: PersonFact }[] {
	const { candidates, facts, factKind, count, teamId, pastRuns, rng } = input;
	const past = keysOf(pastRuns);
	const used = new Map<string, number>();
	const usedByTeam = new Map<string, number>();
	const factUsed = new Map<string, number>();
	for (const { team_id, key } of past) {
		if (key.subject_id) {
			used.set(key.subject_id, (used.get(key.subject_id) ?? 0) + 1);
			if (team_id === teamId)
				usedByTeam.set(key.subject_id, (usedByTeam.get(key.subject_id) ?? 0) + 1);
		}
		if (key.fact_id) factUsed.set(key.fact_id, (factUsed.get(key.fact_id) ?? 0) + 1);
	}

	// Eerst schudden, dan stabiel sorteren: gelijke stand = toeval.
	const ordered = shuffle(candidates, rng).sort(
		(a, b) =>
			(used.get(a.id) ?? 0) - (used.get(b.id) ?? 0) ||
			(usedByTeam.get(a.id) ?? 0) - (usedByTeam.get(b.id) ?? 0)
	);
	const chosen = ordered.slice(0, Math.max(0, count));

	const picks = chosen.map((person) => {
		const own = shuffle(
			facts.filter((f) => f.person_id === person.id && f.kind === factKind),
			rng
		).sort((a, b) => (factUsed.get(a.id) ?? 0) - (factUsed.get(b.id) ?? 0));
		return { person, fact: own[0] };
	});
	// De volgorde op het scherm zegt niets over de spreiding.
	return shuffle(
		picks.filter((p) => p.fact),
		rng
	);
}
