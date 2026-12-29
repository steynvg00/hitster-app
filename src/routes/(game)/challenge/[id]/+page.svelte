<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import type { PageData, ActionData } from './$types';
	import type {
		AnswerField,
		InputMode,
		ChallengeResult,
		FieldResult,
		TabFieldResult
	} from '$lib/types/index.js';
	import Combobox from '$lib/components/ui/Combobox.svelte';
	import MultipleChoice from '$lib/components/ui/MultipleChoice.svelte';
	import OpenText from '$lib/components/ui/OpenText.svelte';
	import YearInput from '$lib/components/ui/YearInput.svelte';
	import ArtistTagInput from '$lib/components/ui/ArtistTagInput.svelte';
	import { parseArtistTags, joinArtistTags } from '$lib/artist-tags';
	import { thresholdOfFields } from '$lib/threshold';
	import {
		freeAnswerRevealKey,
		type LifelineHint,
		type RevealResult,
		type EyeTeam
	} from '$lib/powerups-meta';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import Waveform from '$lib/components/ui/Waveform.svelte';
	import BonusTracker from '$lib/components/game/BonusTracker.svelte';
	import TutorialOverlay from '$lib/components/game/TutorialOverlay.svelte';
	import HeldPowerups from '$lib/components/game/HeldPowerups.svelte';
	import ActiveEffectsBanner from '$lib/components/game/ActiveEffectsBanner.svelte';
	import IncomingEffectsListener from '$lib/components/game/IncomingEffectsListener.svelte';
	import PowerupRevealModal from '$lib/components/game/PowerupRevealModal.svelte';
	import TapToBreakOverlay from '$lib/components/game/TapToBreakOverlay.svelte';
	import FreezeOverlay from '$lib/components/game/FreezeOverlay.svelte';
	import { powerupIcon } from '$lib/mixup-assets';
	import AllSeeingEyeModal from '$lib/components/game/AllSeeingEyeModal.svelte';
	import PlayerScreen from '$lib/components/game/PlayerScreen.svelte';
	import TrackSegmentBar from '$lib/components/game/TrackSegmentBar.svelte';
	import { teamHex as teamHexFor, teamOnColor } from '$lib/team-theme';
	import { stripSetNameFromTitle } from '$lib/challenge-title';
	import {
		freshEntry,
		isPunishment,
		nextPhase,
		pointsButton,
		promisedCount,
		resumePhase,
		splitEarned,
		type ResultPhase
	} from '$lib/result-flow';
	import { toetsenbordBedekking, toetsenbordOpenBij } from '$lib/keyboard-inset';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// Teamkleur uit de gedeelde fase-1/2-bron (src/lib/team-theme.ts), niet uit
	// een eigen kopie: de actieve tab, de jaarchips en de play-knop van scherm 7B
	// moeten dezelfde kleur dragen als de team-hub en de randomizer.
	const teamHex = $derived(teamHexFor(data.team.color));
	/** Leesbare tekstkleur op een vlak in de teamkleur (geel is te licht voor wit). */
	const teamOn = $derived(teamOnColor(data.team.color));

	// Kop van het antwoordformulier: alleen de challenge, niet de set. Hosts
	// noemen challenges "<Setnaam> <Challenge>" ("Vrienden Weekend 2026
	// Hitster"), en op 7B is die prefix ruis. Weergave-only — de titel in de
	// database blijft ongemoeid, en zonder setnaam-overlap staat er gewoon de
	// volledige titel.
	const challengeTitle = $derived(stripSetNameFromTitle(data.challenge.title, data.activeSetName));

	// ── Draft (localStorage) ──────────────────────────────────────────────────
	// New shape: Record<tabPosition, SlotDraft[]>
	// SlotDraft = { fieldValues: Record<string, string>, fragments?: number[] }
	// Scoped by attempt.id so a fresh attempt (new run after reset, or replay)
	// never rehydrates a previous run's answers — challenge_attempts gets a new
	// id/started_at on every reset, so this key always changes with it.
	const DRAFT_KEY_PREFIX = `hitster_draft_${data.team.id}_${data.challenge.id}`;
	const DRAFT_KEY = `${DRAFT_KEY_PREFIX}_${data.attempt?.id ?? 'pregame'}`;

	type SlotDraft = { fieldValues: Record<string, string>; fragments?: number[] };

	function loadDraft(): Record<string, SlotDraft[]> {
		if (typeof localStorage === 'undefined') return {};
		try {
			// Drop stale drafts for this team+challenge from prior attempts (and the
			// legacy unscoped key, which is a strict prefix of the new format) so old
			// answers can never resurface under a different attempt id.
			for (let i = localStorage.length - 1; i >= 0; i--) {
				const key = localStorage.key(i);
				if (key && key.startsWith(DRAFT_KEY_PREFIX) && key !== DRAFT_KEY) {
					localStorage.removeItem(key);
				}
			}
			const raw = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}');
			// Detect and discard old shape (keyed by track UUID, not tab position)
			const keys = Object.keys(raw);
			if (keys.length > 0 && keys[0].includes('-') && keys[0].length === 36) {
				localStorage.removeItem(DRAFT_KEY);
				return {};
			}
			return raw;
		} catch {
			return {};
		}
	}

	const savedDraft = loadDraft();

	const variantFields = data.variantFields as AnswerField[];
	const hasYear = variantFields.includes('year' as AnswerField);
	// Year is normally driven through allYearValues (YearInput, slider/typeable_number
	// modes below) — but its resolved mode can legitimately be open_text (config
	// fallback chain), in which case it renders through the same OpenText/allDrafts
	// path as any other field. Only override from allYearValues in the two modes
	// YearInput actually owns.
	const yearIsNumericMode =
		data.fieldModes['year'] === 'slider' || data.fieldModes['year'] === 'typeable_number';
	const hasGrouping = variantFields.includes('grouping' as AnswerField);
	const isFragments = data.challenge.variant === 'fragments';
	const isMashup = data.challenge.variant === 'mashup';
	const isEffects = data.challenge.variant === 'effects';
	const isMultiSource = isFragments || isMashup;

	/**
	 * Hoe één tab heet op het scherm.
	 *
	 * De pagina heeft TWEE kiezers en die stonden allebei op "Track":
	 *
	 *   activeTabIndex   de segmentbalk bovenaan  — kiest een TAB
	 *   activeSlotIndex  de knoppenrij 1/2/3 bij het antwoordveld — kiest een
	 *                    BRON-TRACK binnen die tab
	 *
	 * Bij normal/anthem/label/effects/kick houdt een tab precies één bron-track,
	 * dus daar is "Track" voor de bovenbalk gewoon waar en verandert er niets.
	 * Bij mashup en fragments niet: gemeten op "Vrienden Weekend 2026 Fragments"
	 * zijn dat 3 tabs van elk 9 clips over 3 unieke tracks — negen te raden
	 * tracks, terwijl de bovenbalk "Track 1/3" zei. Het echte trackkiezertje
	 * eronder had helemaal geen opschrift, dus dat las als sier.
	 *
	 * Daarom heet een tab bij die twee varianten een BEURT, en draagt de
	 * knoppenrij het woord Track. De kiezers zelf zijn niet verhangen — die
	 * stuurden altijd al het juiste ding aan.
	 */
	const tabUnit = $derived(isMultiSource ? 'Beurt' : 'Track');
	/* Meervoud van datzelfde woord, voor de overzichtsregel op de poort. Apart
	   omdat 'track' → 'tracks' en 'beurt' → 'beurten' geen gedeelde regel hebben. */
	const tabUnitPlural = $derived(isMultiSource ? 'beurten' : 'tracks');

	// ── Field state: per-tab, per-slot ───────────────────────────────────────
	// allDrafts[tabIdx][slotIdx].fieldValues[field]
	let allDrafts = $state<SlotDraft[][]>(
		data.tabs.map((tab) => {
			const tabDraft = savedDraft[String(tab.position)] ?? [];
			const slotCount = Math.max(tab.sourceTracks.length, 1);
			return Array.from({ length: slotCount }, (_, si) => {
				const saved = tabDraft[si] ?? { fieldValues: {} };
				return {
					fieldValues: Object.fromEntries(
						variantFields
							.filter((f) => f !== 'grouping')
							.map((f) => [f, saved.fieldValues?.[f] ?? ''])
					),
					fragments: saved.fragments ?? []
				};
			});
		})
	);

	// The value allYearValues holds for a tab/slot the team has never touched.
	//
	// Deliberately OUT of YearInput's own range so an untouched year can never
	// accidentally score. That also means it must never be used to decide "did the
	// team answer this?": the browser clamps an out-of-range value to `min` and
	// Svelte's input binding writes that clamped number straight back into state
	// during hydration, so the seed is already gone by the time anything can read
	// it. Answeredness is tracked explicitly in yearTouched instead.
	//
	// Was 1990, want dat lag toen onder de ondergrens van de slider (2000). Die
	// ondergrens is nu zelf 1990, zodat de track uit 1995 gekozen kan worden — dus
	// 1990 is voortaan een GELDIG antwoord en deugt niet meer als kiemwaarde. Het
	// hele punt van dit getal is dat het buiten bereik ligt; vandaar 1900.
	const YEAR_SEED = 1900;

	// Year values: per-tab, per-slot
	let allYearValues = $state<number[][]>(
		data.tabs.map((tab) => {
			const tabDraft = savedDraft[String(tab.position)] ?? [];
			const slotCount = Math.max(tab.sourceTracks.length, 1);
			return Array.from({ length: slotCount }, (_, si) => {
				const y = parseInt(tabDraft[si]?.fieldValues?.['year'] ?? String(YEAR_SEED), 10);
				return isNaN(y) ? YEAR_SEED : y;
			});
		})
	);

	// Did this tab/slot already carry a drafted year when the page mounted? Without
	// this, rehydrating a draft whose year happens to equal YEAR_SEED — or simply
	// reloading after answering — would read as "untouched". Reads the immutable
	// savedDraft snapshot taken at load, so it needs no reactive state of its own.
	function wasYearDrafted(tabPosition: number, si: number): boolean {
		const tabDraft = savedDraft[String(tabPosition)] ?? [];
		return (tabDraft[si]?.fieldValues?.['year'] ?? '').trim() !== '';
	}

	// Did the team actually operate this tab/slot's year input in THIS session?
	// Seeded from the saved draft, which (see the persist effect) now only carries a
	// year once it has really been answered. Set from YearInput's ontouched — a real
	// DOM event — and by a free_answer reveal, never from comparing the value: the
	// hydration clamp described at YEAR_SEED makes any value comparison read
	// "answered" for the tab that happens to be rendered.
	// Sparse object keyed `tabIdx:slotIdx`, the same shape (and for the same reason)
	// as doubtTabs below: nothing has to read data.tabs at init, a missing key is
	// simply falsy, and $state's proxy tracks reads of keys that don't exist yet.
	let yearTouched = $state<Record<string, boolean>>({});

	function markYearTouched(ti: number, si: number) {
		yearTouched[`${ti}:${si}`] = true;
	}

	/** The numeric year this tab/slot carried in the saved draft, if any. */
	function draftedYearFor(tabPosition: number, si: number): number | null {
		const raw = (savedDraft[String(tabPosition)] ?? [])[si]?.fieldValues?.['year'] ?? '';
		if (!raw.trim()) return null;
		const n = parseInt(raw, 10);
		return isNaN(n) ? null : n;
	}

	/**
	 * The year a free_answer reveal handed this tab/slot, if any. Read from the
	 * SERVER's reveal map — the exact data that renders the 💡 badge — so the badge
	 * and the input cannot disagree about what was revealed. Only meaningful while
	 * the year renders as a number input; in open_text mode a revealed year lives in
	 * allDrafts like any other text field and is persisted with it.
	 */
	function revealedYearFor(ti: number, si: number): number | null {
		if (!yearIsNumericMode) return null;
		const tabId = data.tabs[ti]?.id;
		if (!tabId) return null;
		const raw = data.freeAnswerReveal[freeAnswerRevealKey(tabId, si, 'year')];
		if (!raw) return null;
		const n = parseInt(raw, 10);
		return isNaN(n) ? null : n;
	}

	/** The single rule for "this tab/slot's year counts as answered". */
	function yearIsAnswered(ti: number, tabPosition: number, si: number): boolean {
		return (
			wasYearDrafted(tabPosition, si) ||
			yearTouched[`${ti}:${si}`] === true ||
			// A revealed year is answered by definition — the team was given it. This
			// keeps the dot correct even on a device whose localStorage never held the
			// draft, from the same server data the badge uses.
			revealedYearFor(ti, si) !== null
		);
	}

	// Re-assert the year AFTER hydration.
	//
	// The server has no localStorage, so the SSR'd markup always carries YEAR_SEED.
	// That is below YearInput's min, so the browser clamps the rendered input and
	// Svelte's binding writes the clamped number back into state while hydrating
	// (see YEAR_SEED). That read-back happens AFTER this component's initialiser and
	// therefore silently overwrote whatever the initialiser had restored — a revealed
	// year, or a year the team set before reloading. The badge survived a refresh
	// because it is server-rendered from server data; the slider did not.
	//
	// onMount runs once the children have hydrated, which is the first moment a write
	// here sticks. Deliberately assigns values only: nothing is marked touched, so a
	// tab with no draft and no reveal keeps its untouched state and its "empty" dot.
	onMount(() => {
		for (let ti = 0; ti < data.tabs.length; ti++) {
			const tab = data.tabs[ti];
			const slotCount = Math.max(tab.sourceTracks.length, 1);
			for (let si = 0; si < slotCount; si++) {
				// The team's own draft wins over the reveal: they may have moved the
				// slider off the revealed year, and that is still their answer.
				const authoritative = draftedYearFor(tab.position, si) ?? revealedYearFor(ti, si);
				if (authoritative !== null && allYearValues[ti]?.[si] !== authoritative) {
					allYearValues[ti][si] = authoritative;
				}
			}
		}
	});

	// ── Multi-artist tags: per-tab, per-slot (C1 stuk 2) ──────────────────────
	// Replaces the old collab UI, which joined its inputs with ' & '. That format
	// silently stopped scoring the moment C1 stuk 1 landed: the scorer splits on
	// '\n' (parseArtistTags), so "Ran-D & Adaro" arrived as ONE tag and matched
	// neither artist of a T1 track whose artists[] is ['Ran-D','Adaro'].
	//
	// Rendered for open_text AND combobox, because BOTH need it: an artist field in
	// open_text mode is a single-line input, so a player literally cannot type a
	// '\n'-separated list — a multi-artist track would be unanswerable there. Only
	// the SUGGESTIONS are mode-gated (see artistPool below).
	const artistIsTagged = $derived(
		variantFields.includes('artist' as AnswerField) &&
			(data.fieldModes['artist'] === 'combobox' || data.fieldModes['artist'] === 'open_text')
	);
	// Suggestions only in combobox mode. open_text means "answer from memory" — the
	// answer pool is the artist list, so suggesting from it there would hand the
	// answer over and erase the difficulty difference between the two modes.
	const artistPool = $derived(
		data.fieldModes['artist'] === 'combobox' ? (data.pools['artist'] ?? []) : []
	);

	let artistTags = $state<string[][][]>(
		data.tabs.map((tab) => {
			const tabDraft = savedDraft[String(tab.position)] ?? [];
			const slotCount = Math.max(tab.sourceTracks.length, 1);
			return Array.from({ length: slotCount }, (_, si) =>
				// parseArtistTags is the scorer's own splitter — a legacy ' & ' draft
				// therefore restores as ONE tag ("Ran-D & Adaro"), visible and fixable,
				// rather than being re-split by a rule the scorer doesn't share.
				parseArtistTags(tabDraft[si]?.fieldValues?.['artist'] ?? '')
			);
		})
	);

	// Fragment chip toggle
	/**
	 * Een fragmentnummer aan- of uitvinken, met een BOVENGRENS.
	 *
	 * `max` is het aantal fragmenten dat één track binnen deze tab heeft — de
	 * server leidt het af uit de clips (zie maxFragmentsPerSlot in de load), het
	 * staat hier niet als getal. Zit de speler op de grens, dan doet een nieuw
	 * nummer niets tot hij er eerst één weghaalt; uitvinken kan altijd.
	 *
	 * De grens staat HIER én op de knop, en dat is met opzet: `disabled` is wat de
	 * speler ziet, deze regel is wat het waar maakt. Een uitgeschakelde knop is
	 * een mededeling, geen grens — hij verdwijnt bij elke andere aanroeper.
	 *
	 * De onthulpaden (free_answer / X-Ray / Gratis Tab) komen hier NIET langs:
	 * die schrijven het serverantwoord in één keer weg (zie applyRevealToDraft).
	 * Dat hoort ook niet begrensd te worden — dat ís het goede antwoord, en het
	 * past per definitie binnen de grens.
	 *
	 * max <= 0 betekent "geen grens" (een tab zonder afleidbare groepsgrootte) en
	 * laat het oude gedrag staan.
	 */
	function toggleFragment(tabIdx: number, slotIdx: number, fragNum: number, max: number) {
		const frags = allDrafts[tabIdx][slotIdx].fragments ?? [];
		if (frags.includes(fragNum)) {
			allDrafts[tabIdx][slotIdx].fragments = frags.filter((n) => n !== fragNum);
		} else {
			if (max > 0 && frags.length >= max) return;
			allDrafts[tabIdx][slotIdx].fragments = [...frags, fragNum].sort((a, b) => a - b);
		}
	}

	// Persist draft to localStorage on any state change
	$effect(() => {
		// No attempt yet (pre-game gate) → nothing to persist. Result landed → this
		// run is done, clear instead of re-persisting the hydrated draft (referencing
		// `result` here makes the effect re-fire and clear once it's set).
		if (!data.attempt || result) {
			if (result && typeof localStorage !== 'undefined') localStorage.removeItem(DRAFT_KEY);
			return;
		}
		const d: Record<string, SlotDraft[]> = {};
		for (let ti = 0; ti < data.tabs.length; ti++) {
			const tab = data.tabs[ti];
			const slotCount = Math.max(tab.sourceTracks.length, 1);
			d[String(tab.position)] = Array.from({ length: slotCount }, (_, si) => {
				// joinArtistTags is the exact inverse of the scorer's parseArtistTags —
				// one tag joins to a plain string with no newline, which is what keeps a
				// single-artist answer byte-identical to pre-C1.
				const artistVal = artistIsTagged
					? joinArtistTags(artistTags[ti]?.[si] ?? [])
					: (allDrafts[ti]?.[si]?.fieldValues['artist'] ?? '');
				return {
					fieldValues: {
						...allDrafts[ti]?.[si]?.fieldValues,
						...(artistIsTagged ? { artist: artistVal } : {}),
						// Only persist a year the team actually set. Writing it
						// unconditionally made the draft claim every tab had a year
						// answered — including the untouched seed — so after any reload
						// wasYearDrafted() was true everywhere and every tab's fill dot
						// showed "partly filled in" on a completely blank challenge.
						// The SUBMIT payload still always carries a year; that is
						// buildAnswersForSubmit's job, not this one.
						...(hasYear && yearIsNumericMode && yearIsAnswered(ti, tab.position, si)
							? { year: String(allYearValues[ti]?.[si] ?? YEAR_SEED) }
							: {})
					},
					fragments: allDrafts[ti]?.[si]?.fragments
				};
			});
		}
		if (typeof localStorage !== 'undefined') {
			localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
		}
	});

	function buildAnswersForSubmit(): Record<string, SlotDraft[]> {
		const d: Record<string, SlotDraft[]> = {};
		for (let ti = 0; ti < data.tabs.length; ti++) {
			const tab = data.tabs[ti];
			const slotCount = Math.max(tab.sourceTracks.length, 1);
			d[String(tab.position)] = Array.from({ length: slotCount }, (_, si) => {
				// joinArtistTags is the exact inverse of the scorer's parseArtistTags —
				// one tag joins to a plain string with no newline, which is what keeps a
				// single-artist answer byte-identical to pre-C1.
				const artistVal = artistIsTagged
					? joinArtistTags(artistTags[ti]?.[si] ?? [])
					: (allDrafts[ti]?.[si]?.fieldValues['artist'] ?? '');
				return {
					fieldValues: {
						...allDrafts[ti]?.[si]?.fieldValues,
						...(artistIsTagged ? { artist: artistVal } : {}),
						...(hasYear && yearIsNumericMode
							? { year: String(allYearValues[ti]?.[si] ?? 1990) }
							: {})
					},
					fragments: allDrafts[ti]?.[si]?.fragments
				};
			});
		}
		return d;
	}

	// Aantal te raden tracks, voor het overzicht op de pre-game poort. Som van de
	// bron-tracks over alle tabs: een mashup met 3 bronnen in één tab telt als 3,
	// een standaard challenge met 5 tabs als 5, en een fragments-challenge met 3
	// beurten van 3 tracks als 9 — dat laatste is precies waarom hier de BRON-
	// TRACKS geteld worden en niet de tabs.
	const gateTrackCount = $derived(
		data.tabs.reduce((n, t) => n + Math.max(t.sourceTracks.length, 1), 0)
	);

	/**
	 * Welke velden deze challenge vraagt, en welke daarvan bonus zijn — afgeleid
	 * uit de geladen data, niet uit een lijstje per variant.
	 *
	 * `data.tabs[].fields` is de bron: zodra een tab eigen velden heeft (C3b)
	 * staat daar zijn eigen lijst in, en zonder override staat er de
	 * challengebrede lijst. De UNIE over de tabs is dus in beide gevallen het
	 * eerlijke antwoord op "wat moet je invullen". De VOLGORDE komt uit
	 * `data.variantFields`, die de host-console via points_config.fields[]
	 * vastlegt; wat daar niet in staat komt er achteraan.
	 */
	const gateFieldNames = $derived.by(() => {
		const present = data.tabs.flatMap((t) => t.fields ?? []);
		const source = present.length > 0 ? present : variantFields.map((f) => String(f));

		// Volgorde uit variantFields (= points_config.fields[], de ▲/▼-volgorde uit
		// de host-console), daarna wat alleen op een tab staat.
		const ordered = variantFields.map((f) => String(f)).filter((f) => source.includes(f));
		return [...ordered, ...source.filter((f) => !ordered.includes(f))].filter(
			(f, i, a) => a.indexOf(f) === i
		);
	});

	const gateBonusFields = $derived.by(() => {
		const bonus = [...(data.bonusFields ?? []), ...data.tabs.flatMap((t) => t.bonusFields ?? [])];
		return gateFieldNames.filter((f) => bonus.includes(f));
	});

	// ── Tab state ─────────────────────────────────────────────────────────────
	let activeTabIndex = $state(0);
	const activeTab = $derived(data.tabs[activeTabIndex]);
	const isMultiTab = $derived(data.tabs.length > 1);
	const isLastTab = $derived(activeTabIndex === data.tabs.length - 1);

	// The ONE tab-switch path. The tab pills, Previous and Next all call this — a
	// second navigation route would be a second way to miss the {#key activeTabIndex}
	// remount and the draft-persist $effect that both hang off this single mutation.
	// Drafts themselves live in allDrafts/allYearValues/artistTags, which are indexed
	// per tab and never rebuilt on switch, so any tab order is non-destructive.
	function goToTab(i: number) {
		if (i < 0 || i > data.tabs.length - 1) return;
		activeTabIndex = i;
	}
	// Answer slot tabs (mashup + fragments only)
	let activeSlotIndex = $state(0);

	// The answer slot the player is actually on. Only multi-source tabs (mashup /
	// fragments) have more than one; every other tab is slot 0. Clamped because
	// activeSlotIndex survives a tab switch and the new tab may have fewer slots.
	// Used both to render and to address a free_answer reveal, so the badge and
	// the powerup can't disagree about which slot is meant.
	const activeSlotEffective = $derived(
		isMultiSource && activeTab
			? Math.min(activeSlotIndex, Math.max(activeTab.sourceTracks.length, 1) - 1)
			: 0
	);

	// The tabs a multi-reveal powerup (x_ray, free_tab) can address, labelled the
	// way the tab strip labels them so "Tab 2" in the picker is the "Tab 2" the
	// player clicks. `fields` is each tab's RESOLVED field set (the same
	// resolveTabFields output the reveal resolver validates against), so a cell the
	// server would refuse is never offered in the first place.
	const revealTabs = $derived(
		data.tabs.map((t, i) => ({
			id: t.id,
			// `tabUnit`, niet het vaste woord "Tab": de tabbalk erboven zegt bij
			// mashup en fragments "Beurt", en de kiezer hoort hetzelfde ding hetzelfde
			// te noemen.
			label: `${tabUnit} ${i + 1}`,
			fields: t.fields,
			slotCount: Math.max(t.sourceTracks.length, 1)
		}))
	);

	// ── Per-tab fill status + doubt marker (session-only) ─────────────────────
	// Both are pure client state. Nothing here is persisted, submitted, or read by
	// the scorer — the fill status is a live read of the same draft signals the
	// inputs write to, and the doubt marker is a scratch flag that dies with the
	// page.
	type FillStatus = 'empty' | 'partial' | 'full';

	// "Answered" per field, defined per input type. Strict throughout: whitespace is
	// not an answer (eis 3).
	//   artist (tagged modes) → at least one tag
	//   year   (numeric modes)→ drafted earlier, or operated this session
	//                           (yearIsAnswered). A year input always holds a number,
	//                           so this can only be tracked, never derived — see
	//                           YEAR_SEED. Any year the team sets counts, including
	//                           one they land back on the seed with.
	//   grouping              → at least one fragment chip picked for that slot
	//   everything else       → non-blank string in the draft
	// Modes come from the challenge-wide data.fieldModes on purpose: they are what
	// actually decides which input renders and therefore which state that input
	// writes to. Using a per-tab mode here would let the check read artistTags while
	// the form wrote to allDrafts.
	function isFieldAnswered(field: string, ti: number, tabPosition: number, si: number): boolean {
		if (field === 'artist' && artistIsTagged) return (artistTags[ti]?.[si]?.length ?? 0) > 0;
		if (field === 'year' && yearIsNumericMode) return yearIsAnswered(ti, tabPosition, si);
		if (field === 'grouping') return (allDrafts[ti]?.[si]?.fragments?.length ?? 0) > 0;
		return (allDrafts[ti]?.[si]?.fieldValues?.[field] ?? '').trim() !== '';
	}

	// $derived.by, not a snapshot: it re-reads allDrafts / allYearValues / artistTags,
	// so a keystroke moves the strip without a tab switch (eis 2).
	//
	// Fields are THIS tab's resolved C3b fields (data.tabs[i].fields, produced by
	// resolveTabFields in the load — see +page.server.ts), not the challenge-wide
	// variantFields. Bonus fields are excluded, also per tab. A multi-slot tab
	// (mashup / fragments) counts every slot's fields: full means every non-bonus
	// field of every slot is answered.
	const tabFillStatus = $derived.by<FillStatus[]>(() =>
		data.tabs.map((tab, ti) => {
			const bonus = new Set(tab.bonusFields ?? []);
			const scored = (tab.fields ?? []).filter((f) => !bonus.has(f));
			const slotCount = Math.max(tab.sourceTracks.length, 1);
			let answered = 0;
			let total = 0;
			for (let si = 0; si < slotCount; si++) {
				for (const f of scored) {
					total++;
					if (isFieldAnswered(f, ti, tab.position, si)) answered++;
				}
			}
			// A tab with no non-bonus fields at all has nothing to fill; calling it
			// 'full' keeps it from sitting permanently on the "you missed this" colour.
			if (total === 0) return 'full';
			return answered === 0 ? 'empty' : answered === total ? 'full' : 'partial';
		})
	);

	// Session-only doubt flags, keyed by tab index. No localStorage, no DB: they are
	// gone on reload, and after submit the results screen replaces this template
	// entirely. Sparse object rather than a pre-sized array so nothing has to read
	// data.tabs at init — a missing key is simply falsy, and $state's proxy tracks
	// reads of keys that don't exist yet.
	let doubtTabs = $state<Record<number, boolean>>({});
	function toggleDoubt(i: number) {
		doubtTabs[i] = !doubtTabs[i];
	}

	// ── Audio player ──────────────────────────────────────────────────────────
	let waveformRef = $state<Waveform | undefined>(undefined);
	let isPlaying = $state(false);
	let currentTime = $state(0);
	let duration = $state(0);
	// For fragments: which clip index is active in the current tab
	let activeClipIndex = $state(0);

	const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
	const timeLabel = $derived(`${fmt(currentTime)} / ${fmt(duration || 0)}`);

	function togglePlay() {
		waveformRef?.playPause();
	}

	// Reset clip + slot index when tab changes
	$effect(() => {
		void activeTabIndex;
		activeClipIndex = 0;
		activeSlotIndex = 0;
		isPlaying = false;
	});

	// ── Powerup state ─────────────────────────────────────────────────────────
	// Tot wanneer deze beurt loopt, op de klok van DEZE telefoon. Komt uit de load en
	// wordt bijgesteld door vraagBeurtNa() (zie Form + auto-submit).
	let deadline = $state<number | null>(data.timerEndsAt);
	let freeAnswerReveals = $state<Record<string, string>>({ ...data.freeAnswerReveal });

	// ── Lifeline hints ────────────────────────────────────────────────────────
	//
	// A hint is NOT a reveal. It is a masked string ("R______ O_ R______") for a
	// field the team has not got right yet, rendered read-only beside that field —
	// the team still types the answer itself. So it deliberately does NOT go
	// through onPowerupActivated / applyRevealToDraft: nothing is written into the
	// draft, no input is touched, and the tab fill dots keep reading the team's own
	// answers rather than lighting up because a powerup fired.
	//
	// Keyed by the SAME (tab, slot, field) triple reveals use, so a hint sits next
	// to the field it belongs to on the tab it belongs to. Seeded from the server
	// (rebuilt from the stored lifeline row on every load), which is what makes it
	// survive a refresh and stay up for the rest of the challenge.
	// Two layers rather than one seeded snapshot: the server map stays live (a
	// reload or invalidation re-supplies it) and hints added during this session
	// layer on top. Same visible behaviour as freeAnswerReveals' seeded copy above,
	// without capturing `data` at init.
	let addedLifelineHints = $state<Record<string, string>>({});
	const lifelineHints = $derived({ ...(data.lifelineHints ?? {}), ...addedLifelineHints });

	function onLifelineHints(hints: LifelineHint[]) {
		const added: Record<string, string> = {};
		for (const h of hints) {
			added[freeAnswerRevealKey(h.tabId, h.slotIndex, h.field)] = h.mask;
		}
		addedLifelineHints = { ...addedLifelineHints, ...added };
	}

	/** The masked hint for one field of the active tab, if Lifeline produced one. */
	function lifelineFor(field: string, slot: number): string | undefined {
		const id = activeTab?.id;
		if (!id) return undefined;
		return lifelineHints[freeAnswerRevealKey(id, slot, field)];
	}

	// ── Incoming timer attacks (stuk 2: freeze + time_drain) ───────────────────
	// Both are payload-driven marker rows on the SAME realtime channel/convention
	// as time_boost — verschuifKlok(added_seconds) moves the deadline this
	// page reads from (line ~287); the server-side deadline is moved identically
	// by /api/auto-submit's summation over the same effect rows. freeze ALSO gets
	// a blocking visual overlay (no server round-trip — it just times out client-side).
	let freezeUntil = $state<number | null>(null);
	let freezeSourceName = $state('');
	let freezeRemainingMs = $state(0);
	const isFrozen = $derived(!!freezeUntil && freezeRemainingMs > 0);

	let drainToast = $state<{ sourceName: string } | null>(null);
	let drainToastTimer: ReturnType<typeof setTimeout> | undefined;

	/** Tijd die de host heeft bijgegeven — zie de time_boost-tak in de realtime-handler. */
	let boostToast = $state<{ seconds: number } | null>(null);
	let boostToastTimer: ReturnType<typeof setTimeout> | undefined;

	// ── Incoming lock attack (stuk 3 FINAL: tap_to_break) ──────────────────────
	// UNLIKE freeze/time_drain's pre-consumed markers, tap_to_break's team_effects
	// row stays ACTIVE (no consumed_at) until broken — loadActiveEffects already
	// re-surfaces it here on every page load, so a reload restores the lock for
	// free (the tap counter itself resets to 0, client-local, by design). Live
	// arrival while the page is open comes from the SAME effectsBoostChannel INSERT
	// handler below, not a separate subscription.
	type TapLock = { effectId: string; sourceName: string; tapsRequired: number };
	function findActiveTapLock(): TapLock | null {
		const row = data.activeEffects?.find(
			(e) =>
				e.effect_type === 'tap_to_break' &&
				(e.payload as { challenge_id?: string }).challenge_id === data.challenge.id
		);
		if (!row) return null;
		const p = row.payload as { taps_required?: number; source_team_name?: string };
		return {
			effectId: row.id,
			sourceName: p.source_team_name || 'Another team',
			tapsRequired: p.taps_required ?? 20
		};
	}
	let tapLock = $state<TapLock | null>(findActiveTapLock());

	$effect(() => {
		if (!freezeUntil) {
			freezeRemainingMs = 0;
			return;
		}
		const tick = () => {
			const rem = Math.max(0, freezeUntil! - Date.now());
			freezeRemainingMs = rem;
			if (rem === 0) freezeUntil = null;
		};
		tick();
		const iv = setInterval(tick, 250);
		return () => clearInterval(iv);
	});

	/**
	 * Write a revealed answer into the draft the way THAT field's input reads it.
	 *
	 * Every field type keeps its answer somewhere different, so a single
	 * "string into allDrafts" write only ever worked for the plain text inputs —
	 * on a tagged artist field the value landed in a draft key nothing renders,
	 * which is why the badge appeared but the chip never did. The dispatch below
	 * deliberately mirrors isFieldAnswered()'s, so "prefilled" and "answered"
	 * cannot disagree.
	 *
	 * Returns false when the field's input cannot take the value, in which case the
	 * badge stays as the only surface — better than a half-written draft.
	 *
	 * The full matrix, so the absence of a branch reads as a decision rather than an
	 * omission. "Draft target" is the structure the RENDERING component binds to:
	 *
	 *   field/mode                     component        draft target        branch
	 *   artist (combobox|open_text)    ArtistTagInput   artistTags[ti][si]  yes
	 *   artist (multiple_choice)       MultipleChoice   fieldValues[field]  fallback
	 *   year (slider|typeable_number)  YearInput        allYearValues[ti]   yes
	 *   year (other modes)             per mode         fieldValues[field]  fallback
	 *   title / festival / label /     Combobox,        fieldValues[field]  fallback
	 *     vocal_source (any of         OpenText,
	 *     combobox/open_text/          MultipleChoice
	 *     multiple_choice)
	 *   grouping                       fragment chips   — (per-slot, no answer) refused
	 *
	 * The two guards mirror the template's own conditions (artistIsTagged,
	 * yearIsNumericMode), so "which input is on screen" and "where the reveal is
	 * written" cannot disagree. Everything else binds to fieldValues, which is why
	 * one fallback covers combobox, open_text and multiple_choice together — a
	 * per-mode branch there would be three copies of the same assignment.
	 *
	 * NOTE: a combobox field used to show nothing after a reveal despite this
	 * writing the right key. That was never a missing branch here — Combobox kept a
	 * mount-time COPY of the value as its visible text and ignored later external
	 * writes. Fixed in the component ($lib/components/ui/Combobox.svelte), which is
	 * the only place that could see it.
	 */
	function applyRevealToDraft(reveal: RevealResult, ti: number): boolean {
		const { value, tags, field, slotIndex: si } = reveal;

		// artist in a tagged mode → artistTags[ti][si], one chip per scorer target.
		// `tags` comes from the server precisely because the ' & '-joined string is
		// not re-splittable (see RevealResult.tags); the single-chip fallback is the
		// pre-tag shape, still correct for a single-artist track.
		if (field === 'artist' && artistIsTagged) {
			if (!artistTags[ti]?.[si]) return false;
			artistTags[ti][si] = tags?.length ? [...tags] : [value];
			return true;
		}

		// year in a numeric mode → allYearValues[ti][si], a number, plus the touch
		// flag so the tab's fill dot updates immediately.
		if (field === 'year' && yearIsNumericMode) {
			const n = parseInt(value, 10);
			if (isNaN(n) || !allYearValues[ti]) return false;
			allYearValues[ti][si] = n;
			markYearTouched(ti, si);
			return true;
		}

		// grouping → de fragmentchips van dit slot. De server levert het antwoord als
		// '1, 4, 7' (groupingAnswerForTrack, dezelfde string die het resultaatscherm
		// als correct toont); hier wordt dat weer een getallenlijst, precies de vorm
		// die toggleFragment en de scorer gebruiken.
		//
		// Dit was voorheen een `return false`-wacht: de server weigerde grouping
		// helemaal. Zonder de clipnummers is een onthuld antwoord op een
		// fragments-track niet compleet — je weet dan welke track het is maar niet
		// welke fragmenten erbij horen, en dat is precies het deel dat punten kost.
		if (field === 'grouping') {
			if (!allDrafts[ti]?.[si]) return false;
			const nums = value
				.split(',')
				.map((n) => parseInt(n.trim(), 10))
				.filter((n) => Number.isFinite(n));
			if (!nums.length) return false;
			allDrafts[ti][si].fragments = nums;
			return true;
		}

		// open_text / combobox / multiple_choice all bind straight to the draft's
		// fieldValues, so one write serves all three. A multiple_choice value that
		// isn't among the host's options simply highlights nothing — the draft still
		// carries the correct answer and still scores.
		if (!allDrafts[ti]?.[si]) return false;
		allDrafts[ti][si].fieldValues[field] = value;
		return true;
	}

	// Every reveal — free_answer's single one, x_ray's five, free_tab's whole tab —
	// arrives here as a list and is applied one at a time by the SAME two steps:
	// key the badge on (tab, slot, field), then pre-fill that one slot. The loop is
	// the only difference between one reveal and many; there is no second apply path.
	function onPowerupActivated(reveals: RevealResult[]) {
		const added: Record<string, string> = {};
		for (const reveal of reveals) {
			const { value, field, tabId, slotIndex } = reveal;
			added[freeAnswerRevealKey(tabId, slotIndex, field)] = value;
			// Pre-fill ONLY the slot the answer belongs to. This used to write the value
			// into every tab and every slot, which handed a mashup team three "free"
			// artists from one powerup and put tab 1's answer under tab 2's inputs.
			const ti = data.tabs.findIndex((t) => t.id === tabId);
			if (ti >= 0) applyRevealToDraft(reveal, ti);
		}
		freeAnswerReveals = { ...freeAnswerReveals, ...added };
	}

	// ── X-Ray budget ──────────────────────────────────────────────────────────
	//
	// X-Ray is not a one-shot: activating it opens a counter of reveals the team
	// spends one field at a time, on any tab. The counter lives server-side in the
	// x_ray team_effects row (loadActiveEffects hands it over on every load, so it
	// survives a refresh); this is the local mirror that drives the buttons.
	//
	// Each spend posts to /api/powerups/xray-reveal, which runs free_answer's own
	// resolver and returns a RevealResult — handed to the SAME onPowerupActivated
	// the powerup modal uses, so the badge, the per-tab keying and the per-field
	// pre-fill are one implementation, not one per powerup.
	function readXrayRemaining(): number {
		const row = data.activeEffects?.find((e) => e.effect_type === 'x_ray');
		const n = (row?.payload as { reveals_remaining?: number } | undefined)?.reveals_remaining;
		return typeof n === 'number' ? n : 0;
	}
	let xrayRemaining = $state(readXrayRemaining());
	let xraySpending = $state<string | null>(null);
	let xrayError = $state('');
	let xrayErrorTimer: ReturnType<typeof setTimeout> | undefined;

	async function spendXrayReveal(field: string, slot: number) {
		const tabId = activeTab?.id;
		if (!tabId || xrayRemaining <= 0 || xraySpending) return;
		const key = freeAnswerRevealKey(tabId, slot, field);
		xraySpending = key;
		xrayError = '';
		try {
			const res = await fetch('/api/powerups/xray-reveal', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					challenge_id: data.challenge.id,
					tab_id: tabId,
					slot_index: slot,
					field
				})
			});
			const body = (await res.json().catch(() => null)) as {
				reveal?: RevealResult;
				remaining?: number;
				error?: string;
			} | null;
			if (!res.ok || !body?.reveal) {
				// A refused cell costs no budget — the count is left exactly as it was.
				xrayError = body?.error ?? 'Reveal failed';
				clearTimeout(xrayErrorTimer);
				xrayErrorTimer = setTimeout(() => (xrayError = ''), 5000);
				return;
			}
			onPowerupActivated([body.reveal]);
			if (typeof body.remaining === 'number') xrayRemaining = body.remaining;
		} catch {
			xrayError = 'Network hiccup — try again';
			clearTimeout(xrayErrorTimer);
			xrayErrorTimer = setTimeout(() => (xrayError = ''), 5000);
		} finally {
			xraySpending = null;
		}
	}

	// A reveal belongs to one (tab, slot, field); the badge shows only there.
	function revealFor(field: string, slot: number): string | undefined {
		const id = activeTab?.id;
		if (!id) return undefined;
		return freeAnswerReveals[freeAnswerRevealKey(id, slot, field)];
	}

	// ── Timer ─────────────────────────────────────────────────────────────────
	let timerMs = $state<number | null>(null);

	function fmtMs(ms: number): string {
		const s = Math.ceil(ms / 1000);
		return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
	}

	// Kleurtrap van de klok uit de designbron (7B): boven een minuut gedempt,
	// onder een minuut geel, laatste 30 seconden magenta — telkens met een
	// bijpassende glow eronder.
	const timerSec = $derived(timerMs === null ? null : Math.ceil(timerMs / 1000));
	const timerColor = $derived(
		timerSec === null
			? '#8E9BC9'
			: timerSec > 60
				? '#8E9BC9'
				: timerSec > 30
					? '#FFE600'
					: '#FF2DAA'
	);
	const timerGlow = $derived(
		timerSec === null
			? 'rgba(142,155,201,0.2)'
			: timerSec > 60
				? 'rgba(142,155,201,0.2)'
				: timerSec > 30
					? 'rgba(255,230,0,0.4)'
					: 'rgba(255,45,170,0.55)'
	);

	// ── Form + auto-submit ────────────────────────────────────────────────────
	let formEl = $state<HTMLFormElement | undefined>(undefined);
	let submitting = $state(false);
	let startingChallenge = $state(false);

	function triggerSubmit() {
		if (submitting || result) return;
		submitting = true;
		formEl?.requestSubmit();
	}

	// Enter must never submit this form — teams were finishing a multi-tab challenge
	// with a half answer by hitting Enter in a field (submit is is_final). Bubble
	// phase on purpose: a component that owns Enter itself (ArtistTagInput adds a
	// tag) has already run its own handler by the time this fires, and
	// preventDefault only kills the browser's implicit form submission, never a
	// handler that already ran. TEXTAREA keeps its newline; BUTTON keeps
	// Enter-as-click (relevant only on the last tab, where Submit exists).
	function onFormKeydown(e: KeyboardEvent) {
		if (e.key !== 'Enter') return;
		const tag = (e.target as HTMLElement | null)?.tagName;
		if (tag === 'TEXTAREA' || tag === 'BUTTON') return;
		e.preventDefault();
	}

	/**
	 * Vraag de server hoe deze beurt ervoor staat.
	 *
	 * Live-berichten zijn sneller, maar een telefoon die vergrendeld was of even
	 * geen wifi had heeft ze gemist en krijgt ze niet alsnog. Dan stond er een
	 * verkeerde klok, of bleef een teruggezette challenge gewoon openstaan.
	 */
	let navraag: Promise<void> | null = null;
	function vraagBeurtNa(): Promise<void> {
		navraag ??= haalBeurt().finally(() => (navraag = null));
		return navraag;
	}
	async function haalBeurt() {
		if (!data.attempt) return;
		try {
			const res = await fetch(`/api/beurt/${data.challenge.id}`, {
				signal: AbortSignal.timeout(3000)
			});
			if (!res.ok) return;
			const beurt = (await res.json()) as {
				attemptId: string | null;
				ended: boolean;
				remainingMs: number | null;
			};
			if (submitting) return;
			if (beurt.attemptId !== data.attempt.id || (beurt.ended && !result)) {
				window.location.reload();
				return;
			}
			if (!beurt.ended && beurt.remainingMs !== null) deadline = Date.now() + beurt.remainingMs;
		} catch {
			// Geen verbinding: de klok loopt door op wat we al wisten.
		}
	}

	/** Meteen verschuiven voor het oog, en daarna de echte eindtijd ophalen. */
	function verschuifKlok(seconds: number) {
		if (deadline !== null) deadline += seconds * 1000;
		void vraagBeurtNa();
	}

	onMount(() => {
		let iv: ReturnType<typeof setInterval> | undefined;

		if (data.timerEndsAt) {
			let laatsteCheck = false;
			const update = async () => {
				const rest = () => Math.max(0, (deadline ?? 0) - Date.now());
				timerMs = rest();
				if (timerMs > 0 || result || submitting || laatsteCheck) return;
				// Voor het automatisch inleveren eerst navragen: misschien is er tijd
				// bijgekomen die deze telefoon gemist heeft. Inleveren is definitief.
				laatsteCheck = true;
				await vraagBeurtNa();
				laatsteCheck = false;
				if (rest() === 0) triggerSubmit();
			};
			void update();
			iv = setInterval(() => void update(), 500);
		}

		const bijWakker = () => {
			if (document.visibilityState === 'visible') void vraagBeurtNa();
		};
		document.addEventListener('visibilitychange', bijWakker);
		window.addEventListener('online', bijWakker);
		window.addEventListener('pageshow', bijWakker);
		const navraagIv = setInterval(bijWakker, 15_000);
		void vraagBeurtNa();

		// Time-boost realtime: team_effects INSERT fires when a held powerup is activated
		const effectsBoostChannel = supabaseBrowser
			.channel(`challenge-time-boost-${data.team.id}-${data.challenge.id}`)
			.on(
				'postgres_changes',
				{
					event: 'INSERT',
					schema: 'public',
					table: 'team_effects',
					filter: `team_id=eq.${data.team.id}`
				},
				(payload) => {
					const row = payload.new as {
						id: string;
						effect_type: string;
						payload: Record<string, unknown>;
					};
					if (row.effect_type === 'time_boost') {
						const p = row.payload as {
							added_seconds?: number;
							challenge_id?: string;
							source?: string;
						};
						if (p.challenge_id === data.challenge.id) {
							verschuifKlok(p.added_seconds ?? 30);
							// Tijd die de HOST bijgeeft heeft geen kaart en geen animatie voor
							// zich uit: zonder melding springt de klok gewoon vooruit, en dat
							// is even verwarrend als tijd die verdwijnt (waar time_drain wél
							// een toast voor heeft). Een eigen powerup-activatie krijgt er
							// geen — daar is de kaart zelf de aankondiging.
							if (p.source === 'host') {
								boostToast = { seconds: p.added_seconds ?? 30 };
								if (boostToastTimer) clearTimeout(boostToastTimer);
								boostToastTimer = setTimeout(() => (boostToast = null), 5000);
							}
						}
					} else if (row.effect_type === 'freeze') {
						const p = row.payload as {
							added_seconds?: number;
							challenge_id?: string;
							source_team_name?: string;
						};
						if (p.challenge_id === data.challenge.id) {
							verschuifKlok(p.added_seconds ?? 30);
							freezeSourceName = p.source_team_name || 'Another team';
							freezeUntil = Date.now() + 30_000;
						}
					} else if (row.effect_type === 'time_drain') {
						const p = row.payload as {
							added_seconds?: number;
							challenge_id?: string;
							source_team_name?: string;
						};
						if (p.challenge_id === data.challenge.id) {
							verschuifKlok(p.added_seconds ?? -15);
							drainToast = { sourceName: p.source_team_name || 'Another team' };
							if (drainToastTimer) clearTimeout(drainToastTimer);
							drainToastTimer = setTimeout(() => (drainToast = null), 4000);
						}
					} else if (row.effect_type === 'x_ray') {
						// A teammate on a second phone activated X-Ray — surface the fresh
						// budget here too, so the reveal buttons appear without a reload.
						const p = row.payload as { reveals_remaining?: number };
						if (typeof p.reveals_remaining === 'number') xrayRemaining = p.reveals_remaining;
					} else if (row.effect_type === 'tap_to_break') {
						// Unlike freeze/time_drain this doesn't move the clock — it mounts
						// the lock, it doesn't move the deadline.
						const p = row.payload as {
							challenge_id?: string;
							taps_required?: number;
							source_team_name?: string;
						};
						if (p.challenge_id === data.challenge.id) {
							tapLock = {
								effectId: row.id,
								sourceName: p.source_team_name || 'Another team',
								tapsRequired: p.taps_required ?? 20
							};
						}
					}
				}
			)
			// X-Ray's counter is UPDATEd in place on every spend, so the budget needs an
			// UPDATE handler as well as the INSERT one above — this is what keeps a
			// second phone on the same team from showing a stale count (and running into
			// the server's compare-and-swap) after a teammate spends a reveal.
			.on(
				'postgres_changes',
				{
					event: 'UPDATE',
					schema: 'public',
					table: 'team_effects',
					filter: `team_id=eq.${data.team.id}`
				},
				(payload) => {
					const row = payload.new as {
						effect_type: string;
						payload: Record<string, unknown>;
						consumed_at: string | null;
					};
					if (row.effect_type !== 'x_ray') return;
					const p = row.payload as { reveals_remaining?: number };
					xrayRemaining = row.consumed_at ? 0 : (p.reveals_remaining ?? 0);
				}
			)
			.subscribe();

		const attemptChannel = supabaseBrowser
			.channel(`attempt-${data.challenge.id}-${data.team.id}`)
			.on(
				'postgres_changes',
				{
					event: 'UPDATE',
					schema: 'public',
					table: 'challenge_attempts',
					filter: `challenge_id=eq.${data.challenge.id}`
				},
				(payload) => {
					const updated = payload.new as { team_id: string; ended_at: string | null };
					// Guard !submitting: the server sets ended_at during action processing,
					// before the HTTP response arrives. Reloading here would wipe the action
					// result (including earnedPowerup) before the enhance callback can apply it.
					if (updated.team_id === data.team.id && updated.ended_at && !result && !submitting)
						window.location.reload();
				}
			)
			// De host heeft de challenge teruggezet. Bij een DELETE stuurt Supabase
			// alleen het id mee en werkt een filter niet, dus vergelijken we zelf.
			.on(
				'postgres_changes',
				{ event: 'DELETE', schema: 'public', table: 'challenge_attempts' },
				(payload) => {
					if ((payload.old as { id?: string }).id === data.attempt?.id && !submitting)
						window.location.reload();
				}
			)
			.subscribe();

		const submissionInsertChannel = supabaseBrowser
			.channel(`sub-insert-${data.challenge.id}-${data.team.id}`)
			.on(
				'postgres_changes',
				{
					event: 'INSERT',
					schema: 'public',
					table: 'submissions',
					filter: `challenge_id=eq.${data.challenge.id}`
				},
				(payload) => {
					const newSub = payload.new as { team_id: string; is_final: boolean };
					// Same guard as attemptChannel — don't reload if we're currently submitting.
					if (newSub.team_id === data.team.id && newSub.is_final && !result && !submitting)
						window.location.reload();
				}
			)
			.subscribe();

		let setChannel: ReturnType<typeof supabaseBrowser.channel> | null = null;
		if (data.activeSetId) {
			setChannel = supabaseBrowser
				.channel(`challenge-set-${data.activeSetId}`)
				.on(
					'postgres_changes',
					{
						event: 'UPDATE',
						schema: 'public',
						table: 'game_sets',
						filter: `id=eq.${data.activeSetId}`
					},
					(payload) => {
						if ((payload.new as { play_state?: string }).play_state === 'recap') {
							goto(`/play/waiting?set_id=${data.activeSetId}`);
						}
					}
				)
				.subscribe();
		}

		return () => {
			if (iv) clearInterval(iv);
			clearInterval(navraagIv);
			document.removeEventListener('visibilitychange', bijWakker);
			window.removeEventListener('online', bijWakker);
			window.removeEventListener('pageshow', bijWakker);
			if (drainToastTimer) clearTimeout(drainToastTimer);
			if (boostToastTimer) clearTimeout(boostToastTimer);
			supabaseBrowser.removeChannel(effectsBoostChannel);
			supabaseBrowser.removeChannel(attemptChannel);
			supabaseBrowser.removeChannel(submissionInsertChannel);
			if (setChannel) supabaseBrowser.removeChannel(setChannel);
		};
	});

	// ── Result ────────────────────────────────────────────────────────────────
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const f = $derived(form as any);
	const result = $derived<ChallengeResult | null>(
		f?.submitted ? (f.result as ChallengeResult) : (data.priorResult ?? null)
	);

	// ── Powerup reveal modal ──────────────────────────────────────────────────
	type EarnedPowerup = {
		teamPowerupId: string;
		type: {
			id: string;
			name: string;
			icon: string | null;
			description: string | null;
			holdable: boolean;
			immediate_use: boolean;
			// De server stuurt de hele powerup_types-rij mee (select('*') in
			// awardPowerups), dus deze staat er al in. Hij wordt hier pas
			// gedeclareerd omdat de resultaatflow hem nodig heeft: 'punishment' is
			// wat een strafshot onderscheidt van een prijs.
			category?: string | null;
		};
		activation?: {
			success: boolean;
			payload?: Record<string, unknown>;
			// power_spin only: the powerup the wheel landed on, already awarded
			// server-side through the same path an earned powerup takes.
			spun?: EarnedPowerup;
		};
		// Client-side annotation set by withSpun(), never sent by the server: this
		// entry is a Power Spin PRIZE, so its card skips the slot machine. The wheel
		// on the spin card already rolled and stopped on it; rolling again for a
		// result the player just watched land is the second animation this flow used
		// to have. Absent on a powerup earned the normal way, whose reveal is
		// therefore untouched.
		fromSpin?: boolean;
	};
	// A submission can now earn MULTIPLE powerups (x crossed ladder bands + inverse),
	// so reveals are queued and shown one at a time — the head renders, onclose
	// shifts, the next opens automatically until drained. Deduped by array identity
	// (each form result carries a fresh earnedPowerups array) so the $effect doesn't
	// re-enqueue on unrelated re-runs.
	let earnedQueue = $state<EarnedPowerup[]>([]);
	/**
	 * Strafshots hebben hun eigen wachtrij, want ze horen in de flow op een andere
	 * plek: helemaal vooraan, vóór het puntenscherm. De scheidslijn (`isPunishment`)
	 * en alle andere fasebeslissingen staan in $lib/result-flow, zodat ze zonder
	 * database te controleren zijn — zie tests/bots/verify-result-flow.ts.
	 */
	let penaltyQueue = $state<EarnedPowerup[]>([]);
	let handledEarnRef: unknown = null;

	// Power Spin awards a SECOND powerup at activation time, so one earned entry can
	// carry another behind it. Flattening it into the same queue — spin first, prize
	// straight after — is what makes the outcome behave like any other award: the
	// player pulls the wheel, watches it stop on Free Tab, closes it, and gets Free
	// Tab's own store/lose card. The server already materialized the prize, so it
	// renders through the same component as everything else.
	//
	// The prize is tagged `fromSpin` on the way in. That flag is the ONLY thing that
	// tells its card apart from the same powerup earned by scoring, and it exists
	// because this is the one place where the two entries are known to belong
	// together. Without it the prize card runs its own slot machine — the second
	// animation, for a result the wheel just landed on in front of the player.
	//
	// Recursion is bounded server-side (the roll pool excludes every award-generating
	// type), so this is one level deep by construction, not by a depth check here.
	function withSpun(list: EarnedPowerup[]): EarnedPowerup[] {
		return list.flatMap((e) =>
			e.activation?.spun ? [e, { ...e.activation.spun, fromSpin: true }] : [e]
		);
	}

	/**
	 * Wachtkamer tussen "de server heeft iets toegekend" en "de kaart gaat open".
	 *
	 * Bij het inleveren komen `result` en `earnedPowerups` in dezelfde flush
	 * binnen. Zonder wachtkamer opent de kaart in de frame waarin ook het
	 * resultaat verschijnt, en die kaart dekt het scherm volledig af: de speler
	 * kreeg zijn powerup vóór hij wist hoeveel hij goed had.
	 *
	 * WAT HIER VERANDERDE: de kamer werd geleegd zodra de count-up op TOTAAL
	 * stilstond, met een timer van 2,5 s als vangnet omdat rAF stilligt als de
	 * speler wegschakelt. Dat was een gok naar "heeft hij het gezien?". De fasen
	 * hieronder maken er een antwoord van: de kamer gaat open als de speler zélf
	 * op "PAK JE POWERUPS" drukt. De count-up hoeft niets meer te bewaken en het
	 * vangnet is niet langer nodig.
	 */
	let pendingEarned = $state<EarnedPowerup[]>([]);

	$effect(() => {
		const earned = f?.earnedPowerups;
		if (earned && earned.length && earned !== handledEarnRef) {
			handledEarnRef = earned;
			pendingEarned = [...pendingEarned, ...withSpun(earned as EarnedPowerup[])];
		}
	});

	/**
	 * ONAFGEMAAKTE ONTHULLINGEN VAN EEN VORIGE SESSIE.
	 *
	 * De server geeft elke team_powerups-rij van deze challenge mee die nog op
	 * 'pending' staat — zie de load. Dat is de speler die halverwege wegging.
	 * Ze gaan door dezelfde wachtkamer als een verse toekenning, dus de rest van
	 * de flow hoeft geen onderscheid te maken.
	 *
	 * `withSpun` hoeft er NIET overheen: een Power Spin die al gedraaid heeft,
	 * heeft zijn prijs als eigen team_powerups-rij gekregen, en die staat dan
	 * gewoon zelf in deze lijst.
	 */
	let seededPending = false;
	$effect(() => {
		if (seededPending) return;
		seededPending = true;
		const seed = (data.pendingEarnedPowerups ?? []) as EarnedPowerup[];
		if (seed.length) pendingEarned = [...untrack(() => pendingEarned), ...seed];
	});

	/**
	 * NOOIT WEGGETIKTE STRAFFEN — de tweede resume-bron.
	 *
	 * Deze gaan NIET door de wachtkamer hierboven, maar rechtstreeks in de
	 * strafwachtrij. De wachtkamer bestaat om een verse toekenning niet over het
	 * puntenscherm heen te laten vallen; een straf die hier binnenkomt is per
	 * definitie niet vers — hij is bij een eerdere inzending toegekend en toen niet
	 * in beeld geweest. `resultPhase` hieronder start dan al op 'penalty'.
	 *
	 * Dit is het pad dat de straf na een AUTO-SUBMIT alsnog laat verschijnen: daar
	 * bestaat geen submit-response om hem uit te halen, alleen de rij in de
	 * database met acknowledged_at IS NULL.
	 */
	/**
	 * Elke straf die deze pagina al in de wachtrij heeft gezet, op id.
	 *
	 * BEWUST EEN SET EN GEEN EENMALIGE VLAG. Hier stond `if (seededPenalties)
	 * return;`, en dat maakte van de bron een MOMENTOPNAME bij het mounten: een
	 * straf die later in `data` verschijnt — en dat is precies wat er gebeurt,
	 * want de load draait bij elke `invalidateAll()` opnieuw — werd nooit meer
	 * opgepakt. Daarmee was het vangnet uit migratie 0082 alleen bruikbaar op een
	 * VERSE paginalading, terwijl het juist bedoeld is als de duurzame bron: de
	 * database weet welke straf nog niet gezien is, het scherm niet.
	 *
	 * Met een id-set is de bron gewoon herhaalbaar te lezen en zorgt de set voor
	 * de enige eigenschap die de vlag echt leverde: geen dubbele kaart. Dat is
	 * ook nodig, want dezelfde straf komt langs twee wegen binnen — via deze
	 * bron én via de terugkeerwaarde van de submit-action.
	 *
	 * Een weggetikte straf blijft in de set staan, ook als de POST van
	 * acknowledged_at nog onderweg is: binnen deze paginalading mag hij niet
	 * terugkomen. Bij een echte herlading is de set leeg en beslist de database
	 * opnieuw — en die kant is de goede kant om op te falen.
	 */
	// Bewust een KALE Set en geen SvelteSet: deze mag niet reactief zijn. Het
	// effect hieronder leest `.has()` en schrijft `.add()` in dezelfde doorloop —
	// met een reactieve set zou het zichzelf ongeldig maken en opnieuw draaien.
	// Wat hij bijhoudt is boekhouding over wat er al getoond is, geen toestand
	// waar iets op hoort te hertekenen.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const straffenInBeeldGeweest = new Set<string>();

	/** Nieuwe straffen in de wachtrij zetten, dubbelen eruit. */
	function zetStraffenInDeRij(straffen: EarnedPowerup[]) {
		const nieuw = straffen.filter((s) => !straffenInBeeldGeweest.has(s.teamPowerupId));
		if (!nieuw.length) return;
		for (const s of nieuw) straffenInBeeldGeweest.add(s.teamPowerupId);
		penaltyQueue = [...untrack(() => penaltyQueue), ...nieuw];
	}

	$effect(() => {
		zetStraffenInDeRij((data.unseenPenalties ?? []) as EarnedPowerup[]);
	});

	/**
	 * De kaart is weggetikt: leg dat vast, zodat hij niet nog een keer opkomt.
	 *
	 * Best-effort en zonder te wachten — de kaart is al van het scherm en de speler
	 * hoeft niet op het netwerk te wachten om verder te kunnen. Mislukt de POST,
	 * dan blijft acknowledged_at leeg en verschijnt de straf bij de volgende load
	 * opnieuw. Dat is de goede kant om op te falen: liever een keer te veel getoond
	 * dan een straf die stilletjes verdwijnt.
	 */
	function tikStrafAf(teamPowerupId: string) {
		// Binnen deze paginalading is hij hoe dan ook klaar, ook als de POST
		// hieronder faalt: de speler heeft de kaart gezien, en de bron uit de load
		// mag hem niet nog eens aandragen zolang dit scherm openstaat.
		straffenInBeeldGeweest.add(teamPowerupId);
		const body = new FormData();
		body.set('team_powerup_id', teamPowerupId);
		fetch('?/acknowledgePowerup', { method: 'POST', body }).catch(() => {});
	}

	$effect(() => {
		if (!pendingEarned.length) return;
		const binnen = pendingEarned;
		pendingEarned = [];
		// Geen resultatenscherm in beeld — Power Spin activeert ook vanaf het
		// antwoordformulier — dan is er geen fase om op te wachten en is er ook
		// niets om een straf vóór te laten gaan.
		if (!result) {
			// Een gedraaide penalty_shot gaat hier langs de gewone onthullingskaart
			// (die tikt hem in zijn onclose af). Hem meteen als "in beeld" boeken
			// voorkomt dat de bron uit de load hem er straks nóg eens bij zet.
			for (const e of binnen) if (isPunishment(e)) straffenInBeeldGeweest.add(e.teamPowerupId);
			earnedQueue = [...untrack(() => earnedQueue), ...binnen];
			return;
		}
		const { penalties, prizes } = splitEarned(binnen);
		// Langs dezelfde poort als de bron uit de load: dezelfde straf kan via
		// allebei binnenkomen, en de speler hoort hem één keer te zien.
		zetStraffenInDeRij(penalties);
		earnedQueue = [...untrack(() => earnedQueue), ...prizes];
	});

	/* ══ RESULTAATFLOW · FASEN ══════════════════════════════════════════════════
	   Vier fasen op ÉÉN scherm, niet vier routes. De afweging:

	   · `earnedPowerups` bestaat alleen in de terugkeerwaarde van de
	     submit-action. Voor een immediate_use-type draagt die een `activation`
	     mee (onthulde waarde, geblokkeerd ja/nee, de prijs van een Power Spin) en
	     dat is niet uit de database terug te halen — status is dan al 'consumed'.
	     Een routewissel zou die gegevens weggooien.
	   · De count-up, de realtime-subscription op `submissions` die `liveScore` en
	     `liveStatus` bijwerkt, het review-formulier en de onthullingswachtrij
	     hangen allemaal aan `result` op DEZE pagina. Over routes verdeeld zou elk
	     van die vier opnieuw opgetuigd of gedupliceerd moeten worden.
	   · Eis 4 is "zodra de laatste bewaard of gebruikt is, direct door" — als
	     fase is dat één toestandsovergang; als route een navigatie met
	     staatoverdracht.
	   · De terugknop van de browser zou over routes de speler terugzetten in een
	     onthulling die hij al afgehandeld heeft. Die powerup is dan al bewaard of
	     weg; de kaart nog een keer tonen zou liegen. Tussen fasen valt er niets
	     terug te lopen.

	   Wat het kost: geen eigen URL per fase. Geen van deze standen is er een om
	   te delen of te bookmarken, dus dat is geen verlies.

	   De volgorde: straf · punten · powerups · resultaten.
	   ────────────────────────────────────────────────────────────────────────── */
	/**
	 * DE TERUGKEREND SPELER, synchroon bepaald.
	 *
	 * Wie de app halverwege wegdrukt en terugkomt, laadt de pagina opnieuw met
	 * `priorResult` gevuld. Waar hij dan landt, hangt af van wat er nog
	 * openstaat — en dat weet de server al vóór de eerste frame:
	 *
	 *   nog een straf onaangetikt ->  'penalty', vóór alles
	 *   nog openstaande powerups  ->  'points', met de belofte er weer bij
	 *   niets meer open           ->  'details', het resultatenscherm zelf
	 *
	 * Dit staat expres NIET in een $effect. Een effect draait na de eerste
	 * render, en dan zou de terugkeerder die op 'details' hoort te landen eerst
	 * een frame puntenscherm zien. Bij een verse inlevering kan die flits niet
	 * bestaan — daar stond het antwoordformulier nog in beeld — dus daar mag de
	 * overgang wél uit een effect komen.
	 *
	 * De strafshot komt hier WEL terug, en dat is nieuw. Hij is immediate_use en
	 * staat na het toekennen op 'consumed', dus `pendingEarnedPowerups` telt hem
	 * niet — daarom leest de derde bron (`unseenPenalties`) niet de status maar
	 * acknowledged_at (migratie 0082): is de kaart in beeld geweest, ja of nee.
	 * Dat is wat de straf na een auto-submit alsnog laat verschijnen, en wat een
	 * gewone inlevering waarbij de kaart niet weggetikt is een tweede kans geeft.
	 */
	let resultPhase = $state<ResultPhase | null>(
		// `untrack` omdat deze lezing bewust EENMALIG is: dit is de instapfase, geen
		// waarde die met `data` mee hoort te bewegen. Zonder untrack leest Svelte dit
		// als een reactieve verwijzing die per ongeluk buiten een $derived is blijven
		// staan en waarschuwt hij erover — terecht, want dat is meestal een fout.
		untrack(() =>
			resumePhase(
				!!data.priorResult,
				(data.pendingEarnedPowerups ?? []).length,
				(data.unseenPenalties ?? []).length
			)
		)
	);

	/**
	 * De instapfase na een VERSE inlevering.
	 *
	 * De voorwaarden staan in `freshEntry` ($lib/result-flow), inclusief de
	 * meting waarom `submitting` erbij hoort: `use:enhance` draait eerst
	 * `invalidateAll()` en pas daarna `applyAction()`, dus tussen die twee is
	 * `result` al waar terwijl `earnedPowerups` nog niet bestaat. Wie daar de
	 * fase vastlegt, legt hem vast op een lege strafwachtrij — en komt er nooit
	 * meer op terug, want `nextPhase` loopt alleen vooruit. Dat is de strafkaart
	 * die verdween.
	 *
	 * Hier staat alleen nog de afscherming die over de fase zelf gaat: is er al
	 * een fase, dan is dit een terugkeerder en heeft `resumePhase` het al gedaan.
	 */
	$effect(() => {
		if (resultPhase !== null) return;
		const instap = freshEntry(!!result, !submitting, pendingEarned.length, penaltyQueue.length);
		if (instap) resultPhase = instap;
	});

	/**
	 * De automatische overgangen: straf afgetikt -> punten, laatste powerup
	 * afgehandeld -> DIRECT de resultaten. Geen tussenklik; het legen van de
	 * wachtrij ís de overgang.
	 */
	$effect(() => {
		if (!resultPhase) return;
		resultPhase = nextPhase(resultPhase, {
			penalties: penaltyQueue.length,
			prizes: earnedQueue.length
		});
	});

	/**
	 * Het aantal dat het puntenscherm belooft.
	 *
	 * De prijs van een Power Spin telt NIET mee. Hij bestaat pas doordat de speler
	 * aan het wiel trekt, en meetellen zou vooraf verklappen dat er een spin in
	 * zit én dat die iets opgeleverd heeft. De spin zelf telt als één; zijn prijs
	 * komt er tijdens de onthullingen als verrassing achteraan.
	 *
	 * Strafshots tellen ook niet mee: die zijn op dit punt al afgetikt, en ze zijn
	 * geen powerup om te halen.
	 */
	const powerupsTeHalen = $derived(promisedCount(earnedQueue));
	const puntenKnop = $derived(pointsButton(powerupsTeHalen));

	/**
	 * Het puntenscherm: hoeveel velden helemaal goed, van hoeveel.
	 *
	 * Dezelfde telling als de per-tab-badges op het resultatenscherm (tabMarks),
	 * over alle tabs opgeteld, zodat de twee schermen elkaar niet kunnen
	 * tegenspreken. Bonusvelden tellen niet mee — die zitten niet in het
	 * "hoeveel moest ik weten"-totaal.
	 *
	 * Het PERCENTAGE hoort bij deze twee getallen en is dus goed/totaal. Dat is
	 * bewust NIET het scorepercentage waar de powerup-ladder op werkt: dat rekent
	 * met deelpunten (een antwoord van 80% gelijkenis levert punten maar geldt
	 * hier niet als goed). Eén scherm, één rekensom — de punten zelf staan een
	 * fase verderop volledig uitgesplitst.
	 */
	const antwoordScore = $derived.by(() => {
		let ok = 0;
		let total = 0;
		for (const t of result?.tabs ?? []) {
			const m = tabMarks(t);
			ok += m.ok;
			total += m.total;
		}
		// Oudere resultaten zonder tabs dragen hun velden plat in `tracks`.
		if (total === 0) {
			for (const tr of result?.tracks ?? []) {
				for (const fr of tr.fields ?? []) {
					if (fr.isBonus) continue;
					total++;
					if (baseScoreOf(fr) === fr.maxScore) ok++;
				}
			}
		}
		return { ok, total, pct: total > 0 ? Math.round((ok / total) * 100) : 0 };
	});

	// ── Validation ────────────────────────────────────────────────────────────
	const canSubmit = $derived(!submitting && !result);
	const formError = $derived<string | null>(f?.formError ?? null);
	const reviewError = $derived<string | null>(f?.reviewError ?? null);

	// ── Resultaten-accordeon (scherm 8) ───────────────────────────────────────
	// De designbron toont elke track als een uitklapkaart in plaats van de oude
	// tabstrip; de eerste staat open. Puur weergave — de scores zelf komen
	// onveranderd uit `result` / de realtime-subscription.
	//
	// De oude `resultTabIndex` (en de `resultTab`/`resultTrack` die eruit
	// werden afgeleid) is daarmee vervallen: elke tab rendert nu, in plaats van
	// alleen de geselecteerde. De legacy platte weergave (`result.tracks`, voor
	// resultaten van vóór de tab-architectuur) loopt om dezelfde reden over de
	// volledige lijst.
	let openResultTab = $state(0);
	function toggleResultTab(i: number) {
		openResultTab = openResultTab === i ? -1 : i;
	}

	/**
	 * BASIS-score van een veld: `score` is de teambijdrage inclusief bonusartiesten,
	 * `maxScore` is de basis-max. Rechtstreeks vergelijken zou een perfect antwoord
	 * mét bonusartiest als "deels goed" markeren — dezelfde splitsing die de
	 * bestaande veldrijen al maken.
	 */
	const baseScoreOf = (fr: FieldResult) => fr.score - (fr.bonusScore ?? 0);

	/** "x/y GOED" per resultaat-tab, over alle slots heen. */
	function tabMarks(t: TabFieldResult): { ok: number; total: number } {
		let ok = 0;
		let total = 0;
		for (const slot of t.slots) {
			for (const fr of slot.fields) {
				if (fr.isBonus) continue;
				total++;
				if (baseScoreOf(fr) === fr.maxScore) ok++;
			}
		}
		return { ok, total };
	}

	// ── Totals block: base | bonus+extras | total ─────────────────────────────
	// BASE is the scorer's own bonus-excluded sum (thresholdTotal) — the exact
	// quantity the per-field badges above display, and the one powerup earning
	// uses, so the block can never disagree with the rows it summarises. Both
	// result paths supply it (scoreSubmission on submit; the loader rebuilds it
	// for priorResult), and the fallback sums the rendered FieldResults via the
	// shared thresholdOfFields ($lib/threshold) — the same rule the scorer uses —
	// for any older result that predates the field.
	//
	// TOTAL is breakdown.final — post multipliers/streak/speed, i.e. the team's
	// actual challenge score, and what animatedScore counts to.
	//
	// EXTRAS is TOTAL − BASE rather than a hand-assembled sum, so the three cells
	// add up by construction. It deliberately sweeps in every non-base quantity
	// that already exists — bonus-artist points, whole-field bonus fields, the
	// difficulty/round/comeback multiplier uplift, streak, speed and powerup
	// bonuses — instead of inventing a category the breakdown doesn't have.
	const baseTotal = $derived(
		result?.thresholdTotal ??
			(result?.tabs ?? []).reduce(
				(s, t) => s + t.slots.reduce((ss, sl) => ss + thresholdOfFields(sl.fields).total, 0),
				0
			)
	);
	const totalScore = $derived(result?.breakdown?.final ?? result?.total ?? 0);
	const extrasTotal = $derived(totalScore - baseTotal);

	let reviewedKeys = $state<Set<string>>(new Set());
	$effect(() => {
		if (f?.reviewRequested && f.reviewedField) reviewedKeys.add(f.reviewedField);
	});

	// ── Hint modal ────────────────────────────────────────────────────────────
	let showHintModal = $state(data.showHint && !!data.challenge.hint_text);

	// ── All Seeing Eye ────────────────────────────────────────────────────────
	// The finished teams' answers, ALREADY STRIPPED server-side (stripAnswersForEye
	// ran once at activation). This page never derives anything from them — it has
	// no correct answer to compare against, which is what makes "no right/wrong
	// marking" a property of the data rather than a rendering choice that could be
	// undone later.
	//
	// Seeded from the load (the stored snapshot, so it survives a refresh) and
	// replaced when an activation returns a fresh one. Same two-source pattern the
	// reveals use.
	// Derived rather than seeded state: the load's stored snapshot is the baseline,
	// and a fresh activation overrides it. That way a re-run load stays authoritative
	// without an effect having to copy it across.
	let eyeFromActivation = $state<EyeTeam[] | null>(null);
	const eyeTeams = $derived(eyeFromActivation ?? data.allSeeingEye ?? []);
	let showEyeModal = $state(false);

	$effect(() => {
		const eye = f?.allSeeingEye;
		if (eye && eye.challengeId === data.challenge.id) {
			eyeFromActivation = eye.teams;
			showEyeModal = true;
		}
	});

	/* ── Slot op de paginascroll ──────────────────────────────────────────────
	   Zolang het antwoordformulier in beeld staat mag het DOCUMENT niet kunnen
	   scrollen: dit scherm regelt zijn eigen scrollen in .scroll-zone, en een
	   restje scrollbereik op het document is genoeg voor een rubber-band die de
	   bovenzone meetrekt. De klasse hangt aan <html> (zie de :global-regel in de
	   stijlen onderaan) en gaat er bij het verlaten van dit scherm weer af, dus
	   geen enkele andere pagina merkt er iets van.

	   Alleen op het formulier zelf, niet op de poort of het resultaatscherm:
	   die twee zijn gewone, meegroeiende pagina's. */
	$effect(() => {
		if (!data.attempt || result) return;
		document.documentElement.classList.add('mixup-geen-paginascroll');
		return () => document.documentElement.classList.remove('mixup-geen-paginascroll');
	});

	/** Staat het iOS-toetsenbord open? Zet de verbergstand van .pu-bar aan. */
	let toetsenbordOpen = $state(false);

	/* ── Toetsenbord-inzet voor de sticky powerup-balk ────────────────────────
	   De balk moet zichtbaar en klikbaar zijn zolang er GESPEELD wordt. Zodra er
	   getypt wordt, moet hij juist weg: met het toetsenbord open stond hij
	   midden over het antwoordveld heen.

	   Op iOS krimpt het layout-viewport niet als het toetsenbord opengaat, dus
	   de onderrand waar een sticky element vanaf rekent blijft staan.
	   visualViewport weet wél hoeveel er bedekt is. Diezelfde meting doet twee
	   dingen: ze zet `--kb-inset` (de verbergstand van .pu-bar gebruikt hem als
	   schuifafstand) en ze zet `toetsenbordOpen`, de vlag die die stand aanzet.

	   DE SOM ZELF staat in $lib/keyboard-inset, met de meting erbij waarom
	   `visualViewport.offsetTop` er NIET in hoort: die verschuiving loopt op met
	   hoe laag het gefocuste veld staat, trok de uitkomst onder de drempel, en
	   liet de balk daardoor terugkomen — bovenop het toetsenbord. Dat is de
	   terugkeer die hier onderzocht is; de CSS-verbergstand was al die tijd
	   ongewijzigd aanwezig.

	   Browsers zonder visualViewport houden 0 en false, en gedragen zich als
	   voorheen. */
	onMount(() => {
		const vv = window.visualViewport;
		if (!vv) return;
		const root = document.documentElement;
		const update = () => {
			const covered = toetsenbordBedekking({
				innerHeight: window.innerHeight,
				viewportHeight: vv.height
			});
			const open = toetsenbordOpenBij(covered);
			toetsenbordOpen = open;
			root.style.setProperty('--kb-inset', open ? `${Math.round(covered)}px` : '0px');
		};
		update();
		vv.addEventListener('resize', update);
		vv.addEventListener('scroll', update);
		return () => {
			vv.removeEventListener('resize', update);
			vv.removeEventListener('scroll', update);
			root.style.removeProperty('--kb-inset');
			toetsenbordOpen = false;
		};
	});

	/* ── Uitleg-sheet ─────────────────────────────────────────────────────────
	   ALLEEN NOG OP AANVRAAG, via de ⓘ-knop in de bovenzone.

	   De sheet ging vroeger vanzelf open zodra de challenge startte. Dat was een
	   herhaling geworden: de pre-game-poort (scherm 6) toont dezelfde
	   `tutorialText` al onder de kop HOE WERKT HET, met daaronder het overzicht
	   van wat er te raden valt. De speler las de tekst, drukte op "Start de
	   challenge", en kreeg hem meteen daarna nog een keer — nu als bottom-sheet
	   met een tweede startknop.

	   Er stond wel een onderdrukking, maar die werkte niet meer: het effect dat op
	   de poort "gezien" wegschreef gebruikte de VARIANT als sleutel, terwijl het
	   openen op de challenge-id keek. Sinds migratie 0080 (uitleg per challenge)
	   zijn dat twee verschillende sleutels, dus de sheet zag nooit dat de poort de
	   tekst al getoond had. Beide localStorage-sleutels zijn met deze wijziging
	   overbodig en weg — de poort is de plek waar de uitleg staat, en de ⓘ-knop is
	   hoe je hem tijdens het spelen terughaalt. */
	let showTutorial = $state(false);
	const tutorialEntry = $derived(
		data.tutorialText ? [{ variant: data.challenge.variant, tutorial_text: data.tutorialText }] : []
	);

	// ── Field labels ──────────────────────────────────────────────────────────
	// Speler-facing labels zijn Nederlands, net als de rest van de speler-flow
	// (fase 2) en de designbron ("ARTIEST", "TITEL", "UIT WELK JAAR?").
	const FIELD_LABELS: Record<string, string> = {
		artist: 'Artiest',
		title: 'Titel',
		year: 'Uit welk jaar?',
		label: 'Platenlabel',
		festival: 'Festival',
		vocal_source: 'Vocal',
		grouping: 'Welke fragmenten?'
	};
	function fieldLabel(field: AnswerField) {
		return FIELD_LABELS[field as string] ?? field;
	}

	// Korte variant voor de resultaatrijen (scherm 8): daar staat het label in een
	// smalle kolom naast het gegeven antwoord, dus "Uit welk jaar?" past niet.
	const RESULT_FIELD_LABELS: Record<string, string> = {
		artist: 'Artiest',
		title: 'Titel',
		year: 'Jaar',
		label: 'Label',
		festival: 'Festival',
		vocal_source: 'Vocal',
		grouping: 'Groep'
	};
	function resultFieldLabel(field: AnswerField) {
		return RESULT_FIELD_LABELS[field as string] ?? fieldLabel(field);
	}

	const bonusFieldSet = $derived(new Set(data.bonusFields));
	function isBonusField(field: AnswerField) {
		return bonusFieldSet.has(String(field));
	}

	let reviewingKey = $state<string | null>(null);

	// ── Live result (realtime submissions subscription) ───────────────────────
	let liveScore = $state<number | null>(null);
	let animatedScore = $state(0);
	let liveStatus = $state<string | null>(null);
	let reviewJustResolved = $state(false);
	let pointsAwarded = $state(0);

	$effect(() => {
		const submissionId = result?.submissionId;
		if (!submissionId) return;

		liveScore = result!.breakdown?.final ?? result!.total;
		liveStatus = result!.status;
		reviewJustResolved = false;
		pointsAwarded = 0;

		const channel = supabaseBrowser
			.channel(`submission-${submissionId}`)
			.on(
				'postgres_changes',
				{
					event: 'UPDATE',
					schema: 'public',
					table: 'submissions',
					filter: `id=eq.${submissionId}`
				},
				async () => {
					const { data: sub } = await supabaseBrowser
						.from('submissions')
						.select('score, status')
						.eq('id', submissionId)
						.single();
					if (sub) {
						const oldScore = liveScore ?? 0;
						liveScore = sub.score ?? liveScore;
						liveStatus = sub.status;
						if (sub.status === 'review_approved' || sub.status === 'review_rejected') {
							reviewJustResolved = true;
							pointsAwarded = (sub.score ?? 0) - oldScore;
						}
					}
				}
			)
			.subscribe();

		return () => supabaseBrowser.removeChannel(channel);
	});

	/**
	 * Count-up naar de eindscore (scherm 8).
	 *
	 * Twee eisen uit de designspec, allebei expliciet afgedwongen:
	 *
	 *  1. STOPT EXACT OP DE EINDWAARDE. De laatste frame zet `target` letterlijk,
	 *     zonder afronding van een interpolatie — een frame die net na `dur`
	 *     valt kan anders op target±1 blijven staan.
	 *  2. TIMER OPGERUIMD BIJ UNMOUNT. De teardown van dit effect cancelt de
	 *     lopende rAF, dus er loopt nooit een teller door op een verdwenen
	 *     scherm (en een nieuwe score herstart hem netjes vanaf de huidige stand).
	 *
	 * `from` wordt met `untrack` gelezen: `animatedScore` is ook wat dit effect
	 * schrijft, dus zonder untrack zou elke frame het effect opnieuw laten
	 * starten en de easing per frame resetten.
	 */
	$effect(() => {
		// De count-up is de laatste beweging van het resultatenscherm. Vroeger begon
		// hij zodra `result` er was; met de fasen kan dat scherm pas later in beeld
		// komen, en dan zou de teller al uitgeteld zijn voordat iemand hem ziet.
		// Hij start nu mét de fase waar hij bij hoort. Zolang `result` er niet is
		// (Power Spin vanaf het antwoordformulier) is er ook geen scherm om op te
		// wachten.
		if (result && resultPhase !== 'details') return;
		const target = liveScore ?? 0;
		const from = untrack(() => animatedScore);
		if (target === from) return;
		if (target === 0) {
			animatedScore = 0;
			return;
		}
		const dur = Math.min(1400, 400 + Math.abs(target - from) * 8);
		const startTime = performance.now();
		let rafId = 0;
		const tick = (now: number) => {
			const p = Math.min((now - startTime) / dur, 1);
			if (p >= 1) {
				animatedScore = target;
				return;
			}
			const eased = 1 - Math.pow(1 - p, 3);
			animatedScore = Math.round(from + (target - from) * eased);
			rafId = requestAnimationFrame(tick);
		};
		rafId = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(rafId);
	});
