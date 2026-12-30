/**
 * Game builder · register van de 28 veldtypes (puur TypeScript: browser,
 * server en bots gebruiken hetzelfde).
 *
 * Per type:
 *   validate   ruwe waarde → nette waarde, of een melding. De server roept dit
 *              ALTIJD opnieuw aan; de browser alleen om meteen te helpen.
 *   summary    korte tekst voor het controlescherm
 *   media      'image' | 'audio': het antwoord is een bestand (de server
 *              verwerkt en bewaart het; validate kijkt dan alleen naar extra's)
 *   fact       wat een latere vraag-bouwsteen uit dit antwoord haalt
 *
 * De weergave per type staat los hiervan in views.ts (Svelte).
 */
import {
	FIELD_TYPES,
	type Field,
	type FieldType,
	type IntakeConfig,
	type Option,
	type Person
} from './types.ts';

export type Ctx = { people: Person[]; selfId: string | null };
export type Valid = { ok: true; value: unknown } | { ok: false; message: string };

type Def = {
	family: string;
	media?: 'image' | 'audio';
	validate(f: Field, raw: unknown, ctx: Ctx): Valid;
	summary(f: Field, v: unknown, ctx: Ctx): string;
};

const ok = (value: unknown): Valid => ({ ok: true, value });
const no = (message: string): Valid => ({ ok: false, message });

function text(raw: unknown, max: number, multiline = false): Valid {
	if (typeof raw !== 'string') return no('Typ een antwoord.');
	const s = multiline
		? raw
				.replace(/\r\n?/g, '\n')
				.replace(/[ \t]+/g, ' ')
				.replace(/\n{3,}/g, '\n\n')
				.trim()
		: raw.replace(/\s+/g, ' ').trim();
	if (!s) return no('Typ een antwoord.');
	if (s.length > max) return no(`Dat is te lang: hooguit ${max} tekens.`);
	return ok(s);
}

const optionIds = (opts: Option[]) => new Set(opts.map((o) => o.id));
const optionLabel = (opts: Option[], id: unknown) => opts.find((o) => o.id === id)?.label ?? '?';

function single(opts: Option[], raw: unknown): Valid {
	const r = raw as { id?: unknown; other?: unknown } | null;
	if (!r || typeof r !== 'object' || typeof r.id !== 'string') return no('Kies er één.');
	const opt = opts.find((o) => o.id === r.id);
	if (!opt) return no('Kies er één.');
	if (opt.other) {
		const t = text(r.other, 80);
		if (!t.ok) return no('Vul in wat het is.');
		return ok({ id: opt.id, other: t.value });
	}
	return ok({ id: opt.id });
}

function singleSummary(opts: Option[], v: unknown): string {
	const r = v as { id: string; other?: string };
	return r.other ? `${optionLabel(opts, r.id)}: ${r.other}` : optionLabel(opts, r.id);
}

function num(raw: unknown, min: number, max: number, step = 1): Valid {
	const n =
		typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw.replace(',', '.')) : NaN;
	if (!Number.isFinite(n)) return no('Vul een getal in.');
	if (n < min || n > max) return no(`Kies een getal van ${fmt(min)} tot ${fmt(max)}.`);
	const snapped = Math.round((n - min) / step) * step + min;
	return ok(Number(snapped.toFixed(6)));
}

const fmt = (n: number) => n.toLocaleString('nl-NL');

