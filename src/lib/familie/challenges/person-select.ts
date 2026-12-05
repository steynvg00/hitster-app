/**
 * Familie-editie · sjabloon voor "wie is het?"-challenges: N items (foto of
 * zin), per item een keuzelijst met alle namen, elke naam één keer.
 * wie-is-dit en wie-zei-dit zijn twee instanties van dit sjabloon.
 */
import { eligibleSubjects, pickSubjects } from './subjects.ts';
import type { ChallengeType, FactKind, Person, StoredItem } from './types.ts';

/** Geheime sleutel per item: wie het is (id en naam) en welk feit. */
export type PersonKey = { subject_id: string; subject_name: string; fact_id: string };

export function personOptions(people: Person[]) {
	return [...people]
		.sort((a, b) => a.name.localeCompare(b.name, 'nl'))
		.map((p) => ({ id: p.id, name: p.name }));
}

export function personSelectChallenge(def: {
	kind: string;
	title: string;
	prompt: string;
	factKind: FactKind;
}): ChallengeType {
	return {
		kind: def.kind,
		title: def.title,
		prompt: def.prompt,

		generate(ctx) {
			const candidates = eligibleSubjects(ctx.people, ctx.facts, ctx.members, def.factKind);
			const picks = pickSubjects({
				candidates,
				facts: ctx.facts,
				factKind: def.factKind,
				count: ctx.count,
				teamId: ctx.teamId,
				pastRuns: ctx.pastRuns,
				rng: ctx.rng
			});
			if (picks.length === 0) return null;
			return picks.map(
				({ person, fact }): StoredItem<PersonKey> => ({
					display: { kind: def.factKind, value: fact.value },
					key: { subject_id: person.id, subject_name: person.name, fact_id: fact.id }
				})
			);
		},

		publicPart(items, people) {
			return {
				kind: def.kind,
				title: def.title,
				prompt: def.prompt,
				// Alleen display: kind en value, bewust veld voor veld.
				items: items.map((i) => ({ kind: i.display.kind, value: i.display.value })),
				options: personOptions(people)
			};
		},

		judge(items, answers) {
			// Elke naam telt één keer: kiest een team dezelfde naam twee keer,
			// dan telt alleen het eerste item.
			const seen = new Set<string>();
			const per_item = items.map((item, i) => {
				const a = answers[i];
				if (typeof a !== 'string' || seen.has(a)) return false;
				seen.add(a);
				return a === (item.key as Partial<PersonKey>).subject_id;
			});
			return {
				correct: per_item.filter(Boolean).length,
				total: items.length,
				per_item,
				// Het juiste antwoord per item. Gaat alleen via de AFGERONDE run
				// (result) naar console en TV; tijdens het spelen bestaat result niet.
				reveal: items.map((item) => (item.key as Partial<PersonKey>).subject_name ?? '?')
			};
		}
	};
}