</script>

<!--
	De uitleg-sheet, alleen nog via de ⓘ-knop. Geen `primaryLabel="Start"` meer:
	die knop hoorde bij het automatisch openen vlak na de poort, en de challenge
	is op dat moment allang begonnen. De standaardtekst ("Begrepen") is wat een
	sheet die je zelf opent hoort te zeggen.
-->
{#if showTutorial && tutorialEntry.length > 0}
	<TutorialOverlay tutorials={tutorialEntry} onclose={() => (showTutorial = false)} />
{/if}

<!--
	STAP 1 — de strafshot, apart en vóór alles. Hij verschijnt boven het
	puntenscherm, dus de speler ziet zijn cijfers al staan terwijl hij de straf
	wegtikt, maar hij komt er niet omheen: de kaart dekt het scherm af en de
	knoppenrij eronder bestaat in deze fase nog niet.
-->
{#if resultPhase === 'penalty' && penaltyQueue.length > 0}
	{#key penaltyQueue[0].teamPowerupId}
		<PowerupRevealModal
			teamPowerupId={penaltyQueue[0].teamPowerupId}
			type={penaltyQueue[0].type}
			activation={penaltyQueue[0].activation}
			teamId={data.team.id}
			setTeams={data.setTeams}
			onclose={() => {
				// Eerst vastleggen dát hij gezien is, dan pas uit de rij halen: na de
				// slice is teamPowerupId van deze kaart niet meer te lezen.
				tikStrafAf(penaltyQueue[0].teamPowerupId);
				penaltyQueue = penaltyQueue.slice(1);
			}}
		/>
	{/key}
{/if}

<!--
	STAP 4 — de powerups, één voor één, precies zoals ze al gingen. De wachtrij
	loopt leeg en dat legen ís de overgang naar de resultaten; er zit geen
	tussenklik meer tussen de laatste kaart en het resultatenscherm.

	`!result` houdt het pad open dat geen fasen kent: een Power Spin die vanaf
	het antwoordformulier geactiveerd wordt, heeft geen resultaatflow om in te
	passen en toont zijn kaart meteen.
-->
{#if (resultPhase === 'powerups' || !result) && earnedQueue.length > 0}
	{#key earnedQueue[0].teamPowerupId}
		<PowerupRevealModal
			teamPowerupId={earnedQueue[0].teamPowerupId}
			type={earnedQueue[0].type}
			activation={earnedQueue[0].activation}
			teamId={data.team.id}
			setTeams={data.setTeams}
			skipRollAnimation={earnedQueue[0].fromSpin === true}
			onclose={() => {
				// Ook hier "gezien" vastleggen als het toevallig een straf was. Dat kan:
				// de Power Spin sluit alleen zichzelf uit van zijn eigen rolpot, dus een
				// gedraaide penalty_shot komt langs deze kaart. Zonder deze regel zou hij
				// bij de volgende load nog een keer opkomen als onaangetikte straf.
				if (isPunishment(earnedQueue[0])) tikStrafAf(earnedQueue[0].teamPowerupId);
				earnedQueue = earnedQueue.slice(1);
			}}
		/>
	{/key}
{/if}

{#if showEyeModal && eyeTeams.length}
	<AllSeeingEyeModal
		teams={eyeTeams}
		fields={data.variantFields}
		onclose={() => (showEyeModal = false)}
	/>
{/if}

{#if showHintModal && data.challenge.hint_text}
	<div
		class="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm"
		role="dialog"
		aria-modal="true"
		onclick={() => (showHintModal = false)}
	>
		<div
			class="w-full max-w-lg rounded-t-3xl border-t border-zinc-700 bg-zinc-900 px-6 py-8 pb-10"
			onclick={(e) => e.stopPropagation()}
		>
			<div class="mb-4 flex items-center gap-3">
				<span class="text-2xl">💡</span>
				<h2 class="text-lg font-black text-white">Hint</h2>
				<span class="ml-auto text-xs text-zinc-500">{data.challenge.title}</span>
			</div>
			<p class="text-base leading-relaxed text-zinc-200">{data.challenge.hint_text}</p>
			<button
				onclick={() => (showHintModal = false)}
				class="mt-6 w-full rounded-xl py-3 text-sm font-bold transition-colors"
				style="background-color: {teamHex}22; color: {teamHex}; border: 1px solid {teamHex}44;"
				>Got it</button
			>
		</div>
	</div>
{/if}

{#if data.challengeNotReady}
	<!-- ── Not-ready / unconfigured challenge ─────────────────────────────────── -->
	<div class="mx-auto min-h-screen max-w-lg p-4">
		<div class="pt-4 pb-6">
			<span
				class="rounded-full px-3 py-1 text-xs font-bold tracking-widest text-white uppercase"
				style="background-color: {teamHex};">{data.team.display_name}</span
			>
		</div>
		<h1 class="mb-6 text-2xl font-black">{data.challenge.title}</h1>
		<div class="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center">
			<p class="text-lg font-semibold text-zinc-200">This challenge isn't set up yet</p>
			<p class="text-sm text-zinc-500">
				The host hasn't added any tracks to this challenge yet. Check back in a bit, or head back to
				your team page.
			</p>
			<a
				href="/team"
				class="mt-2 inline-block text-sm underline underline-offset-2"
				style="color: {teamHex};">Back to team</a
			>
		</div>
	</div>
{:else if result && resultPhase !== 'details'}
	<!--
		── Scherm 8A · PUNTENSCHERM ─────────────────────────────────────────────
		STAP 2 en 3 van de resultaatflow. Wat hier staat is de UITSLAG in één
		oogopslag — hoeveel goed van hoeveel, het percentage — plus de belofte:
		HOEVEEL powerups er te halen zijn. Nog niet WELKE; dat is precies wat de
		onthullingskaarten erna doen, en het vooraf verklappen zou die kaarten
		leeghalen.

		Onder de fasen 'penalty' en 'powerups' staat dit scherm óók: het is de
		achtergrond waar de kaart overheen valt. De knoppenrij hangt daarom aan
		fase 'points' — tijdens een kaart is er niets te kiezen.

		Dezelfde vormtaal als het resultatenscherm erna: teampil + challengetitel
		boven, display-kop, glaskaarten, en de knop in het geel-oranje verloop dat
		elders in deze flow "ga verder" betekent.
	-->
	<PlayerScreen class="px-5">
		<!-- Alleen de teampil. De challengetitel stond hier rechts, maar op dit
		     scherm is die dubbelop: de host noemt een challenge "<Setnaam>
		     <Challenge>", dus er stond in de praktijk de setnaam plus het type —
		     "Vrienden Weekend 2026 Hitster" — terwijl de speler net zelf op die
		     challenge heeft ingeleverd en de uitslag eronder al toont waarover het
		     gaat. De teampil links blijft: dat is wél informatie die je nergens
		     anders op dit scherm ziet.

		     Het resultatenscherm hierna heeft dezelfde kop en dezelfde behandeling,
		     zodat de titel niet tussen twee opeenvolgende schermen opduikt. -->
		<div class="flex items-center justify-between">
			<span class="flex items-center gap-[7px] rounded-full px-3 py-1.5 mixup-glass squircle">
				<span
					class="h-2.5 w-2.5 rounded-full"
					style="background: {teamHex}; box-shadow: 0 0 10px {teamHex};"
				></span>
				<span class="text-[11px] font-extrabold tracking-[0.1em] text-mixup-paper uppercase"
					>{data.team.display_name}</span
				>
			</span>
		</div>

		<div class="flex min-h-0 flex-1 flex-col justify-center gap-4 py-4">
			<h1
				class="font-display text-[34px] leading-[0.95] font-black text-mixup-paper uppercase"
				style="text-shadow: 0 0 26px rgba(124,77,255,0.85);"
			>
				Ingeleverd
			</h1>

			<!-- Goed van totaal, en het percentage dat daarbij hoort. -->
			<div class="rounded-mixup-lg p-5 text-center mixup-glass-strong squircle">
				<div class="font-display text-[64px] leading-none font-black tabular-nums">
					<span class="text-mixup-yellow">{antwoordScore.ok}</span><span class="text-mixup-dim"
						>/{antwoordScore.total}</span
					>
				</div>
				<div class="mt-1.5 text-[10px] font-extrabold tracking-[0.18em] text-mixup-muted uppercase">
					Goed beantwoord
				</div>
				<div
					class="mt-3 inline-flex items-center rounded-full px-3.5 py-1.5"
					style="background: rgba(0,229,255,0.10); border: 1px solid rgba(0,229,255,0.45);"
				>
					<span class="font-display text-lg font-black text-mixup-cyan tabular-nums"
						>{antwoordScore.pct}%</span
					>
				</div>
			</div>

			<!--
				De belofte. Bij nul powerups blijft de kaart staan met de nulstand: dat
				is óók een uitslag, en hem weglaten zou het scherm laten springen
				tussen de twee gevallen.
			-->
			<div
				class="flex items-center gap-3 rounded-mixup-lg p-4 mixup-glass squircle"
				class:powerup-belofte--geen={powerupsTeHalen === 0}
			>
				<span
					class="powerup-belofte__getal font-display text-[34px] leading-none font-black tabular-nums"
				>
					{powerupsTeHalen}
				</span>
				<!-- Ook bij nul dezelfde zin, alleen enkelvoud/meervoud. "0 powerups te
				     halen" leest als één mededeling; een aparte nulzin naast een
				     gedempte 0 leest als een tikfout. -->
				<span class="min-w-0 flex-1 text-[13px] font-semibold text-mixup-paper">
					{powerupsTeHalen === 1 ? 'powerup' : 'powerups'} te halen
				</span>
			</div>
		</div>

		<!--
			STAP 3 — één knop. Zijn er powerups, dan brengt hij je naar de kaarten;
			zijn ze er niet, dan rechtstreeks naar de resultaten. Twee bestemmingen,
			nooit twee knoppen.
		-->
		{#if resultPhase === 'points'}
			<div class="pb-2">
				<button
					type="button"
					onclick={() => (resultPhase = puntenKnop.next)}
					class="flex h-[54px] w-full items-center justify-center rounded-mixup-modal text-base font-extrabold tracking-[0.06em] uppercase squircle"
					style="background: linear-gradient(90deg,#FFE600,#FF7F11); color: #1A1400; box-shadow: 0 10px 30px rgba(255,127,17,0.35);"
				>
					{puntenKnop.label}
				</button>
			</div>
		{/if}
	</PlayerScreen>
{:else if result}
	<!--
		── Scherm 8 · RESULTATEN ────────────────────────────────────────────────
		Bron: design/"M!XUP Player Flow v2.dc.html", artboard "8 Resultaten".
		Kop + teampil boven, uitklapkaart per track in het midden, en onderaan
		de drie cellen BASIS · BONUS · TOTAAL met de count-up op TOTAAL.

		Alles hieronder is presentatie. De review-aanvraag draait nog steeds via
		dezelfde `?/requestReview` action met exact dezelfde velden, en de score
		komt onveranderd uit `result` / de realtime-subscription.
	-->
	<PlayerScreen class="px-5">
		<!-- Alleen de teampil, net als op het INGELEVERD-scherm hiervoor. De
		     challengetitel stond hier rechts, maar dit scherm komt direct ná dat
		     scherm in dezelfde flow: hem daar weghalen en hier laten staan zou
		     betekenen dat hij tussen twee opeenvolgende schermen verschijnt. -->
		<div class="flex items-center justify-between">
			<span class="flex items-center gap-[7px] rounded-full px-3 py-1.5 mixup-glass squircle">
				<span
					class="h-2.5 w-2.5 rounded-full"
					style="background: {teamHex}; box-shadow: 0 0 10px {teamHex};"
				></span>
				<span class="text-[11px] font-extrabold tracking-[0.1em] text-mixup-paper uppercase"
					>{data.team.display_name}</span
				>
			</span>
		</div>

		<h1
			class="mt-2.5 font-display text-[34px] leading-[0.95] font-black text-mixup-paper uppercase"
			style="text-shadow: 0 0 26px rgba(124,77,255,0.85);"
		>
			Resultaten
		</h1>

		<div class="mt-2.5 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto">
			{#if reviewError}
				<div
					class="rounded-mixup-sm border border-mixup-magenta/50 bg-mixup-magenta/10 p-3 text-sm text-mixup-magenta squircle"
				>
					{reviewError}
				</div>
			{/if}
			{#if reviewJustResolved && liveStatus === 'review_approved'}
				<div
					class="rounded-mixup-sm border border-mixup-green/50 bg-mixup-green/10 p-3 text-sm text-mixup-green squircle"
				>
					✓ Review goedgekeurd{pointsAwarded > 0 ? ` — +${pointsAwarded} punten erbij!` : ''}
				</div>
			{:else if reviewJustResolved && liveStatus === 'review_rejected'}
				<div class="rounded-mixup-sm p-3 text-sm text-mixup-muted mixup-glass squircle">
					Review afgewezen — je oorspronkelijke score blijft staan.
				</div>
			{/if}

			{#if (result.tabs?.length ?? 0) > 0}
				{#each result.tabs ?? [] as tr, ti (tr.tabPosition)}
					{@const marks = tabMarks(tr)}
					{@const isOpen = openResultTab === ti}
					<div class="overflow-hidden rounded-mixup-lg mixup-glass-strong squircle">
						<button
							type="button"
							onclick={() => toggleResultTab(ti)}
							aria-expanded={isOpen}
							class="flex w-full cursor-pointer items-center justify-between gap-2.5 border-none bg-transparent px-4 py-[13px]"
						>
							<span class="text-xs font-extrabold tracking-[0.12em] text-mixup-paper uppercase"
								>Track {tr.tabIndex}</span
							>
							<span class="flex items-center gap-2.5">
								<span
									class="text-[11px] font-bold tracking-[0.08em]"
									style="color: {marks.ok === marks.total ? '#2BD97A' : '#FF6FC4'};"
									>{marks.ok}/{marks.total} goed</span
								>
								<span class="font-display text-xl font-black text-mixup-yellow">+{tr.total}</span>
								<span class="text-xs font-bold text-mixup-muted">{isOpen ? '▴' : '▾'}</span>
							</span>
						</button>

						{#if isOpen}
							<div class="flex flex-col gap-2 px-4 pb-3.5">
								{#each tr.slots as slot, slotIdx (slotIdx)}
									{#if slotIdx > 0}
										<div
											class="flex items-center gap-2 pt-1 text-[10px] tracking-[0.14em] text-mixup-dim uppercase"
										>
											<span class="h-px flex-1 bg-mixup-paper/10"></span>
											<span>Slot {slotIdx + 1}</span>
											<span class="h-px flex-1 bg-mixup-paper/10"></span>
										</div>
									{/if}
									{#each slot.fields as fr (fr.field)}
										{@const baseScore = baseScoreOf(fr)}
										{@const isPartial = baseScore > 0 && baseScore < fr.maxScore}
										{@const isCorrect = baseScore === fr.maxScore}
										{@const reviewKey = `tab_${tr.tabPosition}_slot_${slot.slotIndex}_${fr.field}`}
										<div class="border-t border-mixup-paper/10 pt-2">
											<div class="flex items-baseline gap-2.5">
												<span
													class="w-3.5 shrink-0 text-sm font-extrabold"
													style="color: {isCorrect
														? '#2BD97A'
														: isPartial
															? '#FFC24B'
															: '#FF2DAA'};">{isCorrect ? '✓' : isPartial ? '~' : '✗'}</span
												>
												<span
													class="w-[62px] shrink-0 text-[10px] font-bold tracking-[0.12em] text-mixup-muted uppercase"
												>
													{resultFieldLabel(fr.field)}
												</span>
												<span class="min-w-0 flex-1 text-sm font-medium text-mixup-paper"
													>{fr.submitted || '—'}</span
												>
												<span class="shrink-0 text-right">
													{#if fr.isBonus}
														<span class="text-[11px] font-medium text-mixup-amber"
															>+{fr.score} bonus</span
														>
													{:else}
														<span class="text-[11px] font-medium text-mixup-muted"
															>+{baseScore}/{fr.maxScore}</span
														>
													{/if}
												</span>
											</div>
											{#if !isCorrect}
												<div class="mt-1 pl-6 text-[11px] font-medium" style="color: #FF6FC4;">
													Goede antwoord: {fr.correct}
													{#if fr.fuzzyScore !== undefined}
														<span class="text-mixup-dim"
															>· {Math.round(fr.fuzzyScore * 100)}% match</span
														>
													{/if}
												</div>
											{/if}
											{#each fr.bonusArtists ?? [] as ba (ba.name)}
												<div
													class="mt-1 flex items-center gap-1.5 pl-6 text-[11px] font-semibold text-mixup-amber"
												>
													<span>⭐</span>
													<span>{ba.name}</span>
													<span class="text-mixup-amber/70">+{ba.points} bonus</span>
												</div>
											{/each}

											{#if (baseScore === 0 || isPartial) && data.fieldModes[fr.field] === 'open_text'}
												{@const effectiveStatus = liveStatus ?? result.status}
												{@const alreadyRequested =
													reviewedKeys.has(reviewKey) ||
													effectiveStatus === 'review_requested' ||
													effectiveStatus === 'review_approved' ||
													effectiveStatus === 'review_rejected'}
												{#if alreadyRequested}
													<p class="mt-1.5 pl-6 text-[11px] text-mixup-amber">
														Review aangevraagd ✓
													</p>
												{:else if reviewingKey === reviewKey}
													<form
														method="POST"
														action="?/requestReview"
														class="mt-2 pl-6"
														use:enhance={() =>
															async ({ update }) => {
																reviewingKey = null;
																await update();
															}}
													>
														<input type="hidden" name="submission_id" value={result.submissionId} />
														<input type="hidden" name="team_id" value={data.team.id} />
														<input type="hidden" name="field_name" value={reviewKey} />
														<input
															type="hidden"
															name="track_id"
															value={slot.matchedTrackId ?? ''}
														/>
														<textarea
															name="player_message"
															placeholder="Optioneel: waarom denk je dat dit goed is?"
															rows="2"
															class="mb-2 w-full rounded-mixup-sm px-3 py-2 text-sm text-mixup-paper mixup-glass squircle focus:outline-none"
														></textarea>
														<div class="flex gap-2">
															<button
																type="submit"
																class="rounded-full px-3 py-1.5 text-[11px] font-bold squircle"
																style="background: {teamHex}; color: {teamOn};">Versturen</button
															>
															<button
																type="button"
																onclick={() => (reviewingKey = null)}
																class="rounded-full border border-mixup-paper/20 px-3 py-1.5 text-[11px] text-mixup-muted squircle"
																>Annuleren</button
															>
														</div>
													</form>
												{:else}
													<button
														type="button"
														onclick={() => (reviewingKey = reviewKey)}
														class="mt-1.5 ml-6 text-[11px] font-medium underline underline-offset-2"
														style="color: {teamHex};">Handmatige review aanvragen</button
													>
												{/if}
											{/if}
										</div>
									{/each}
								{/each}
							</div>
						{/if}
					</div>
				{/each}
			{:else}
				<!-- Terugval: oud plat resultaat zonder tabs (van vóór de tab-architectuur). -->
				{#each result.tracks ?? [] as track (track.trackId)}
					<div class="flex flex-col gap-2 rounded-mixup-lg p-4 mixup-glass-strong squircle">
						<div class="text-[11px] font-extrabold tracking-[0.12em] text-mixup-yellow uppercase">
							Track {track.trackIndex} · +{track.total}
						</div>
						{#each track.fields as fr (fr.field)}
							{@const isCorrect = fr.score === fr.maxScore}
							{@const isPartial = fr.score > 0 && fr.score < fr.maxScore}
							<div class="flex items-baseline gap-2.5 border-t border-mixup-paper/10 pt-2">
								<span
									class="w-3.5 shrink-0 text-sm font-extrabold"
									style="color: {isCorrect ? '#2BD97A' : isPartial ? '#FFC24B' : '#FF2DAA'};"
									>{isCorrect ? '✓' : isPartial ? '~' : '✗'}</span
								>
								<span
									class="w-[62px] shrink-0 text-[10px] font-bold tracking-[0.12em] text-mixup-muted uppercase"
									>{resultFieldLabel(fr.field)}</span
								>
								<span class="min-w-0 flex-1 text-sm font-medium text-mixup-paper"
									>{fr.submitted || '—'}</span
								>
								<span class="shrink-0 text-[11px] font-medium text-mixup-muted"
									>+{fr.score}/{fr.maxScore}</span
								>
							</div>
						{/each}
					</div>
				{/each}
			{/if}

			{#if result.breakdown}
				<BonusTracker breakdown={result.breakdown} teamColor={teamHex} />
			{/if}
		</div>

		<!--
			Drie cellen naast elkaar: basis | bonus + extra's | totaal. Totaal is de
			held (dat is het getal dat op het leaderboard landt) en draagt de
			count-up; base + bonus === totaal, per constructie.
		-->
		<div class="mt-3 flex gap-2.5">
			<div class="flex-1 rounded-mixup-card p-2.5 text-center mixup-glass squircle">
				<div class="font-display text-2xl font-black text-mixup-paper tabular-nums">
					{baseTotal}
				</div>
				<div class="text-[9px] font-bold tracking-[0.1em] text-mixup-muted uppercase">
					Basis{#if result.thresholdMax}<span class="text-mixup-dim">
							/{result.thresholdMax}</span
						>{/if}
				</div>
			</div>
			<div class="flex-1 rounded-mixup-card p-2.5 text-center mixup-glass squircle">
				<div
					class="font-display text-2xl font-black tabular-nums {extrasTotal > 0
						? 'text-mixup-cyan'
						: 'text-mixup-dim'}"
				>
					{extrasTotal > 0 ? `+${extrasTotal}` : '0'}
				</div>
				<div class="text-[9px] font-bold tracking-[0.1em] text-mixup-muted uppercase">Bonus</div>
			</div>
			<div
				class="rounded-mixup-card p-2.5 text-center squircle"
				style="flex: 1.2; background: rgba(255,230,0,0.08); border: 1px solid rgba(255,230,0,0.5); box-shadow: 0 0 20px rgba(255,230,0,0.15);"
			>
				<div
					class="font-display text-2xl font-black tabular-nums"
					style="background: linear-gradient(90deg,#FFE600,#FF7F11); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent;"
				>
					+{animatedScore}
				</div>
				<div class="text-[9px] font-bold tracking-[0.1em] text-mixup-yellow uppercase">Totaal</div>
			</div>
		</div>

		<div class="mt-3 flex flex-col items-center gap-2.5">
			<a
				href="/team"
				class="flex h-[54px] w-full items-center justify-center rounded-mixup-modal text-base font-extrabold tracking-[0.06em] uppercase squircle"
				style="background: linear-gradient(90deg,#FFE600,#FF7F11); color: #1A1400; box-shadow: 0 10px 30px rgba(255,127,17,0.35);"
			>
				Terug naar je team
			</a>
			<a
				href="/leaderboard"
				class="text-xs font-semibold tracking-[0.08em] uppercase underline underline-offset-4"
				style="color: {teamHex};">Bekijk de stand →</a
			>
		</div>
	</PlayerScreen>
{:else if !data.attempt && data.challenge.status !== 'active'}
	<!-- ── Challenge ended ────────────────────────────────────────────────────── -->
	<div class="mx-auto min-h-screen max-w-lg p-4">
		<div class="pt-4 pb-6">
			<span
				class="rounded-full px-3 py-1 text-xs font-bold tracking-widest text-white uppercase"
				style="background-color: {teamHex};">{data.team.display_name}</span
			>
		</div>
		<h1 class="mb-6 text-2xl font-black">{data.challenge.title}</h1>
		<div class="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center">
			<p class="text-lg font-semibold text-zinc-200">This challenge has ended</p>
			<p class="text-sm text-zinc-500">
				The host has closed this challenge. Head back to your team page.
			</p>
			<a
				href="/team"
				class="mt-2 inline-block text-sm underline underline-offset-2"
				style="color: {teamHex};">Back to team</a
			>
		</div>
	</div>
{:else if !data.attempt}
	<!--
		── Scherm 6 · PRE-GAME-POORT ────────────────────────────────────────────
		Bron: design/"M!XUP Player Flow v2.dc.html", artboard
		"6 Pre-game poort" ("TIMER START PAS BIJ TAP").

		Dit is de wachtstate vóór de start: er is nog geen challenge_attempts-rij,
		dus de timer loopt nog niet. Eén gecentreerde glaskaart met de titel, de
		uitleg en het overzicht van wat deze challenge vraagt, daaronder de
		startknop en de timer-noot.

		Code-regen staat hier WEL aan (het enige scherm in deze fase dat hem heeft;
		7B en 8 hebben in de bron alleen de kristal-hoeken). CodeRain schildert zelf
		zijn ondergrond via --cr-backdrop, en de default daarvan is exact de
		radiale paginagradient die dit scherm ook heeft — dus geen override nodig.

		De start-conditie en de startknop zijn NIET aangeraakt: hetzelfde
		?/startChallenge met dezelfde use:enhance en dezelfde window.location.reload()
		bij succes, die de volle mount forceert waar onMount de countdown uit
		timerEndsAt opzet.
	-->
	<PlayerScreen rain>
		<!--
			Geen teampil en geen banner op dit scherm: het artboard laat de poort
			bewust leeg op één gecentreerde kaart na. De speler heeft zijn team al
			gezien in de lobby en op de team-console, vóór hij de challenge aantikte.
			De pil komt terug op het antwoordformulier (7B).
		-->
		<div class="flex min-h-0 flex-1 flex-col justify-center gap-4 px-5">
			<div
				class="flex flex-col gap-3.5 rounded-mixup-hero px-5 py-6 mixup-glass-strong squircle"
				style="background: linear-gradient(135deg, rgba(229,242,255,0.10), rgba(229,242,255,0.03));"
			>
				<!--
					De variant-pil ("STANDARD · 8 TRACKS") is weg. Hij zei het type hardop
					in hostjargon en herhaalde daarna een getal dat nu in het overzicht
					hieronder staat, met meer context erbij.

					De titel is `challengeTitle`, niet `data.challenge.title`: de setnaam
					staat in de opgeslagen titel ("Vrienden Weekend 2026 Hitster") en
					hoort niet op het scherm van een speler die al in die set zit. Dezelfde
					afkorting die het antwoordscherm gebruikte.
				-->
				<h1
					class="font-display text-[44px] leading-[0.95] font-black text-mixup-paper uppercase"
					style="text-shadow: 0 0 26px rgba(124,77,255,0.85);"
				>
					{challengeTitle}
				</h1>

				{#if data.tutorialText || gateFieldNames.length > 0}
					<div
						class="flex flex-col gap-2.5 border-t pt-3"
						style="border-color: rgba(229,242,255,0.12);"
					>
						<span class="text-[11px] font-extrabold tracking-[0.14em] text-mixup-yellow uppercase"
							>Hoe werkt het</span
						>
						{#if data.tutorialText}
							<p class="text-sm leading-[1.5] font-medium text-mixup-muted">{data.tutorialText}</p>
						{/if}

						<!--
							Het overzicht: wat er te raden valt, wat je invult, en wat daarvan
							bonus is. Drie regels van label + waarde, alles uit de geladen data
							— `gateTrackCount` telt de bron-tracks over alle tabs (bij fragments
							dus 3 beurten × 3 tracks = 9), `gateFieldNames` de unie van de
							velden per tab in de volgorde die de host-console vastlegt.
						-->
						{#if gateFieldNames.length > 0}
							<dl class="flex flex-col gap-1.5 text-[13px] leading-tight">
								<div class="flex gap-2.5">
									<dt
										class="w-[74px] shrink-0 pt-[1px] text-[10px] font-extrabold tracking-[0.12em] text-mixup-dim uppercase"
									>
										Te raden
									</dt>
									<dd class="font-semibold text-mixup-paper">
										{gateTrackCount}
										{gateTrackCount === 1
											? 'track'
											: 'tracks'}{#if data.tabs.length > 1 && data.tabs.length !== gateTrackCount}<span
												class="font-medium text-mixup-muted"
											>
												— {data.tabs.length}
												{tabUnitPlural} van {Math.round(gateTrackCount / data.tabs.length)}</span
											>{/if}
									</dd>
								</div>
								<div class="flex gap-2.5">
									<dt
										class="w-[74px] shrink-0 pt-[1px] text-[10px] font-extrabold tracking-[0.12em] text-mixup-dim uppercase"
									>
										Invullen
									</dt>
									<dd class="font-semibold text-mixup-paper">
										{gateFieldNames.map((f) => resultFieldLabel(f as AnswerField)).join(' · ')}
									</dd>
								</div>
								{#if gateBonusFields.length > 0}
									<div class="flex gap-2.5">
										<dt
											class="w-[74px] shrink-0 pt-[1px] text-[10px] font-extrabold tracking-[0.12em] text-mixup-dim uppercase"
										>
											Bonus
										</dt>
										<dd class="font-semibold text-mixup-amber">
											{gateBonusFields.map((f) => resultFieldLabel(f as AnswerField)).join(' · ')}
										</dd>
									</div>
								{/if}
							</dl>
						{/if}
					</div>
				{/if}
			</div>

			<form
				method="POST"
				action="?/startChallenge"
				use:enhance={() => {
					startingChallenge = true;
					return async ({ result: res }) => {
						if (res.type === 'success') {
							window.location.reload();
						} else {
							startingChallenge = false;
						}
					};
				}}
			>
				<button
					type="submit"
					disabled={startingChallenge}
					class="h-[54px] w-full rounded-mixup-modal text-base font-extrabold tracking-[0.06em] uppercase squircle disabled:cursor-not-allowed disabled:opacity-50"
					style="background: linear-gradient(90deg,#FFE600,#FF7F11); color: #1A1400; box-shadow: 0 10px 30px rgba(255,127,17,0.35);"
				>
					{startingChallenge ? 'Starten…' : 'Start de challenge'}
				</button>
			</form>

			<p class="text-center text-xs font-medium text-mixup-dim">⏱ De timer begint zodra je tapt</p>
		</div>
	</PlayerScreen>
{:else}
	<!--
		── Scherm 7B · ANTWOORDFORMULIER ────────────────────────────────────────
		Bron: design/"M!XUP Player Flow v2.dc.html", artboard
		"7B Antwoordformulier var B" (de definitieve variant).

		Volgorde uit de designbron: teampil + klok · titel · segmentbalk ·
		audiokaart · antwoordkaart (scrollt) · powerup-rij · navigatie.

		PUUR PRESENTATIE. De submit-weg is onveranderd: hetzelfde <form
		method="POST" action="?/submit">, dezelfde `use:enhance` die
		`answers_json` uit `buildAnswersForSubmit()` zet, dezelfde
		`formEl.requestSubmit()` bij een verlopen timer, en dezelfde
		bind:value-velden per tab/slot.

		Eén structurele noot: de powerup-rij staat in het design TUSSEN de
		antwoordkaart en de knoppenrij, maar HeldPowerups rendert een modal die
		zélf een <form> bevat — genest in het antwoordformulier zou de browser
		die binnenste form weggooien en powerup-activatie breken. De
		antwoord-<form> sluit daarom vóór de powerup-rij, en de knoppen erna
		horen er via het standaard `form="challenge-answer-form"`-attribuut nog
		steeds bij. Voor de browser is dat exact dezelfde submit.
	-->
	<!--
		fitViewport: het scherm is exact zo hoog als het venster en de PAGINA scrolt
		niet. Binnenin staan twee dozen onder elkaar — een vaste bovenzone en één
		scrollgebied — en dat is de hele oplossing voor de bovenzone die op iOS naar
		beneden geschoven kon worden. Zie de CSS onderaan voor de meting en het
		waarom van elk alternatief dat het niet werd.

		Wat NIET verandert is de reden waarom dit scherm ooit op paginascroll
		overging: de knoppenrij staat nog steeds ONDERAAN DE FLOW, nu onderin het
		scrollgebied. "De knop bereiken" blijft dus hetzelfde als "alle velden
		gezien hebben" — een jaarslider onder de vouw wordt niet gemist. De
		antwoordkaart heeft nog altijd geen eigen scrollbalk.
	-->
	<!--
		`flushTop`: de teampil en de klok beginnen direct onder de dynamic island in
		plaats van 14px eronder. De meting staat bij .player-screen--flush-top in
		PlayerScreen.svelte. Alleen dit scherm zet hem aan — hier is de bovenzone een
		instrumentenbalk die tegen de schermrand hoort te zitten, niet een pagina met
		een designmarge erboven.
	-->
	<PlayerScreen fitViewport flushTop class="answer-screen">
		<!-- Freeze overlay (stuk 2): blocking frost layer, clears itself after 30s
		     client-side — no server round-trip, it's a marker row only. De
		     vormgeving zit sinds fase 4 in FreezeOverlay; `freezeUntil` en
		     `freezeRemainingMs` worden nog steeds hier bijgehouden. -->
		{#if isFrozen}
			<FreezeOverlay
				sourceName={freezeSourceName}
				secondsLeft={Math.ceil(freezeRemainingMs / 1000)}
			/>
		{/if}

		<!-- Tap-to-break lock (stuk 3 FINAL): blocking overlay, persists across a
		     reload via data.activeEffects (the row stays non-consumed until broken).
		     The overlay itself owns tap counting + the break POST. -->
		{#if tapLock}
			<TapToBreakOverlay
				effectId={tapLock.effectId}
				sourceName={tapLock.sourceName}
				tapsRequired={tapLock.tapsRequired}
				onbreak={() => (tapLock = null)}
			/>
		{/if}

		<!-- Time-drain toast (stuk 2) -->
		{#if drainToast}
			<div class="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
				<div
					class="flex items-center gap-2.5 rounded-mixup-sm border border-mixup-magenta/45 bg-mixup-magenta/10 px-4 py-2.5 text-[13px] font-bold text-mixup-paper shadow-2xl backdrop-blur-[14px] squircle"
				>
					<img
						src={powerupIcon('time_drain')}
						alt=""
						class="h-[26px] w-[26px] shrink-0 object-contain"
					/>
					<span>−15s — {drainToast.sourceName} pakte je tijd af!</span>
				</div>
			</div>
		{/if}

		<!-- Extra tijd van de host. Zelfde vorm als de time-drain-toast hierboven,
		     andere kleur: die twee mogen op een halve seconde kijken niet op elkaar
		     lijken, want ze betekenen het tegenovergestelde. -->
		{#if boostToast}
			<div class="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
				<div
					class="flex items-center gap-2.5 rounded-mixup-sm border border-mixup-cyan/45 bg-mixup-cyan/10 px-4 py-2.5 text-[13px] font-bold text-mixup-paper shadow-2xl backdrop-blur-[14px] squircle"
				>
					<span class="text-base">⏱</span>
					<span>+{boostToast.seconds}s van de host erbij!</span>
				</div>
			</div>
		{/if}

		<!--
			STICKY BOVENZONE — kop (teampil + klok) · segmentbalk · audiokaart.

			Waarom deze drie: het zijn de instrumenten van het scherm. De klok mag
			nooit wegscrollen (een team dat de tijd niet ziet verliest punten door
			layout — precies het probleem dat we oplossen), de segmentbalk wisselt
			van track, en de audiokaart moet bereikbaar blijven om opnieuw te
			luisteren zonder eerst terug te scrollen.

			De TITEL zit er niet in en staat er ook niet meer onder: die is identiteit,
			geen instrument, en is als kop van dit scherm vervallen.

			Deze doos is GEEN sticky element meer. Hij is een gewoon eerste kind van
			een kolom die niet scrolt, met het scrollgebied als tweede kind ernaast.
			Er is dus geen scrollpositie meer die hem kan verplaatsen.
		-->
		<div class="top-zone">
			<!-- Teampil + klok -->
			<div class="flex items-center justify-between px-5">
				<span class="flex items-center gap-[7px] rounded-full px-3 py-1.5 mixup-glass squircle">
					<span
						class="h-2.5 w-2.5 rounded-full"
						style="background: {teamHex}; box-shadow: 0 0 10px {teamHex};"
					></span>
					<span class="text-[11px] font-extrabold tracking-[0.1em] text-mixup-paper uppercase"
						>{data.team.display_name}</span
					>
				</span>
				<div class="flex items-center gap-2">
					{#if tutorialEntry.length > 0}
						<button
							type="button"
							onclick={() => (showTutorial = true)}
							aria-label="Uitleg"
							class="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold squircle"
							style="background: {teamHex}22; color: {teamHex}; border: 1px solid {teamHex}44;"
							>ⓘ</button
						>
					{/if}
					{#if data.challenge.hint_text && data.hintUsed}
						<button
							type="button"
							onclick={() => (showHintModal = true)}
							aria-label="Hint"
							class="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold squircle"
							style="background: {teamHex}22; color: {teamHex}; border: 1px solid {teamHex}44;"
							>💡</button
						>
					{/if}
					<!-- Persistent re-open, the same shape the Hint button uses: once the Eye
				     has been opened on this challenge the snapshot stays available for the
				     rest of it, rather than being a one-shot the player can lose. -->
					{#if eyeTeams.length}
						<button
							type="button"
							onclick={() => (showEyeModal = true)}
							aria-label="All-seeing eye"
							class="flex h-8 w-8 items-center justify-center rounded-full border border-mixup-violet/50 bg-mixup-violet/15 text-xs font-bold text-mixup-violet squircle"
							>👁️</button
						>
					{/if}
					{#if timerMs !== null}
						<span
							class="text-[28px] leading-none font-bold tabular-nums"
							style="color: {timerColor}; text-shadow: 0 0 16px {timerGlow};">{fmtMs(timerMs)}</span
						>
					{/if}
				</div>
			</div>

			<!-- Segmentbalk: horizontaal scrollend, min-width 96px per tab, werkt bij
		     élk aantal tracks. Voedt exact dezelfde goToTab()/toggleDoubt() als
		     de oude tabstrip. -->
			{#if isMultiTab}
				<div class="px-5 pt-3 pb-2.5">
					<TrackSegmentBar
						count={data.tabs.length}
						activeIndex={activeTabIndex}
						fillStatus={tabFillStatus}
						doubt={doubtTabs}
						hex={teamHex}
						onColor={teamOn}
						unit={tabUnit}
						onselect={goToTab}
						ontoggledoubt={toggleDoubt}
					/>
				</div>
			{/if}

			<!-- Audiokaart -->
			<div
				class="mx-5 mb-2.5 rounded-mixup-lg px-3.5 py-3 mixup-glass-strong squircle"
				style="background: linear-gradient(135deg, rgba(229,242,255,0.10), rgba(229,242,255,0.03));"
			>
				{#if activeTab && activeTab.clips.length > 1}
					<!--
					Numbered clip strip at top. Was fragments-only; C2 un-gates it for any
					tab with >1 clip (standard/anthem/label tabs can now hold 2-3 ordered
					clips — a break/mid/climax — via StandardEditor). The `.length > 1`
					guard already makes this byte-identical to before for every
					single-clip tab (normal, mashup, effects), so no separate variant
					check is needed to protect that regression.
				-->
					<div class="mb-3 flex flex-wrap gap-1.5">
						{#each activeTab.clips as clipItem, ci}
							<button
								type="button"
								onclick={() => {
									activeClipIndex = ci;
									isPlaying = false;
								}}
								class="rounded-mixup-chip px-3 py-1.5 text-xs font-bold transition-colors squircle"
								style={activeClipIndex === ci
									? `background: ${teamHex}; color: ${teamOn}; border: 1px solid ${teamHex};`
									: 'background: rgba(229,242,255,0.05); color: #9FB1D9; border: 1px solid rgba(229,242,255,0.16);'}
							>
								{isFragments ? `Fragment ${clipItem.fragmentNumber ?? ci + 1}` : `Deel ${ci + 1}`}
							</button>
						{/each}
					</div>
				{/if}

				<div class="flex items-center gap-3">
					<!-- Play-knop in de teamkleur — 56px, witte ring, gloed in dezelfde kleur. -->
					<button
						type="button"
						onclick={togglePlay}
						class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95"
						style="background: {teamHex}; border: 2px solid rgba(229,242,255,0.5); box-shadow: 0 0 22px {teamHex}88; color: {teamOn};"
						aria-label={isPlaying ? 'Pauze' : 'Afspelen'}
					>
						{#if isPlaying}
							<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 20 20"
								><rect x="5" y="4" width="3" height="12" rx="1" /><rect
									x="12"
									y="4"
									width="3"
									height="12"
									rx="1"
								/></svg
							>
						{:else}
							<svg class="ml-0.5 h-5 w-5" fill="currentColor" viewBox="0 0 20 20"
								><path
									d="M6.3 2.841A1.5 1.5 0 004 4.11v11.78a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z"
								/></svg
							>
						{/if}
					</button>
					<div class="min-w-0 flex-1 space-y-1">
						{#key `${activeTabIndex}-${activeClipIndex}`}
							<Waveform
								bind:this={waveformRef}
								src={activeTab?.clips[activeClipIndex]?.clipUrl ?? activeTab?.primaryClipUrl ?? ''}
								height={34}
								progressColor={teamHex}
								effects={activeTab?.clips[activeClipIndex]?.effects ??
									activeTab?.primaryClipEffects ??
									undefined}
								onPlayStateChange={(p) => (isPlaying = p)}
								onTimeUpdate={(t, d) => {
									currentTime = t;
									duration = d;
								}}
							/>
						{/key}
					</div>
					<span class="shrink-0 font-data text-[11px] font-medium text-mixup-muted"
						>{timeLabel}</span
					>
				</div>
			</div>
			<!-- /top-zone -->
		</div>

		<!--
			HET SCROLLGEBIED. Alles wat wél mag wegschuiven: de banners, de
			antwoordkaart, de powerup-balk en de knoppenrij. Dit is het ENIGE
			scrollende element van het scherm; de bovenzone hierboven staat erbuiten
			en kan er per constructie niet door verplaatst worden.
		-->
		<div class="scroll-zone">
			<!-- GEEN titel op dit scherm. Hij stond hier als 34px-kop en herhaalde wat
		     de speler net op de pre-game poort las en zelf aantikte; op een scherm
		     waar de klok, de tabbalk, de audiokaart en elk antwoordveld om ruimte
		     vechten is dat de eerste regel die mag vallen. De naam blijft staan op
		     de poort (scherm 6) en op het resultaatscherm. -->

			{#if data.activeSetId}
				<IncomingEffectsListener
					teamId={data.team.id}
					setId={data.activeSetId}
					effects={data.activeEffects}
					teams={data.setTeams}
				/>
			{/if}

			{#if data.activeSetId && data.activeEffects?.length > 0}
				<div class="mb-2 px-5">
					<ActiveEffectsBanner
						teamId={data.team.id}
						setId={data.activeSetId}
						effects={data.activeEffects}
					/>
				</div>
			{/if}

			{#if formError}
				<div
					class="mx-5 mb-2.5 rounded-mixup-sm border border-mixup-magenta/50 bg-mixup-magenta/10 p-3 text-sm text-mixup-magenta squircle"
				>
					{formError}
				</div>
			{/if}
			{#if timerMs === 0}
				<div
					class="mx-5 mb-2.5 rounded-mixup-sm border border-mixup-amber/50 bg-mixup-amber/10 p-3 text-sm text-mixup-amber squircle"
				>
					Tijd is om — je antwoorden worden ingeleverd…
				</div>
			{/if}

			<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
			<form
				id="challenge-answer-form"
				bind:this={formEl}
				onkeydown={onFormKeydown}
				method="POST"
				action="?/submit"
				use:enhance={({ formData }) => {
					submitting = true;
					formData.set('answers_json', JSON.stringify(buildAnswersForSubmit()));
					return async ({ update }) => {
						// `finally`, want `submitting` is sinds de fix niet alleen de tekst op
						// de knop maar ook de poort van de instapfase (zie freshEntry). Blijft
						// hij op true hangen doordat `update()` gooit, dan komt de speler nooit
						// op zijn puntenscherm.
						try {
							await update();
						} finally {
							submitting = false;
						}
						// Geweigerd, bijvoorbeeld omdat de host net heeft teruggezet: haal
						// meteen de echte stand op in plaats van te blijven staan.
						if (!result) void vraagBeurtNa();
					};
				}}
				class="mx-4 flex flex-col gap-3 rounded-mixup-hero p-4 mixup-glass-strong squircle {isFrozen
					? 'pointer-events-none opacity-40'
					: ''}"
				style="background: linear-gradient(135deg, rgba(229,242,255,0.10), rgba(229,242,255,0.03));"
			>
				<input type="hidden" name="team_id" value={data.team.id} />
				<input type="hidden" name="attempt_id" value={data.attempt?.id ?? ''} />

				<!-- Eyebrow: welke TAB je nu invult (bij mashup/fragments een beurt, zie
			     tabUnit), plus de variant-uitleg eronder. Welke TRACK je invult staat
			     op de rij eronder — dat zijn twee verschillende dingen zodra een tab
			     meer dan één bron-track heeft. -->
				<div class="text-[11px] font-bold tracking-[0.14em] text-mixup-yellow uppercase">
					{tabUnit}
					{activeTabIndex + 1}{#if isMultiTab}<span class="text-mixup-yellow/60">
							/ {data.tabs.length}</span
						>{/if}
					{#if isMashup && activeTab}
						· {activeTab.sourceTracks.length} nummers in deze mashup
					{:else if isFragments && activeTab}
						· {activeTab.sourceTracks.length} tracks + groepering
					{:else if isEffects}
						· bewerkt met effecten
					{/if}
				</div>

				{#key activeTabIndex}
					{#if isMultiSource && activeTab}
						<!-- DE TRACKKIEZER. Eén knop per bron-track van deze tab (mashup +
					     fragments). Hij schakelde altijd al correct — gemeten: de
					     veldnamen lopen mee van title_0 naar title_1 naar title_2 en de
					     ingevulde waardes blijven per track bewaard — maar hij stond er
					     zonder één woord uitleg boven, terwijl de balk bovenaan wél
					     "Track" zei. Vandaar het opschrift: dit is de rij die de track
					     kiest. -->
						{#if activeTab.sourceTracks.length > 1}
							<div
								class="text-[11px] font-extrabold tracking-[0.14em] text-mixup-paper/70 uppercase"
							>
								Track <span class="text-mixup-paper">{activeSlotEffective + 1}</span><span
									class="text-mixup-paper/45">/{activeTab.sourceTracks.length}</span
								>
							</div>
							<div
								class="flex gap-1.5 overflow-x-auto pb-1"
								role="tablist"
								aria-label="Track binnen deze {tabUnit.toLowerCase()}"
							>
								{#each Array.from({ length: activeTab.sourceTracks.length }, (_, i) => i) as si}
									<button
										type="button"
										role="tab"
										aria-selected={activeSlotEffective === si}
										onclick={() => (activeSlotIndex = si)}
										class="shrink-0 rounded-mixup-chip px-3.5 py-1.5 text-sm font-bold transition-colors squircle"
										style={activeSlotIndex === si
											? `background: ${teamHex}; color: ${teamOn}; border: 1px solid ${teamHex};`
											: 'background: rgba(229,242,255,0.05); color: #9FB1D9; border: 1px solid rgba(229,242,255,0.16);'}
									>
										{si + 1}
										<span class="sr-only">Track {si + 1} beantwoorden</span>
									</button>
								{/each}
							</div>
						{/if}
						<!-- Same clamped slot the free_answer reveal is addressed to. -->
						{@const slotIdx = activeSlotEffective}
						{#each variantFields as field (field)}
							<!--
								ÉÉN lus over álle velden, in de volgorde die de host-console
								vastlegt (points_config.fields[] → resolveChallengeFields →
								data.variantFields). `grouping` stond hier vroeger buiten: de lus
								filterde het weg en de fragmentchips stonden als los blok ná de
								lus. Daardoor kwam grouping in de speler-UI altijd onderaan, ook
								als het in de editor met ▲ bovenaan gezet was. Nu bepaalt de
								opgeslagen volgorde de plek, en de chips zijn gewoon het uiterlijk
								van één van de velden.
							-->
							{#if field === 'grouping'}
								{#if hasGrouping && activeTab}
									<!--
										De bovengrens op het aantal fragmenten: zodra er evenveel gekozen
										zijn als één track er heeft, gaan de overige chips op slot tot er
										één weggehaald wordt. Het getal komt van de server
										(maxFragmentsPerSlot, afgeleid uit de clips) — hier staat geen 3.
									-->
									{@const maxFrags = activeTab.maxFragmentsPerSlot ?? 0}
									{@const gekozen = allDrafts[activeTabIndex]?.[slotIdx]?.fragments ?? []}
									{@const opDeGrens = maxFrags > 0 && gekozen.length >= maxFrags}
									<div class="flex flex-col gap-2">
										<!-- Dezelfde labelrij als elk ander veld: opschrift links, de
										     X-Ray-onthulknop rechts. Grouping was hier tot nu toe van
										     uitgesloten omdat de server het antwoord niet kon oplossen;
										     dat kan hij nu wel (groupingAnswerForTrack), dus hoort dit
										     veld ook gewoon in de onthulfamilie. -->
										<div class="flex items-center justify-between gap-2">
											<span
												class="text-[11px] font-extrabold tracking-[0.14em] text-mixup-paper uppercase"
												>Welke fragmenten horen bij deze track?</span
											>
											{#if xrayRemaining > 0 && !revealFor('grouping', slotIdx)}
												<button
													type="button"
													onclick={() => spendXrayReveal('grouping', slotIdx)}
													disabled={!!xraySpending}
													class="shrink-0 rounded-mixup-chip border border-mixup-amber/50 bg-mixup-amber/10 px-2 py-0.5 text-[11px] font-bold text-mixup-amber transition-colors squircle disabled:opacity-40"
												>
													{xraySpending ===
													freeAnswerRevealKey(activeTab?.id ?? '', slotIdx, 'grouping')
														? '…'
														: `🔎 Onthul (${xrayRemaining})`}
												</button>
											{/if}
										</div>
										{#if revealFor('grouping', slotIdx)}
											<div class="flex items-center gap-1.5 text-xs font-semibold text-mixup-amber">
												<span>💡</span>
												<span>Onthuld: {revealFor('grouping', slotIdx)}</span>
											</div>
										{/if}
										<!--
											De teller maakt de grens leesbaar in plaats van alleen
											voelbaar: zonder die regel lijkt een chip die niets doet een
											kapotte knop.
										-->
										{#if maxFrags > 0}
											<span class="text-[11px] font-semibold text-mixup-dim">
												{gekozen.length} van {maxFrags} gekozen
											</span>
										{/if}
										<div class="flex flex-wrap gap-2">
											{#each activeTab.clips as clipItem, ci}
												{@const fragNum = clipItem.fragmentNumber ?? ci + 1}
												{@const selected = gekozen.includes(fragNum)}
												{@const opSlot = opDeGrens && !selected}
												<button
													type="button"
													disabled={opSlot}
													aria-disabled={opSlot}
													onclick={() => toggleFragment(activeTabIndex, slotIdx, fragNum, maxFrags)}
													class="rounded-mixup-chip px-3.5 py-2 text-sm font-bold transition-colors squircle disabled:cursor-not-allowed"
													style={selected
														? `background: ${teamHex}; color: ${teamOn}; border: 1px solid ${teamHex}; box-shadow: 0 0 18px ${teamHex}80;`
														: opSlot
															? 'background: rgba(229,242,255,0.02); color: #4A5578; border: 1px solid rgba(229,242,255,0.07);'
															: 'background: rgba(229,242,255,0.05); color: #9FB1D9; border: 1px solid rgba(229,242,255,0.16);'}
												>
													{fragNum}
												</button>
											{/each}
										</div>
									</div>
								{/if}
							{:else}
								{@const mode = data.fieldModes[field] as InputMode}
								<div class="flex flex-col gap-1.5">
									<!-- Label row: the field's own label, plus X-Ray's reveal button while a
							     budget is running. The button sits BESIDE the label, not inside it
							     (a button in a <label> hijacks the label's click), and is
							     type="button" — so the answer form is untouched: no nested form,
							     no accidental submit, and the tab dots / Next / Previous are
							     unaffected. -->
									<div class="flex items-center justify-between gap-2">
										<label
											class="flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.14em] text-mixup-paper uppercase"
										>
											{fieldLabel(field)}
											{#if isBonusField(field)}
												<span
													class="rounded-full bg-mixup-amber/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-mixup-amber normal-case squircle"
													>Bonus</span
												>
											{/if}
										</label>
										{#if xrayRemaining > 0 && !revealFor(String(field), slotIdx)}
											<button
												type="button"
												onclick={() => spendXrayReveal(String(field), slotIdx)}
												disabled={!!xraySpending}
												class="shrink-0 rounded-mixup-chip border border-mixup-amber/50 bg-mixup-amber/10 px-2 py-0.5 text-[11px] font-bold text-mixup-amber transition-colors squircle disabled:opacity-40"
											>
												{xraySpending ===
												freeAnswerRevealKey(activeTab?.id ?? '', slotIdx, String(field))
													? '…'
													: `🔎 Onthul (${xrayRemaining})`}
											</button>
										{/if}
									</div>
									{#if revealFor(String(field), slotIdx)}
										<div class="flex items-center gap-1.5 text-xs font-semibold text-mixup-amber">
											<span>💡</span>
											<span>Onthuld: {revealFor(String(field), slotIdx)}</span>
										</div>
									{/if}
									<!-- Lifeline hint: read-only, never an input, never written into the
							     draft. Suppressed when this cell has a full reveal — the answer
							     beats a mask of it. Cyan rather than the reveal's amber so the
							     two never read as the same thing. -->
									{#if lifelineFor(String(field), slotIdx) && !revealFor(String(field), slotIdx)}
										<div class="flex items-center gap-1.5 text-xs font-semibold text-mixup-cyan">
											<span>🆘</span>
											<span class="font-data tracking-[0.15em]"
												>{lifelineFor(String(field), slotIdx)}</span
											>
										</div>
									{/if}

									{#if field === 'artist' && artistIsTagged}
										<ArtistTagInput
											name="artist_{slotIdx}"
											bind:tags={artistTags[activeTabIndex][slotIdx]}
											pool={artistPool}
											accentHex={teamHex}
											placeholder={artistPool.length > 0
												? 'Zoek artiesten, Enter om toe te voegen…'
												: 'Typ een naam, Enter om toe te voegen…'}
										/>
										<p class="text-[11px] text-mixup-dim">
											Voeg elke artiest op de track toe — elk is een deel van de punten waard.
										</p>
									{:else if mode === 'combobox'}
										<Combobox
											name="{field}_{slotIdx}"
											pool={data.pools[field] ?? []}
											{teamHex}
											bind:value={allDrafts[activeTabIndex][slotIdx].fieldValues[field]}
										/>
									{:else if mode === 'multiple_choice'}
										<MultipleChoice
											name="{field}_{slotIdx}"
											options={data.multipleChoiceOptions[field] ?? []}
											{teamHex}
											onColor={teamOn}
											layout={field === 'year' ? 'chips' : 'list'}
											bind:value={allDrafts[activeTabIndex][slotIdx].fieldValues[field]}
										/>
									{:else if mode === 'open_text'}
										<OpenText
											name="{field}_{slotIdx}"
											{teamHex}
											placeholder="Typ je antwoord…"
											bind:value={allDrafts[activeTabIndex][slotIdx].fieldValues[field]}
										/>
									{:else if mode === 'slider'}
										<YearInput
											name="{field}_{slotIdx}"
											mode="slider"
											{teamHex}
											bind:value={allYearValues[activeTabIndex][slotIdx]}
											ontouched={() => markYearTouched(activeTabIndex, slotIdx)}
										/>
									{:else if mode === 'typeable_number'}
										<YearInput
											name="{field}_{slotIdx}"
											mode="typeable_number"
											{teamHex}
											bind:value={allYearValues[activeTabIndex][slotIdx]}
											ontouched={() => markYearTouched(activeTabIndex, slotIdx)}
										/>
									{/if}
								</div>
							{/if}
						{/each}
					{:else}
						<!-- Single-slot layout (standard / anthem / label) -->
						{#each variantFields as field (field)}
							{@const mode = data.fieldModes[field] as InputMode}
							<div class="flex flex-col gap-1.5">
								<!-- Same label row as the multi-slot layout above, always slot 0. -->
								<div class="flex items-center justify-between gap-2">
									<label
										class="flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.14em] text-mixup-paper uppercase"
									>
										{fieldLabel(field)}
										{#if isBonusField(field)}
											<span
												class="rounded-full bg-mixup-amber/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-mixup-amber normal-case squircle"
												>Bonus</span
											>
										{/if}
									</label>
									{#if xrayRemaining > 0 && !revealFor(String(field), 0)}
										<button
											type="button"
											onclick={() => spendXrayReveal(String(field), 0)}
											disabled={!!xraySpending}
											class="shrink-0 rounded-mixup-chip border border-mixup-amber/50 bg-mixup-amber/10 px-2 py-0.5 text-[11px] font-bold text-mixup-amber transition-colors squircle disabled:opacity-40"
										>
											{xraySpending === freeAnswerRevealKey(activeTab?.id ?? '', 0, String(field))
												? '…'
												: `🔎 Onthul (${xrayRemaining})`}
										</button>
									{/if}
								</div>
								<!-- Single-slot layout: always slot 0 of the active tab. -->
								{#if revealFor(String(field), 0)}
									<div class="flex items-center gap-1.5 text-xs font-semibold text-mixup-amber">
										<span>💡</span>
										<span>Onthuld: {revealFor(String(field), 0)}</span>
									</div>
								{/if}
								<!-- Same read-only Lifeline hint as the multi-slot layout, always slot 0. -->
								{#if lifelineFor(String(field), 0) && !revealFor(String(field), 0)}
									<div class="flex items-center gap-1.5 text-xs font-semibold text-mixup-cyan">
										<span>🆘</span>
										<span class="font-data tracking-[0.15em]">{lifelineFor(String(field), 0)}</span>
									</div>
								{/if}

								{#if field === 'artist' && artistIsTagged}
									<ArtistTagInput
										name="artist"
										bind:tags={artistTags[activeTabIndex][0]}
										pool={artistPool}
										accentHex={teamHex}
										placeholder={artistPool.length > 0
											? 'Zoek artiesten, Enter om toe te voegen…'
											: 'Typ een naam, Enter om toe te voegen…'}
									/>
									<p class="text-[11px] text-mixup-dim">
										Voeg elke artiest op de track toe — elk is een deel van de punten waard.
									</p>
								{:else if mode === 'combobox'}
									<Combobox
										name={field}
										pool={data.pools[field] ?? []}
										{teamHex}
										bind:value={allDrafts[activeTabIndex][0].fieldValues[field]}
									/>
								{:else if mode === 'multiple_choice'}
									<MultipleChoice
										name={field}
										options={data.multipleChoiceOptions[field] ?? []}
										{teamHex}
										onColor={teamOn}
										layout={field === 'year' ? 'chips' : 'list'}
										bind:value={allDrafts[activeTabIndex][0].fieldValues[field]}
									/>
								{:else if mode === 'open_text'}
									<OpenText
										name={field}
										{teamHex}
										placeholder="Typ je antwoord…"
										bind:value={allDrafts[activeTabIndex][0].fieldValues[field]}
									/>
								{:else if mode === 'slider'}
									<YearInput
										name={field}
										mode="slider"
										{teamHex}
										bind:value={allYearValues[activeTabIndex][0]}
										ontouched={() => markYearTouched(activeTabIndex, 0)}
									/>
								{:else if mode === 'typeable_number'}
									<YearInput
										name={field}
										mode="typeable_number"
										{teamHex}
										bind:value={allYearValues[activeTabIndex][0]}
										ontouched={() => markYearTouched(activeTabIndex, 0)}
									/>
								{/if}
							</div>
						{/each}
					{/if}
				{/key}
			</form>

			<!--
			Powerup-balk — buiten de antwoord-<form>, zie de noot bovenaan.

			ZWEVEND (harde eis): de balk moet altijd zichtbaar en klikbaar blijven
			terwijl de pagina scrolt. Hij is daarom `position: sticky` met een
			bodemafstand, en hij raakt de schermranden niet: marge links, rechts en
			onder, afgeronde hoeken, glas. Niet meer de volle-breedte strook in
			effen #0b0b1f.

			`bottom` telt de toetsenbord-inzet mee, zodat hij op iOS bóven het
			toetsenbord staat in plaats van erachter — zie het visualViewport-effect
			in het script. Onderaan de pagina zakt hij vanzelf terug op zijn eigen
			plek, net boven de knoppenrij.

			De eyebrow "POWERUPS" staat alleen bij gevulde balk. In de lege stand
			zegt de zin zelf al "Nog geen powerups"; het label ernaast is dan
			dubbelop en kost breedte die de zin nodig heeft om op één regel te
			passen.
		-->
			{#if data.activeSetId && data.heldPowerups}
				<div class="pu-bar" class:pu-bar--onder-toetsenbord={toetsenbordOpen}>
					<div class="pu-panel flex items-center gap-2.5 squircle">
						{#if data.heldPowerups.length > 0}
							<span
								class="shrink-0 text-[9px] font-extrabold tracking-[0.18em] text-mixup-yellow uppercase"
								>Powerups</span
							>
						{/if}
						<div class="min-w-0 flex-1">
							<HeldPowerups
								compact
								teamId={data.team.id}
								setId={data.activeSetId}
								powerups={data.heldPowerups}
								currentChallengeId={data.challenge.id}
								variantFields={activeTab?.fields ?? variantFields.map((f) => String(f))}
								tabId={activeTab?.id}
								slotIndex={activeSlotEffective}
								{revealTabs}
								setTeams={data.setTeams}
								draftSnapshot={() => JSON.stringify(buildAnswersForSubmit())}
								onactivated={onPowerupActivated}
								onlifeline={onLifelineHints}
							/>
						</div>
					</div>
				</div>
				{#if xrayError}
					<!-- A refused X-Ray reveal (no track behind this tab, no open attempt, …).
				     Shown once here rather than under every field: the budget is one
				     thing, and a refusal costs none of it. -->
					<p class="px-5 pt-1 text-xs font-semibold text-mixup-magenta">🔎 {xrayError}</p>
				{/if}
			{/if}

			<!--
			Submit exists ONLY on the last tab. Every earlier tab gets Next instead
			(type="button", so it can't submit), which is what stops a team from
			finishing a multi-tab challenge with a half answer — submit is is_final.
			A single-tab challenge takes the {:else} branch and is unchanged.
			Auto-submit at timer 0 does NOT go through this button: triggerSubmit()
			calls formEl.requestSubmit() with no submitter, which submits the form
			itself from whatever tab the team is parked on.
		-->
			<div class="flex gap-2.5 px-4 pt-3 pb-2">
				{#if isMultiTab}
					{#if activeTabIndex > 0}
						<button
							type="button"
							onclick={() => goToTab(activeTabIndex - 1)}
							class="h-[54px] flex-1 rounded-mixup-modal text-base font-extrabold tracking-[0.06em] uppercase squircle"
							style="background: rgba(229,242,255,0.06); color: #8E9BC9; border: 1px solid rgba(229,242,255,0.2);"
						>
							← Vorige
						</button>
					{/if}
					{#if isLastTab}
						<button
							type="submit"
							form="challenge-answer-form"
							disabled={!canSubmit || isFrozen}
							class="h-[54px] flex-1 rounded-mixup-modal text-base font-extrabold tracking-[0.06em] uppercase squircle disabled:cursor-not-allowed disabled:opacity-50"
							style="background: linear-gradient(90deg,#FFE600,#FF7F11); color: #1A1400; box-shadow: 0 10px 30px rgba(255,127,17,0.35);"
						>
							{submitting ? 'Inleveren…' : 'Inleveren'}
						</button>
					{:else}
						<button
							type="button"
							onclick={() => goToTab(activeTabIndex + 1)}
							class="h-[54px] flex-1 rounded-mixup-modal text-base font-extrabold tracking-[0.06em] uppercase squircle"
							style="background: rgba(255,230,0,0.10); color: #FFE600; border: 1px solid #FFE600;"
						>
							Volgende →
						</button>
					{/if}
				{:else}
					<button
						type="submit"
						form="challenge-answer-form"
						disabled={!canSubmit || isFrozen}
						class="h-[54px] w-full rounded-mixup-modal text-base font-extrabold tracking-[0.06em] uppercase squircle disabled:cursor-not-allowed disabled:opacity-50"
						style="background: linear-gradient(90deg,#FFE600,#FF7F11); color: #1A1400; box-shadow: 0 10px 30px rgba(255,127,17,0.35);"
					>
						{submitting ? 'Inleveren…' : 'Inleveren'}
					</button>
				{/if}
			</div>
			<!-- /scroll-zone -->
		</div>
	</PlayerScreen>
{/if}

<style>
	/* ══ Scherm 7B · vaste bovenzone, één scrollgebied eronder ═════════════════

	   HET PROBLEEM. Op iOS Safari kon de bovenzone — teampil, klok, tabbalk,
	   audiokaart — naar beneden geschoven worden. Twee eerdere pogingen zijn
	   gemeten en werkten niet:

	     `position: sticky; top: 0`   Sticky verschuift een element pas zodra zijn
	       natuurlijke plek BOVEN de vensterrand zou komen. Bij rubber-band is de
	       scrollpositie NEGATIEF, dus die plek ligt juist LAGER en er valt niets
	       vast te zetten: het element staat op zijn natuurlijke plek en die is
	       met de pagina meegetrokken. Dat verklaart ook waarom de powerup-pil
	       onderaan wél bleef staan — die hangt aan `bottom`, en die grens is bij
	       een negatieve scrollpositie juist wél actief.

	     `overscroll-behavior-y: none` op html   Hoort de negatieve kant weg te
	       halen. Op het toestel schoof het nog steeds. De regel blijft in
	       layout.css staan (hij beschermt de andere pagina's en haalt
	       pull-to-refresh weg), maar dit scherm mag er niet meer van afhangen.

	     `position: fixed`   In dit project al gemeten als een verschuiving van
	       precies -scrollY tijdens overscroll en tijdens het krimpen van de
	       adresbalk. Lost het dus niet op, en haalt de zone bovendien uit de flow.

	   DE OPLOSSING is niet een beter middel om iets vast te zetten, maar het
	   weghalen van de scrollpositie die het verplaatste. Het scherm is nu exact
	   zo hoog als het venster (PlayerScreen `fitViewport` → height: 100svh,
	   overflow: hidden) en de PAGINA scrolt niet meer. Binnenin staan twee dozen
	   onder elkaar:

	     .top-zone      vast, scrollt niet, is geen kind van een scrollend element
	     .scroll-zone   het enige scrollende element van het scherm

	   Wat er in .scroll-zone gebeurt — scrollen, rubber-banden, doorschieten —
	   kan .top-zone niet raken: die is er geen afstammeling van. Er is geen
	   offset, geen sticky-drempel en geen negatieve scrollpositie meer in het
	   spel. Dat is de reden dat dit standhoudt waar de vorige twee dat niet deden:
	   het hangt niet af van hoe een browser overscroll afhandelt.

	   `overscroll-behavior: contain` op .scroll-zone houdt het doorschieten
	   daarbinnen, zodat het niet alsnog naar het document ketent. */

	/* Kop (teampil + klok) · segmentbalk · audiokaart.

	   ── De safe-area-inzet zit HIER, en dat is de hele fix ──────────────────
	   PlayerScreen staat op dit scherm op `flushTop`, dus daar is de bovenmarge
	   0 en begint deze doos op y=0 — achter de dynamic island. De inzet die de
	   INHOUD onder de island houdt is de padding hieronder.

	   Waarom niet op PlayerScreen, waar hij eerst stond: deze zone is de enige
	   doos in de keten met een eigen achtergrond. Zat de inzet een niveau hoger,
	   dan begon de BAND pas op de pil en bleef de paginagradient erboven staan —
	   een naad op de onderrand van de island, en op een schermafdruk zonder
	   island een lichte strook bovenaan. Gemeten (WebKit 390x844, env() als
	   vaste inset):

	     inzet   band begint   teampil     zichtbare strook
	      0px    y=8           y=8         8px      <- was
	      0px    y=0           y=8         0px      <- is
	     59px    y=59          y=59        59px     <- was
	     59px    y=0           y=59        0px      <- is

	   De pil beweegt niet; de band schuift naar de rand. Dat is het verschil
	   tussen de drie eerdere pogingen (die de pil verplaatsten) en deze.

	   De 8px-ondergrens geldt alleen waar geen inset bestaat — desktop, Android
	   zonder notch, en de screenshot-harness. Op een toestel met inset wint de
	   inset altijd.

	   De achtergrond blijft ondoorzichtig met een slagschaduw eronder: het
	   scrollgebied schuift er strak tegenaan, en de schaduw is wat de twee dozen
	   van elkaar scheidt. */
	.top-zone {
		flex: 0 0 auto;
		z-index: 30;
		padding-top: max(8px, env(safe-area-inset-top, 0px));
		padding-bottom: 8px;
		background: linear-gradient(180deg, #0b0b1f 78%, rgba(11, 11, 31, 0.94) 100%);
		box-shadow: 0 10px 22px rgba(11, 11, 31, 0.55);
	}

	/* Het scrollgebied. `min-height: 0` is niet optioneel: zonder die regel neemt
	   een flex-kind zijn inhoudshoogte als minimum, groeit de kolom door tot
	   voorbij de 100svh van het scherm, en scrolt er binnenin niets — precies de
	   toestand waaruit dit scherm ooit naar paginascroll uitweek.

	   Geen `overflow-x`: horizontale klemming zit al op .player-screen. */
	.scroll-zone {
		flex: 1 1 auto;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior-y: contain;
		-webkit-overflow-scrolling: touch;
	}

	/* Slot op de PAGINAscroll zolang dit scherm in beeld is.
	   De klasse wordt door een $effect op <html> gezet en bij unmount weer
	   weggehaald, dus alle andere pagina's blijven scrollen zoals ze deden.

	   Strikt genomen overbodig — .player-screen--fit is 100svh met overflow:
	   hidden, dus er is niets om te scrollen — maar body draagt
	   `min-height: 100dvh`, en tijdens het in- en uitklappen van de adresbalk kan
	   dvh kort een paar pixels boven svh uitkomen. Een paar pixels scrollbereik
	   is genoeg voor een bounce, en dit is de goedkoopste manier om die
	   mogelijkheid helemaal weg te nemen. */
	:global(html.mixup-geen-paginascroll),
	:global(html.mixup-geen-paginascroll body) {
		overflow: hidden;
	}

	/* ── Puntenscherm · de belofte ──────────────────────────────────────────────
	   Het getal draagt de kleur: geel als er iets te halen valt (dezelfde
	   betekenis die geel in deze flow overal heeft), gedempt bij nul. */
	.powerup-belofte__getal {
		color: var(--color-mixup-yellow);
		text-shadow: 0 0 22px rgba(255, 230, 0, 0.45);
	}

	.powerup-belofte--geen .powerup-belofte__getal {
		color: var(--color-mixup-dim);
		text-shadow: none;
	}

	/* Powerup-balk — de zwevende schil. Hoger z-index dan de bovenzone: ze raken
	   elkaar ruimtelijk nooit (boven vs. onder), en zo kan de bovenzone nooit
	   over iets heen schilderen dat vanuit deze balk opengaat.

	   De schil is doorzichtig en draagt alleen de POSITIE. `bottom` is de eigen
	   zweefmarge, gemeten vanaf de onderrand van het scrollgebied.

	   De toetsenbord-inzet zat eerst IN die som, met een plus: `bottom: 10px +
	   --kb-inset`. Op iOS krimpt het layout-viewport niet als het toetsenbord
	   opengaat, dus de onderrand waar sticky vanaf rekent blijft op zijn oude
	   plek — en die plus tilde de balk 346px omhoog vanaf die onbewogen rand,
	   precies midden in het zichtbare stuk, boven op het antwoordveld. Zo stond
	   hij op de melding: de pil met GRATIS TAB en RESURRECTION over het
	   festivalveld heen.

	   De inzet zit nu niet meer in `bottom` maar in de verbergstand hieronder.

	   Geen `overflow` en geen `backdrop-filter` op DEZE laag: een sticky voorouder
	   met backdrop-filter zou het bevattende blok kapen van alles wat er fixed in
	   staat. De sheet en de activatiemodal hangen via `use:portal` onder <body>
	   en zijn daar ongevoelig voor, maar de regel geldt hier evengoed — het glas
	   zit één niveau lager, op het paneel, dat niets fixed bevat. */
	.pu-bar {
		position: sticky;
		/* Was `max(10px, safe-area-inset-bottom)`. Sticky-offsets tellen vanaf de
		   rand van het SCROLLPOORT, en dat was bij paginascroll de vensterrand —
		   vandaar dat de home-indicator toen in deze som hoorde. Nu is het
		   scrollpoort .scroll-zone, en die eindigt al boven de padding-bottom van
		   PlayerScreen (max(30px, safe-area + 8px)). De inzet zat dan twee keer in
		   dezelfde som; 10px zweefmarge is wat overblijft. */
		bottom: 10px;
		z-index: 40;
		padding: 8px 14px 0;
		pointer-events: none;
		transition:
			transform 0.18s ease-out,
			visibility 0s;
	}

	/* Toetsenbord open: de balk zakt eronder en is weg.

	   Waarom een transform en niet de `bottom` van sticky. Eerst geprobeerd door
	   de toetsenbord-inzet van `bottom` AF te trekken in plaats van erbij op te
	   tellen. De berekende waarde klopte — bottom werd -326px — maar de balk
	   bewoog nauwelijks. GEMETEN (venster 714, inzet 336px):

	     bottom  10px    balk 631..704
	     bottom -326px   balk 642..715   nog steeds in beeld

	   Dat is sticky zoals het hoort te werken: het verschuift een element alleen
	   ten opzichte van zijn plek in de flow om het BINNEN beeld te houden, en het
	   duwt het nooit voorbij die plek naar buiten. Een negatieve offset haalt de
	   verschuiving er dus hooguit af; er komt geen beweging naar beneden bij.

	   Een transform kent die begrenzing niet: die verplaatst bij het tekenen en
	   trekt zich van de flow niets aan. 100% is de eigen hoogte van de balk,
	   --kb-inset de bedekte hoogte eronder — samen altijd genoeg om onder de
	   onderrand te komen, bij elke toetsenbordhoogte.

	   `visibility: hidden` erbij, zodat hij ook echt weg is en niet per ongeluk
	   aangeraakt kan worden; de vertraging in de transitie laat hem eerst
	   uitschuiven en dan pas verdwijnen. De transform staat ALLEEN in deze stand:
	   een blijvende transform op deze laag zou het bevattende blok kapen van
	   alles wat er fixed in staat — dezelfde reden waarom hier geen overflow en
	   geen backdrop-filter staan. */
	.pu-bar--onder-toetsenbord {
		transform: translateY(calc(100% + var(--kb-inset, 0px)));
		visibility: hidden;
		transition:
			transform 0.18s ease-in,
			visibility 0s linear 0.18s;
	}

	/* Het zwevende paneel zelf: glas uit het bestaande systeem
	   (--color-mixup-glass + --blur-mixup-glass, dezelfde waarden als de
	   `mixup-glass`-utility), rondom vrij van de schermranden.

	   De slagschaduw is er om hem van de inhoud eronder te tillen, niet om een
	   strook te maskeren: de pagina scrolt zichtbaar-maar-onscherp door het glas
	   heen, en dat is precies wat glas hoort te doen. */
	.pu-panel {
		pointer-events: auto;
		padding: 7px 12px;
		border-radius: 20px;
		background: var(--color-mixup-glass);
		border: 1px solid var(--color-mixup-glass-border);
		backdrop-filter: blur(var(--blur-mixup-glass));
		-webkit-backdrop-filter: blur(var(--blur-mixup-glass));
		box-shadow:
			0 10px 28px rgba(11, 11, 31, 0.55),
			0 2px 8px rgba(11, 11, 31, 0.4);
	}
</style>