function person(raw: unknown, ctx: Ctx, excludeSelf?: boolean): Valid {
	if (typeof raw !== 'string') return no('Kies iemand.');
	if (!ctx.people.some((p) => p.id === raw)) return no('Kies iemand.');
	if (excludeSelf && raw === ctx.selfId) return no('Kies iemand anders dan jezelf.');
	return ok(raw);
}
const personName = (ctx: Ctx, id: unknown) => ctx.people.find((p) => p.id === id)?.name ?? '?';

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const DEFAULT_EMOJIS = ['😴', '🙁', '😐', '🙂', '😄', '🤩'];
export const DEFAULT_SWATCHES = [
	'#c0392b',
	'#e67e22',
	'#f1c40f',
	'#27ae60',
	'#16a085',
	'#2980b9',
	'#8e44ad',
	'#e84393',
	'#6d4c41',
	'#2c3e50',
	'#ecf0f1',
	'#111111'
];
export const YES_NO: [Option, Option] = [
	{ id: 'ja', label: 'Ja' },
	{ id: 'nee', label: 'Nee' }
];

const D: Record<FieldType, Def> = {
	short_text: {
		family: 'text',
		validate: (f, r) => text(r, (f as { maxLength?: number }).maxLength ?? 80),
		summary: (_f, v) => String(v)
	},
	long_text: {
		family: 'text',
		validate: (f, r) => text(r, (f as { maxLength?: number }).maxLength ?? 1000, true),
		summary: (_f, v) => String(v)
	},
	secret_fact: {
		family: 'text',
		validate: (f, r) => text(r, (f as { maxLength?: number }).maxLength ?? 300, true),
		summary: (_f, v) => String(v)
	},
	quote: {
		family: 'text',
		validate: (f, r) => text(r, (f as { maxLength?: number }).maxLength ?? 200),
		summary: (_f, v) => `“${v}”`
	},
	number: {
		family: 'number',
		validate: (f, r) => {
			const n = f as Extract<Field, { type: 'number' }>;
			return num(r, n.min ?? -1e9, n.max ?? 1e9, n.step ?? 1);
		},
		summary: (f, v) =>
			`${fmt(v as number)}${(f as { unit?: string }).unit ? ` ${(f as { unit?: string }).unit}` : ''}`
	},
	date: {
		family: 'date',
		validate: (f, r) => {
			const d = f as Extract<Field, { type: 'date' }>;
			if (typeof r !== 'string') return no('Kies een datum.');
			const m = DATE.exec(r);
			if (!m) return no('Kies een datum.');
			const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
			if (dt.getUTCDate() !== +m[3] || dt.getUTCMonth() !== +m[2] - 1)
				return no('Die datum bestaat niet.');
			if (d.min && r < d.min) return no('Die datum is te vroeg.');
			if (d.max && r > d.max) return no('Die datum is te laat.');
			return ok(r);
		},
		summary: (_f, v) => {
			const m = DATE.exec(String(v));
			if (!m) return String(v);
			return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString('nl-NL', {
				day: 'numeric',
				month: 'long',
				year: 'numeric',
				timeZone: 'UTC'
			});
		}
	},
	choice: {
		family: 'choice',
		validate: (f, r) => single((f as { options: Option[] }).options, r),
		summary: (f, v) => singleSummary((f as { options: Option[] }).options, v)
	},
	image_choice: {
		family: 'choice',
		validate: (f, r) => single((f as { options: Option[] }).options, r),
		summary: (f, v) => singleSummary((f as { options: Option[] }).options, v)
	},
	binary: {
		family: 'choice',
		validate: (f, r) => single((f as { options?: Option[] }).options ?? YES_NO, r),
		summary: (f, v) => singleSummary((f as { options?: Option[] }).options ?? YES_NO, v)
	},
	multi_choice: {
		family: 'multi',
		validate: (f, r) => {
			const m = f as Extract<Field, { type: 'multi_choice' }>;
			if (!Array.isArray(r)) return no('Kies er minstens één.');
			const ids = optionIds(m.options);
			const pick = [...new Set(r)].filter((x): x is string => typeof x === 'string' && ids.has(x));
			if (pick.length !== r.length) return no('Kies uit de lijst.');
			const min = m.min ?? 1;
			const max = m.max ?? m.options.length;
			if (pick.length < min)
				return no(min === 1 ? 'Kies er minstens één.' : `Kies er minstens ${min}.`);
			if (pick.length > max) return no(`Kies er hooguit ${max}.`);
			// volgorde van de opties aanhouden
			return ok(m.options.map((o) => o.id).filter((id) => pick.includes(id)));
		},
		summary: (f, v) =>
			(v as string[]).map((id) => optionLabel((f as { options: Option[] }).options, id)).join(', ')
	},
	ranking: {
		family: 'ranking',
		validate: (f, r) => {
			const items = (f as { items: Option[] }).items;
			if (!Array.isArray(r) || r.length !== items.length) return no('Zet alles op volgorde.');
			const ids = optionIds(items);
			if (new Set(r).size !== r.length || !r.every((x) => typeof x === 'string' && ids.has(x)))
				return no('Zet alles op volgorde.');
			return ok(r);
		},
		summary: (f, v) =>
			(v as string[])
				.map((id, i) => `${i + 1}. ${optionLabel((f as { items: Option[] }).items, id)}`)
				.join('  ')
	},
	slider: {
		family: 'scale',
		validate: (f, r) => {
			const s = f as Extract<Field, { type: 'slider' }>;
			return num(r, s.min, s.max, s.step ?? 1);
		},
		summary: (f, v) => {
			const s = f as Extract<Field, { type: 'slider' }>;
			if (s.display === 'height') return heightLabel(v as number);
			return `${fmt(v as number)}${s.unit ? ` ${s.unit}` : ''}`;
		}
	},
	rating: {
		family: 'scale',
		validate: (f, r) => num(r, 1, (f as { max?: number }).max ?? 5, 1),
		summary: (f, v) => {
			const rf = f as Extract<Field, { type: 'rating' }>;
			const max = rf.max ?? 5;
			return (rf.style ?? (max === 5 ? 'stars' : 'numbers')) === 'stars'
				? '★'.repeat(v as number) + '☆'.repeat(max - (v as number))
				: `${v} van ${max}`;
		}
	},
	emoji_scale: {
		family: 'scale',
		validate: (f, r) =>
			num(r, 0, ((f as { emojis?: string[] }).emojis ?? DEFAULT_EMOJIS).length - 1, 1),
		summary: (f, v) => {
			const e = f as Extract<Field, { type: 'emoji_scale' }>;
			const em = (e.emojis ?? DEFAULT_EMOJIS)[v as number];
			const lab = e.labels?.[v as number];
			return lab ? `${em} ${lab}` : em;
		}
	},
	percent: {
		family: 'scale',
		validate: (_f, r) => num(r, 0, 100, 1),
		summary: (_f, v) => `${v}%`
	},
	two_truths: {
		family: 'two_truths',
		validate: (_f, r) => {
			const t = r as { statements?: unknown; lie?: unknown } | null;
			if (!t || !Array.isArray(t.statements) || t.statements.length !== 3)
				return no('Vul alle drie de stellingen in.');
			const st: string[] = [];
			for (const s of t.statements) {
				const v = text(s, 160);
				if (!v.ok) return no('Vul alle drie de stellingen in.');
				st.push(v.value as string);
			}
			if (t.lie !== 0 && t.lie !== 1 && t.lie !== 2) return no('Tik aan welke de leugen is.');
			return ok({ statements: st, lie: t.lie });
		},
		summary: (_f, v) => {
			const t = v as { statements: string[]; lie: number };
			return t.statements.map((s, i) => `${i === t.lie ? '✗' : '✓'} ${s}`).join('  ');
		}
	},
	prediction: {
		family: 'person',
		validate: (f, r, c) => person(r, c, (f as { excludeSelf?: boolean }).excludeSelf),
		summary: (_f, v, c) => personName(c, v)
	},
	pick_person: {
		family: 'person',
		validate: (f, r, c) => person(r, c, (f as { excludeSelf?: boolean }).excludeSelf),
		summary: (_f, v, c) => personName(c, v)
	},
	never_have_i: {
		family: 'never',
		validate: (_f, r) => (typeof r === 'boolean' ? ok(r) : no('Kies ja of nee.')),
		summary: (_f, v) => (v ? 'Ja, wel eens' : 'Nee, nog nooit')
	},
	guess_group: {
		family: 'guess',
		validate: (f, r) => {
			const g = f as Extract<Field, { type: 'guess_group' }>;
			const x = r as { own?: unknown; guess?: unknown } | null;
			const ids = optionIds(g.options);
			if (!x || typeof x.own !== 'string' || !ids.has(x.own)) return no('Kies je eigen antwoord.');
			if (typeof x.guess !== 'string' || !ids.has(x.guess)) return no('Kies wat de groep zegt.');
			return ok({ own: x.own, guess: x.guess });
		},
		summary: (f, v) => {
			const g = f as Extract<Field, { type: 'guess_group' }>;
			const x = v as { own: string; guess: string };
			return `Jij: ${optionLabel(g.options, x.own)} · groep: ${optionLabel(g.options, x.guess)}`;
		}
	},
	photo: {
		family: 'photo',
		media: 'image',
		validate: () => ok(null),
		summary: () => 'Foto gekozen'
	},
	old_photo: {
		family: 'photo',
		media: 'image',
		validate: () => ok(null),
		summary: () => 'Foto gekozen'
	},
	drawing: {
		family: 'drawing',
		media: 'image',
		validate: () => ok(null),
		summary: () => 'Tekening gemaakt'
	},
	voice: {
		family: 'voice',
		media: 'audio',
		validate: (f, r) => {
			const max = (f as { maxSeconds?: number }).maxSeconds ?? 30;
			const n = typeof r === 'number' ? r : Number(r);
			if (!Number.isFinite(n) || n <= 0) return no('Maak eerst een opname.');
			if (n > max + 1) return no(`Hooguit ${max} seconden.`);
			return ok(Math.round(n * 10) / 10);
		},
		summary: (_f, v) =>
			`Opname (${Math.round(((v as { seconds?: number })?.seconds ?? (v as number)) || 0)} s)`
	},
	song: {
		family: 'song',
		validate: (_f, r) => {
			const s = r as { title?: unknown; artist?: unknown; link?: unknown } | null;
			if (!s) return no('Vul een liedje in.');
			const t = text(s.title, 120);
			if (!t.ok) return no('Vul de titel in.');
			const a =
				s.artist == null || s.artist === ''
					? { ok: true as const, value: '' }
					: text(s.artist, 120);
			if (!a.ok) return no('De artiest is te lang.');
			let link = '';
			if (typeof s.link === 'string' && s.link.trim()) {
				link = s.link.trim();
				const u = (() => {
					try {
						return new URL(link);
					} catch {
						return null;
					}
				})();
				if (!u || u.protocol !== 'https:' || link.length > 300)
					return no('Die link werkt niet. Plak een https-link, of laat hem leeg.');
			}
			return ok({ title: t.value, artist: a.value, link });
		},
		summary: (_f, v) => {
			const s = v as { title: string; artist: string };
			return s.artist ? `${s.title} — ${s.artist}` : s.title;
		}
	},
	map_point: {
		family: 'map',
		validate: (_f, r) => {
			const p = r as { lat?: unknown; lng?: unknown } | null;
			const lat = Number(p?.lat);
			const lng = Number(p?.lng);
			if (
				!Number.isFinite(lat) ||
				!Number.isFinite(lng) ||
				Math.abs(lat) > 90 ||
				Math.abs(lng) > 180
			)
				return no('Tik een plek op de kaart aan.');
			// ±100 m is precies genoeg voor een raadspel, en niet je voordeur
			return ok({ lat: Math.round(lat * 1000) / 1000, lng: Math.round(lng * 1000) / 1000 });
		},
		summary: (_f, v) => {
			const p = v as { lat: number; lng: number };
			return `Plek gekozen (${p.lat.toFixed(2)}, ${p.lng.toFixed(2)})`;
		}
	},
	color: {
		family: 'color',
		validate: (_f, r) =>
			typeof r === 'string' && /^#[0-9a-f]{6}$/i.test(r)
				? ok(r.toLowerCase())
				: no('Kies een kleur.'),
		summary: (_f, v) => String(v)
	},
	consent: {
		family: 'consent',
		validate: (_f, r) => (r === true ? ok(true) : no('Vink het vakje aan om verder te gaan.')),
		summary: () => 'Akkoord'
	}
};

export function heightLabel(cm: number): string {
	return `${(cm / 100).toFixed(2).replace('.', ',')} m`;
}

export function fieldDef(type: FieldType): Def {
	return D[type];
}

export function isMedia(f: Field): 'image' | 'audio' | undefined {
	return D[f.type].media;
}

/** Leeg = niet ingevuld (overgeslagen). */
export function isEmpty(v: unknown): boolean {
	return v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
}

export function validateField(f: Field, raw: unknown, ctx: Ctx): Valid {
	return D[f.type].validate(f, raw, ctx);
}

export function summarize(f: Field, v: unknown, ctx: Ctx): string {
	if (isEmpty(v)) return 'Overgeslagen';
	try {
		return D[f.type].summary(f, v, ctx);
	} catch {
		return 'Ingevuld';
	}
}

/** Wat een vraag-bouwsteen uit een antwoord haalt (alleen velden met `fact`). */
export function factOf(
	f: Field,
	stored: unknown
): { kind: 'photo' | 'quote'; value: string } | null {
	if (!f.fact || isEmpty(stored)) return null;
	if (f.fact === 'photo') {
		const m = (stored as { media?: string })?.media;
		return typeof m === 'string' && /^store:[0-9a-f]{32}\.jpg$/.test(m)
			? { kind: 'photo', value: m }
			: null;
	}
	if (typeof stored === 'string') return { kind: 'quote', value: stored.slice(0, 4000) };
	return null;
}

/** Config controleren: geldige ids, geen dubbele, opties waar nodig. */
export function validateIntake(c: IntakeConfig): string | null {
	if (!/^[a-z0-9-]{1,40}$/.test(c.id)) return 'ongeldige formulier-id';
	if (!c.fields.length || c.fields.length > 60) return 'een formulier heeft 1–60 vragen';
	const ids = new Set<string>();
	for (const f of c.fields) {
		if (!(FIELD_TYPES as readonly string[]).includes(f.type)) return `onbekend veldtype ${f.type}`;
		if (!/^[a-z][a-z_]{1,40}$/.test(f.id)) return `ongeldige veld-id ${f.id}`;
		if (ids.has(f.id)) return `dubbele veld-id ${f.id}`;
		ids.add(f.id);
		const opts = (f as { options?: Option[] }).options ?? (f as { items?: Option[] }).items;
		if (['choice', 'multi_choice', 'image_choice', 'ranking', 'guess_group'].includes(f.type)) {
			if (!opts || opts.length < 2) return `${f.id}: minstens 2 opties`;
			if (new Set(opts.map((o) => o.id)).size !== opts.length) return `${f.id}: dubbele optie-id`;
		}
		if (f.type === 'slider' && !(f.max > f.min)) return `${f.id}: max moet groter zijn dan min`;
		if (f.fact === 'photo' && !D[f.type].media)
			return `${f.id}: fact photo kan alleen op een fotoveld`;
		if (f.fact === 'quote' && D[f.type].family !== 'text')
			return `${f.id}: fact quote kan alleen op een tekstveld`;
	}
	return null;
}

export function requiredIds(c: IntakeConfig): string[] {
	return c.fields.filter((f) => f.required).map((f) => f.id);
}
