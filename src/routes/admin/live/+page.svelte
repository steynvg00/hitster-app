<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import { Crown } from 'lucide-svelte';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import { livePlaceLabel } from '$lib/standings';
	import Modal from '$lib/components/ui/Modal.svelte';
	import HostToolsSheet from '$lib/components/admin/HostToolsSheet.svelte';
	import type { PageData } from './$types';
	import type { ActivityLogRow } from '$lib/types/database';
	import type { ScoreBreakdown } from '$lib/types/index.js';

	let { data }: { data: PageData } = $props();

	// ── Realtime state ────────────────────────────────────────────────────────
	type TeamRow = (typeof data.teams)[number];
	type PlayerRow = (typeof data.players)[number];
	type AttemptRow = (typeof data.attempts)[number];
	type SubmissionRow = (typeof data.submissions)[number];
	type TeamPowerupRow = (typeof data.teamPowerups)[number];

	let teams = $state<TeamRow[]>([...data.teams]);
	let players = $state<PlayerRow[]>([...data.players]);
	let attempts = $state<AttemptRow[]>([...data.attempts]);
	let submissions = $state<SubmissionRow[]>([...data.submissions]);
	let activity = $state<ActivityLogRow[]>([...data.activity]);
	let teamPowerups = $state<TeamPowerupRow[]>([...data.teamPowerups]);
	let crownHolderTeamId = $state<string | null>(data.selectedSet?.crown_holder_team_id ?? null);

	// ── Team detail modal (per-team answer inspection) ────────────────────────
	let selectedTeamId = $state<string | null>(null);

	/* ── Ingrijpen ─────────────────────────────────────────────────────────────
	   De vier host-ingrepen (punten, powerup, extra tijd, challenge terugzetten)
	   openen vanaf de teamkaart en vanaf de cel in het challenge-raster — twee
	   ingangen, één sheet. Dat het vanuit de cel kan is niet luxe: als je ziet dat
	   een team vastloopt, kijk je op dat moment naar díe cel.

	   `hostToolsTeamId` is de enige toestand die dit nodig heeft; de sheet leest
	   de rest uit dezelfde realtime-arrays waar de panelen op draaien, dus wat de
	   host ziet en waarop hij ingrijpt kan niet uit elkaar lopen. */
	let hostToolsTeamId = $state<string | null>(null);
	let hostToolsMelding = $state<string | null>(null);
	let meldingTimer: ReturnType<typeof setTimeout> | undefined;

	const hostToolsTeam = $derived(teams.find((t) => t.id === hostToolsTeamId) ?? null);

	/**
	 * De challenge waar dit team NU op zit: een beurt zonder ended_at, en zonder
	 * afgeronde inlevering. Dezelfde twee voorwaarden die cellStatus gebruikt om
	 * een cel 'active' te noemen, zodat het raster en de sheet het niet oneens
	 * kunnen zijn.
	 */
	function lopendeChallenge(teamId: string) {
		for (const c of data.challenges) {
			const at = getAttempt(c.id, teamId);
			if (!at || at.ended_at) continue;
			if (getSubmission(c.id, teamId)?.is_final) continue;
			return { id: c.id, title: c.title, variant: c.variant };
		}
		return null;
	}

	/** Challenges waar dit team een beurt of een inlevering op heeft staan. */
	function terugzetbareChallenges(teamId: string) {
		return data.challenges
			.filter((c) => getAttempt(c.id, teamId) || getSubmission(c.id, teamId))
			.map((c) => ({ id: c.id, title: c.title, variant: c.variant }));
	}

	function toonMelding(msg: string) {
		hostToolsMelding = msg;
		hostToolsTeamId = null;
		if (meldingTimer) clearTimeout(meldingTimer);
		meldingTimer = setTimeout(() => (hostToolsMelding = null), 6000);
	}

	// ── Polling state ─────────────────────────────────────────────────────────
	let pollingActive = $state(false);
	let lastPolledAt = $state<Date | null>(null);
	let scoresHidden = $state(data.selectedSet?.scores_hidden ?? false);

	// ── Live clock for per-attempt timer countdown ────────────────────────────
	let now = $state(Date.now());

	// ── Popover state (challenges panel) ─────────────────────────────────────
	let openPopover = $state<string | null>(null);

	// ── Team color map ────────────────────────────────────────────────────────
	const teamColorHex: Record<string, string> = {
		blue: '#3b82f6',
		yellow: '#eab308',
		green: '#22c55e',
		red: '#ef4444',
		indigo: '#6366f1',
		black: '#64748b'
	};

	// ── Derived leaderboard ───────────────────────────────────────────────────
	const sortedByScore = $derived([...teams].sort((a, b) => b.score - a.score));
	const selectedTeam = $derived(teams.find((t) => t.id === selectedTeamId) ?? null);

	// ── Helpers ───────────────────────────────────────────────────────────────
	function teamPlayers(teamId: string) {
		return players.filter((p) => p.team_id === teamId);
	}

	function teamPowerupPills(teamId: string) {
		return teamPowerups.filter((tp) => tp.team_id === teamId);
	}

	// ── Answer inspection (team detail modal) ─────────────────────────────────
	const FIELD_LABELS: Record<string, string> = {
		artist: 'Artist',
		title: 'Title',
		year: 'Year',
		vocal_source: 'Vocal source',
		label: 'Record Label',
		festival: 'Festival',
		grouping: 'Which fragments?'
	};
	function fieldLabel(field: string) {
		return FIELD_LABELS[field] ?? field;
	}

	const BREAKDOWN_LABELS: Record<keyof ScoreBreakdown, string> = {
		base: 'Base',
		difficulty_multiplier: 'Difficulty ×',
		round_multiplier: 'Round ×',
		comeback_multiplier: 'Comeback ×',
		streak_bonus: 'Streak +',
		speed_bonus: 'Speed +',
		bonus_powerup: 'Powerup +',
		powerup_multipliers: 'Powerup ×',
		double_down: 'Double Down',
		final: 'Final'
	};

	// Every breakdown value is a number or a number[] except double_down, which is
	// an object — rendering it raw would print [object Object] in the host console.
	function breakdownValue(key: string, value: unknown): string {
		if (key === 'double_down' && value && typeof value === 'object') {
			const dd = value as ScoreBreakdown['double_down'];
			if (!dd) return '';
			return `${dd.predicted_pct}% predicted, ${dd.score_pct}% scored → ${dd.hit ? 'hit' : 'miss'} ×${dd.multiplier}`;
		}
		return String(value);
	}

	type ParsedSlot = {
		slotIndex: number;
		fieldValues: Record<string, unknown>;
		scored: Record<string, number>;
	};
	type ParsedTab = { tabPosition: number; slots: ParsedSlot[] };

	// submissions.answers is TabAnswer[] (post-migration-0036 shape) — see CLAUDE.md.
	// Defensive against anything else (legacy/plain-object rows) since this reads
	// raw JSONB with no server-side reshaping.
	function parseAnswers(raw: unknown): { tabs: ParsedTab[]; breakdown: ScoreBreakdown | null } {
		if (!Array.isArray(raw)) return { tabs: [], breakdown: null };
		const tabs: ParsedTab[] = raw.map((t, i) => {
			const tabAns = t as { tab_position?: number; source_answers?: unknown };
			const sourceAnswers = Array.isArray(tabAns.source_answers) ? tabAns.source_answers : [];
			return {
				tabPosition: tabAns.tab_position ?? i + 1,
				slots: sourceAnswers.map((sa, j) => {
					const slot = sa as {
						slot_index?: number;
						field_values?: Record<string, unknown>;
						scored?: Record<string, number>;
					};
					return {
						slotIndex: slot.slot_index ?? j,
						fieldValues: slot.field_values ?? {},
						scored: slot.scored ?? {}
					};
				})
			};
		});
		const first = raw[0] as { breakdown?: ScoreBreakdown } | undefined;
		return { tabs, breakdown: first?.breakdown ?? null };
	}

	function getAttempt(challengeId: string, teamId: string) {
		return attempts.find((a) => a.challenge_id === challengeId && a.team_id === teamId);
	}

	function getSubmission(challengeId: string, teamId: string) {
		return submissions.find((s) => s.challenge_id === challengeId && s.team_id === teamId);
	}

	type CellStatus = {
		label: string;
		color: string;
		hasAttempt: boolean;
		phase: 'none' | 'active' | 'done' | 'expired';
	};

	function cellStatus(challengeId: string, teamId: string, nowMs: number): CellStatus {
		const attempt = getAttempt(challengeId, teamId);
		const sub = getSubmission(challengeId, teamId);

		if (!attempt) return { label: '—', color: 'text-zinc-700', hasAttempt: false, phase: 'none' };
		if (sub?.is_final || attempt.ended_at)
			return { label: 'Done', color: 'text-green-400', hasAttempt: true, phase: 'done' };

		const challenge = data.challenges.find((c) => c.id === challengeId);
		const seconden = attempt.timer_override_seconds ?? challenge?.timer_seconds ?? 0;
		if (seconden > 0) {
			const extra = data.timeBonuses[attempt.id] ?? 0;
			const endsAt = new Date(attempt.started_at).getTime() + (seconden + extra) * 1000;
			const remaining = endsAt - nowMs;
			if (remaining <= 0)
				return { label: 'Expired', color: 'text-amber-400', hasAttempt: true, phase: 'expired' };
			const mins = Math.floor(remaining / 60000);
			const secs = Math.floor((remaining % 60000) / 1000);
			const color =
				remaining < 30_000
					? 'text-red-400'
					: remaining < 60_000
						? 'text-yellow-400'
						: 'text-blue-400';
			return {
				label: `${mins}:${String(secs).padStart(2, '0')}`,
				color,
				hasAttempt: true,
				phase: 'active'
			};
		}

		return { label: 'Active', color: 'text-blue-400', hasAttempt: true, phase: 'active' };
	}

	function fmtTime(iso: string) {
		return new Date(iso).toLocaleTimeString('nl-NL', {
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit'
		});
	}

	function activityLabel(a: ActivityLogRow): string {
		const payload = a.payload as Record<string, unknown> | null;
		if (a.event_type === 'score_adjustment' && payload) {
			const delta = Number(payload.delta ?? 0);
			const sign = delta >= 0 ? '+' : '';
			return `Score adjustment (${sign}${delta}): ${payload.reason ?? ''}`;
		}
		if (a.event_type === 'crown_stolen' && payload) {
			const fromId = payload.from_team_id as string | null;
			// LEGACY: toen een battle nog een ladderbonus uitdeelde, verplaatste een
			// batch-hercalculatie daarna de kroon en vlagde die via:'battle'. Battles
			// raken de score niet meer, dus dit ontstaat niet meer — het label blijft
			// staan zodat oude regels in de log leesbaar blijven.
			if (payload.via === 'battle') {
				return `👑 crown via battle — ${teamLabel(a.team_id)} now leads`;
			}
			if (!fromId) return `⚔️ ${teamLabel(a.team_id)} took the crown`;
			return `⚔️ ${teamLabel(a.team_id)} stole the crown from ${teamLabel(fromId) ?? fromId}`;
		}
		if (a.event_type === 'crown_payout' && payload) {
			return `👑 ${teamLabel(a.team_id)} held the crown — earned 2 bonus points`;
		}
		if (a.event_type === 'lucky_dice' && payload) {
			// A direct score mutation, so it belongs in the host's activity feed next to
			// score_adjustment and crown_payout rather than only in the team's modal.
			return `🍀 ${teamLabel(a.team_id)} rolled ${payload.roll ?? '?'} — +${payload.roll ?? 0} points (now ${payload.new_score ?? '?'})`;
		}
		if (a.event_type === 'penalty_shot') {
			return `🥃 ${teamLabel(a.team_id)} owes a shot`;
		}
		if (a.event_type === 'give_a_shot' && payload) {
			return `🥂 ${teamLabel(a.team_id)} gave ${teamLabel(payload.target_team_id as string | null) ?? '?'} a shot`;
		}
		if (a.event_type === 'shield_block' && payload) {
			return `🛡️ ${teamLabel(a.team_id)} blocked ${teamLabel(payload.source_team_id as string | null) ?? '?'}'s attack`;
		}
		if (a.event_type === 'freeze' && payload) {
			return `🧊 ${teamLabel(a.team_id)} froze ${teamLabel(payload.target_team_id as string | null) ?? '?'}`;
		}
		if (a.event_type === 'time_drain' && payload) {
			return `⏳ ${teamLabel(a.team_id)} drained ${teamLabel(payload.target_team_id as string | null) ?? '?'}'s time`;
		}
		if (a.event_type === 'tap_to_break' && payload) {
			return `🔒 ${teamLabel(a.team_id)} locked ${teamLabel(payload.target_team_id as string | null) ?? '?'}`;
		}
		// De ladderbonus van een beslechte battle, per team gelogd door resolveBattle.
		if (a.event_type === 'battle_award' && payload) {
			const rank = Number(payload.rank ?? 0);
			const awarded = Number(payload.awarded ?? 0);
			return `⚔️ ${teamLabel(a.team_id)} ranked ${ordinal(rank)} (+${awarded})`;
		}
		if (a.event_type === 'challenge_closed') return 'Challenge closed';
		// De host-ingrepen. Elk toont zijn reden, want zonder die reden is een
		// logregel over een puntenverschuiving een uur later niet meer te plaatsen.
		if (a.event_type === 'attempt_reset' && payload) {
			const punten = Number(payload.score_deducted ?? 0);
			const powerups = Number(payload.powerups_revoked ?? 0);
			return (
				`↺ ${teamLabel(a.team_id)} — challenge teruggezet (−${punten}` +
				(powerups > 0 ? `, ${powerups} powerup(s) ingetrokken` : '') +
				`): ${payload.reason ?? ''}`
			);
		}
		if (a.event_type === 'attempt_reset') return 'Attempt reset';
		if (a.event_type === 'host_powerup_granted' && payload) {
			return `🎁 host gaf ${teamLabel(a.team_id)} ${payload.powerup_name ?? 'een powerup'}${
				payload.immediate_use ? ' (ging direct af)' : ''
			}: ${payload.reason ?? ''}`;
		}
		if (a.event_type === 'host_time_granted' && payload) {
			return `⏱ host gaf ${teamLabel(a.team_id)} +${payload.seconds ?? '?'}s: ${payload.reason ?? ''}`;
		}
		return a.event_type.replace(/_/g, ' ');
	}

	function teamLabel(teamId: string | null) {
		if (!teamId) return '';
		return teams.find((t) => t.id === teamId)?.display_name ?? teamId.slice(0, 8);
	}

	function ordinal(n: number): string {
		const s = ['th', 'st', 'nd', 'rd'];
		const v = n % 100;
		return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
	}

	// ── De stand van de server overnemen, bij elke verse load ─────────────────
	// Live-berichten houden het scherm tussendoor bij, maar een iPad die in slaap
	// viel heeft ze gemist. ververs() haalt daarom regelmatig de hele stand op, en
	// die vervangt hier wat er stond. Open vensters blijven open.
	$effect(() => {
		teams = [...data.teams];
		players = [...data.players];
		attempts = [...data.attempts];
		submissions = [...data.submissions];
		activity = [...data.activity];
		teamPowerups = [...data.teamPowerups];
		scoresHidden = data.selectedSet?.scores_hidden ?? false;
		crownHolderTeamId = data.selectedSet?.crown_holder_team_id ?? null;
	});

	let verversTimer: ReturnType<typeof setTimeout> | undefined;
	/** De stand opnieuw ophalen; berichten die vlak na elkaar komen tellen als één. */
	function ververs() {
		if (verversTimer) clearTimeout(verversTimer);
		verversTimer = setTimeout(() => void invalidate('live:spel'), 250);
	}

	// ── Live-kanalen, alleen opnieuw bij een andere set ───────────────────────
	// Via een $derived, want `data` is na elke load een nieuw object: zonder deze
	// stap werden alle kanalen na elke ingreep afgebroken en opnieuw opgezet, en
	// viel alles wat in dat gat gebeurde weg.
	const gekozenSetId = $derived(data.selectedSetId);
	$effect(() => {
		const setId = gekozenSetId;
		const teamIds = untrack(() => data.teams).map((tm) => tm.id);

		openPopover = null;
		selectedTeamId = null;

		if (!setId) return;

		const teamSub = supabaseBrowser
			.channel(`live-teams-${setId}`)
			.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'teams' }, (payload) => {
				teams = teams.map((tm) =>
					tm.id === payload.new.id ? ({ ...tm, ...payload.new } as TeamRow) : tm
				);
			})
			.subscribe();

		const playerSub = supabaseBrowser
			.channel(`live-players-${setId}`)
			.on(
				'postgres_changes',
				{ event: '*', schema: 'public', table: 'players', filter: `set_id=eq.${setId}` },
				(payload) => {
					if (payload.eventType === 'DELETE') {
						players = players.filter((pl) => pl.id !== (payload.old as PlayerRow).id);
					} else {
						const pl = payload.new as PlayerRow;
						const idx = players.findIndex((x) => x.id === pl.id);
						if (idx >= 0) players = [...players.slice(0, idx), pl, ...players.slice(idx + 1)];
						else players = [...players, pl];
					}
				}
			)
			.subscribe();

		const attemptSub = supabaseBrowser
			.channel(`live-attempts-${setId}`)
			.on(
				'postgres_changes',
				{ event: '*', schema: 'public', table: 'challenge_attempts' },
				(payload) => {
					if (payload.eventType === 'DELETE') {
						attempts = attempts.filter((at) => at.id !== (payload.old as AttemptRow).id);
					} else {
						const at = payload.new as AttemptRow;
						const idx = attempts.findIndex((x) => x.id === at.id);
						if (idx >= 0) attempts = [...attempts.slice(0, idx), at, ...attempts.slice(idx + 1)];
						else attempts = [...attempts, at];
					}
				}
			)
			.subscribe();

		const subSub = supabaseBrowser
			.channel(`live-subs-${setId}`)
			.on('postgres_changes', { event: '*', schema: 'public', table: 'submissions' }, (payload) => {
				if (payload.eventType === 'DELETE') {
					// Bij een DELETE stuurt Supabase alleen het id mee.
					const old = payload.old as { id: string };
					submissions = submissions.filter((sub) => sub.id !== old.id);
				} else {
					const sub = payload.new as SubmissionRow;
					const idx = submissions.findIndex(
						(x) => x.challenge_id === sub.challenge_id && x.team_id === sub.team_id
					);
					if (idx >= 0)
						submissions = [...submissions.slice(0, idx), sub, ...submissions.slice(idx + 1)];
					else submissions = [...submissions, sub];
				}
			})
			.subscribe();

		const actSub = supabaseBrowser
			.channel(`live-activity-${setId}`)
			.on(
				'postgres_changes',
				{ event: 'INSERT', schema: 'public', table: 'activity_log' },
				(payload) => {
					const event = payload.new as ActivityLogRow;
					if (!event.team_id || teamIds.includes(event.team_id)) {
						activity = [event, ...activity].slice(0, 30);
					}
				}
			)
			.subscribe();

		// Held/active powerups per team (pills on the team cards).
		const powerupSub = supabaseBrowser
			.channel(`live-powerups-${setId}`)
			.on(
				'postgres_changes',
				{ event: '*', schema: 'public', table: 'team_powerups', filter: `set_id=eq.${setId}` },
				(payload) => {
					if (payload.eventType === 'DELETE') {
						const old = payload.old as { id: string };
						teamPowerups = teamPowerups.filter((tp) => tp.id !== old.id);
						return;
					}
					const row = payload.new as { id: string; team_id: string; status: string };
					// Realtime rows carry raw columns, not the joined powerup_types(...)
					// relation from the initial load — only track membership for
					// held/active status here; drop rows that leave that set.
					const idx = teamPowerups.findIndex((tp) => tp.id === row.id);
					if (!['held', 'active'].includes(row.status)) {
						if (idx >= 0) teamPowerups = teamPowerups.filter((tp) => tp.id !== row.id);
						return;
					}
					if (idx >= 0) {
						teamPowerups = teamPowerups.map((tp) =>
							tp.id === row.id ? { ...tp, status: row.status as TeamPowerupRow['status'] } : tp
						);
					}
					// A freshly-INSERTed/status-changed-into-range row without the joined
					// powerup_types relation would render with a blank icon; refetch just
					// this row (with the relation) instead of patching it in blind.
					if (idx < 0 || !teamPowerups[idx]?.powerup_types) {
						supabaseBrowser
							.from('team_powerups')
							.select('id, team_id, status, powerup_types(id, name, icon)')
							.eq('id', row.id)
							.maybeSingle()
							.then(({ data: fresh }) => {
								if (!fresh) return;
								const row = fresh as unknown as TeamPowerupRow;
								const i = teamPowerups.findIndex((tp) => tp.id === row.id);
								if (i >= 0)
									teamPowerups = [...teamPowerups.slice(0, i), row, ...teamPowerups.slice(i + 1)];
								else teamPowerups = [...teamPowerups, row];
							});
					}
				}
			)
			.subscribe();

		// Crown holder (game_sets.crown_holder_team_id) — live badge on the leader.
		const setSub = supabaseBrowser
			.channel(`live-set-${setId}`)
			.on(
				'postgres_changes',
				{ event: 'UPDATE', schema: 'public', table: 'game_sets', filter: `id=eq.${setId}` },
				(payload) => {
					const row = payload.new as {
						crown_holder_team_id: string | null;
						scores_hidden?: boolean;
					};
					crownHolderTeamId = row.crown_holder_team_id ?? null;
					// (grafted from P3c) keep a second admin device/tab in sync when
					// the host toggles score visibility elsewhere.
					if (typeof row.scores_hidden === 'boolean') scoresHidden = row.scores_hidden;
				}
			)
			.subscribe();

		// Extra tijd, Freeze en Time Drain verschuiven een klok op dit scherm.
		const effectSub = supabaseBrowser
			.channel(`live-effects-${setId}`)
			.on(
				'postgres_changes',
				{ event: 'INSERT', schema: 'public', table: 'team_effects' },
				(payload) => {
					if (teamIds.includes((payload.new as { team_id: string }).team_id)) ververs();
				}
			)
			.subscribe();

		return () => {
			supabaseBrowser.removeChannel(effectSub);
			supabaseBrowser.removeChannel(teamSub);
			supabaseBrowser.removeChannel(playerSub);
			supabaseBrowser.removeChannel(attemptSub);
			supabaseBrowser.removeChannel(subSub);
			supabaseBrowser.removeChannel(actSub);
			supabaseBrowser.removeChannel(powerupSub);
			supabaseBrowser.removeChannel(setSub);
		};
	});

	// ── Polling (clock + auto-submit) — runs once on mount ───────────────────
	onMount(() => {
		const clockIv = setInterval(() => {
			now = Date.now();
		}, 1000);

		const pollIv = setInterval(async () => {
			pollingActive = true;
			try {
				await Promise.all([
					fetch('/api/auto-submit', { method: 'POST' }),
					fetch('/api/player/sweep', { method: 'POST' })
				]);
				lastPolledAt = new Date();
				ververs();
			} catch {
				/* geen verbinding: de volgende ronde probeert het opnieuw */
			}
			pollingActive = false;
		}, 10_000);

		const bijWakker = () => {
			if (document.visibilityState === 'visible') ververs();
		};
		document.addEventListener('visibilitychange', bijWakker);
		window.addEventListener('online', bijWakker);
		window.addEventListener('pageshow', bijWakker);

		return () => {
			document.removeEventListener('visibilitychange', bijWakker);
			window.removeEventListener('online', bijWakker);
			window.removeEventListener('pageshow', bijWakker);
			if (verversTimer) clearTimeout(verversTimer);
			clearInterval(clockIv);
			clearInterval(pollIv);
		};
	});
</script>

<svelte:window onclick={() => (openPopover = null)} />

<div class="p-6">
	<!-- Header -->
	<div class="mb-6 flex items-center justify-between">
		<h1 class="text-2xl font-bold text-white">Game status</h1>
		<div class="flex items-center gap-4">
			<div class="text-xs {pollingActive ? 'text-amber-400' : 'text-zinc-600'}">
				{#if pollingActive}
					Polling…
				{:else if lastPolledAt}
					Polled {fmtTime(lastPolledAt.toISOString())}
				{:else}
					Auto-submit armed
				{/if}
			</div>
			<div class="flex items-center gap-2 text-xs text-green-400">
				<span class="h-2 w-2 animate-pulse rounded-full bg-green-400"></span>
				Live
			</div>
		</div>
	</div>

	{#if data.activeSets.length === 0}
		<!-- Empty state -->
		<div class="flex min-h-[60vh] flex-col items-center justify-center text-center">
			<h2 class="mb-2 text-xl font-bold text-white">No game running</h2>
			<p class="mb-6 text-zinc-400">Activate a set to see live game data here.</p>
			<a
				href="/admin/sets"
				class="rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-amber-300"
			>
				Go to Sets →
			</a>
		</div>
	{:else}
		<!-- Set selector (only shown when multiple active sets with players) -->
		{#if data.activeSets.length > 1}
			<div class="mb-6 flex gap-2 overflow-x-auto pb-1">
				{#each data.activeSets as set}
					<a
						href="?set={set.id}"
						class="flex shrink-0 items-center gap-2 rounded-lg border border-zinc-700 px-4 py-2 text-sm font-medium whitespace-nowrap transition
							{set.id === data.selectedSetId
							? 'bg-zinc-800 text-zinc-100'
							: 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}"
					>
						{set.name}
						<span
							class="rounded-full px-1.5 py-0.5 text-xs
							{set.play_state === 'playing'
								? 'bg-green-500/20 text-green-400'
								: set.play_state === 'recap'
									? 'bg-indigo-500/20 text-indigo-400'
									: 'bg-amber-500/20 text-amber-400'}"
						>
							{set.player_count}p · {set.play_state}
						</span>
					</a>
				{/each}
			</div>
		{:else}
			<!-- Single set: just show heading -->
			<div class="mb-5 flex flex-wrap items-center gap-3">
				<h2 class="text-lg font-bold text-white">{data.selectedSet?.name}</h2>
				<span
					class="rounded-full px-2 py-0.5 text-xs font-semibold
					{data.selectedSet?.play_state === 'playing'
						? 'bg-green-500/20 text-green-400'
						: data.selectedSet?.play_state === 'recap'
							? 'bg-indigo-500/20 text-indigo-400'
							: 'bg-amber-500/20 text-amber-400'}"
				>
					{data.selectedSet?.play_state}
				</span>
				{#if data.selectedSetId}
					<a
						href="/admin/sets/{data.selectedSetId}"
						class="rounded-full border border-zinc-700 px-2.5 py-0.5 text-xs font-medium text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200"
					>
						Set Console →
					</a>
				{/if}
				{#if data.selectedSet}
					<form
						method="POST"
						action="?/toggleScoresHidden"
						use:enhance={() =>
							async ({ update }) => {
								scoresHidden = !scoresHidden;
								await update({ reset: false });
							}}
					>
						<input type="hidden" name="set_id" value={data.selectedSet.id} />
						<button
							type="submit"
							class="rounded-full border px-2 py-0.5 text-xs font-semibold transition-colors
							{scoresHidden
								? 'border-amber-600 bg-amber-900/30 text-amber-400'
								: 'border-zinc-700 text-zinc-400 hover:border-zinc-500'}"
						>
							{scoresHidden ? 'Scores hidden' : 'Hide scores'}
						</button>
					</form>
				{/if}
			</div>
		{/if}

		<!-- Three-panel layout -->
		<div class="grid gap-5 md:grid-cols-3">
			<!-- Panel 1: Teams -->
			<div>
				<h2 class="mb-3 text-xs font-semibold tracking-widest text-zinc-400 uppercase">Teams</h2>
				<div class="space-y-2">
					{#each teams as team (team.id)}
						{@const tp = teamPlayers(team.id)}
						{@const pills = teamPowerupPills(team.id)}
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<div
							role="button"
							tabindex="0"
							onclick={() => (selectedTeamId = team.id)}
							onkeydown={(e) => {
								if (e.key === 'Enter' || e.key === ' ') {
									e.preventDefault();
									selectedTeamId = team.id;
								}
							}}
							class="cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 p-3 transition hover:border-zinc-600"
						>
							<div class="mb-1.5 flex items-center gap-2">
								<div
									class="h-2.5 w-2.5 shrink-0 rounded-full"
									style="background-color: {teamColorHex[team.color] ?? '#666'}"
								></div>
								<span class="truncate text-sm font-semibold text-zinc-200">{team.display_name}</span
								>
								{#if crownHolderTeamId === team.id}
									<Crown size={14} color="#ffe600" fill="#ffe600" />
								{/if}
								<span class="text-xs text-zinc-600">({tp.length})</span>
							</div>
							<!-- Players -->
							{#if tp.length > 0}
								<div class="mb-1.5 flex flex-wrap gap-1.5">
									{#each tp as p}
										<div class="flex items-center gap-1 text-xs text-zinc-400">
											{#if p.photo_url}
												<img
													src={p.photo_url}
													alt={p.display_name}
													class="h-5 w-5 rounded-full object-cover"
												/>
											{:else}
												<div
													class="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-700 text-[9px] font-bold text-zinc-400"
												>
													{p.display_name.charAt(0).toUpperCase()}
												</div>
											{/if}
											<span>{p.display_name}</span>
										</div>
									{/each}
								</div>
							{:else}
								<p class="mb-1.5 text-xs text-zinc-700">No players</p>
							{/if}
							<!-- Held/active powerups -->
							{#if pills.length > 0}
								<div class="flex flex-wrap gap-1">
									{#each pills as p (p.id)}
										<span
											class="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-800 text-xs"
											title="{p.powerup_types?.name ?? 'Powerup'} ({p.status})"
										>
											{p.powerup_types?.icon ?? '?'}
										</span>
									{/each}
								</div>
							{/if}

							<!--
								De ingang naar de vier ingrepen. Een eigen knop en niet de kaart
								zelf: de kaart opent de antwoord-inspectie, en die twee mogen
								niet met één vinger door elkaar te halen zijn. stopPropagation
								houdt de kaartklik eronder tegen.
							-->
							<button
								type="button"
								onclick={(e) => {
									e.stopPropagation();
									hostToolsTeamId = team.id;
								}}
								class="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 py-2 text-xs font-semibold text-zinc-300 transition hover:border-zinc-500 hover:text-white"
							>
								Ingrijpen
							</button>
						</div>
					{/each}
				</div>
			</div>

			<!-- Panel 2: Challenge progress (compact rows) -->
			<div>
				<h2 class="mb-3 text-xs font-semibold tracking-widest text-zinc-400 uppercase">
					Challenges ({data.challenges.length})
				</h2>
				{#if data.challenges.length === 0}
					<div
						class="rounded-xl border border-zinc-800 bg-zinc-900 p-4 text-center text-sm text-zinc-600"
					>
						No challenges in this set.
					</div>
				{:else}
					<div class="space-y-1">
						{#each data.challenges as challenge (challenge.id)}
							<div
								class="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2"
							>
								<!-- Left: name + badge -->
								<div class="min-w-0 flex-1">
									<div class="flex min-w-0 items-center gap-1.5">
										<span class="truncate text-sm leading-tight text-zinc-200"
											>{challenge.title}</span
										>
										<span class="shrink-0 rounded bg-zinc-800 px-1 py-0.5 text-[10px] text-zinc-500"
											>{challenge.variant}</span
										>
									</div>
									{#if challenge.status !== 'active'}
										<span class="text-[10px] text-zinc-600">{challenge.status}</span>
									{/if}
									{#if data.battleStatus[challenge.id]}
										{@const bs = data.battleStatus[challenge.id]}
										<div class="mt-1 flex items-center gap-1.5">
											<span class="text-[10px] font-semibold text-amber-400">⚔️ Battle</span>
											{#if bs.resolved}
												<span class="text-[10px] text-green-500">Resolved</span>
											{:else if !bs.hasSubmission}
												<span class="text-[10px] text-zinc-600">No submissions yet</span>
											{:else}
												<form
													method="POST"
													action="?/resolveBattleNow"
													use:enhance={() => {
														return async ({ update }) => update();
													}}
												>
													<input type="hidden" name="set_id" value={data.selectedSetId} />
													<input type="hidden" name="challenge_id" value={challenge.id} />
													<button
														type="submit"
														onclick={(e) => {
															if (bs.outstandingTeamIds.length > 0) {
																const names = bs.outstandingTeamIds
																	.map((id) => teamLabel(id))
																	.join(', ');
																if (
																	!confirm(
																		`Resolve battle with ${bs.outstandingTeamIds.length} team(s) still outstanding (${names})? They'll rank last.`
																	)
																) {
																	e.preventDefault();
																}
															}
														}}
														class="rounded bg-amber-950 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400 hover:bg-amber-900"
													>
														Resolve now{bs.outstandingTeamIds.length > 0
															? ` (${bs.outstandingTeamIds.length} outstanding)`
															: ''}
													</button>
												</form>
											{/if}
										</div>
									{/if}
								</div>

								<!-- Right: team status dots -->
								<div class="flex shrink-0 items-center gap-1">
									{#each teams as team}
										{@const cell = cellStatus(challenge.id, team.id, now)}
										{@const popKey = `${challenge.id}-${team.id}`}
										<div class="relative">
											<button
												type="button"
												onclick={(e) => {
													e.stopPropagation();
													openPopover = openPopover === popKey ? null : popKey;
												}}
												class="relative flex h-6 w-6 items-center justify-center rounded-full transition-transform hover:scale-110 focus:outline-none
													{cell.phase === 'none' ? 'opacity-20' : ''}
													{cell.phase === 'expired' ? 'opacity-50' : ''}"
												style="background-color: {teamColorHex[team.color] ?? '#666'}"
												title="{team.display_name}: {cell.label}"
											>
												{#if cell.phase === 'active'}
													<!-- Pulsing ring for in-progress -->
													<span
														class="absolute -inset-0.5 animate-ping rounded-full opacity-30"
														style="background-color: {teamColorHex[team.color] ?? '#666'}"
													></span>
												{/if}
												{#if cell.phase === 'done'}
													<span class="relative z-10 text-[9px] font-black text-white/80">✓</span>
												{:else if cell.phase === 'expired'}
													<span class="relative z-10 text-[9px] font-black text-white/80">✕</span>
												{/if}
											</button>

											<!-- Popover -->
											{#if openPopover === popKey}
												<div
													class="absolute bottom-full left-1/2 z-30 mb-2 w-44 -translate-x-1/2 rounded-xl border border-zinc-700 bg-zinc-900 p-3 shadow-2xl"
												>
													<div class="mb-1 flex items-center gap-1.5">
														<div
															class="h-2 w-2 rounded-full"
															style="background-color: {teamColorHex[team.color] ?? '#666'}"
														></div>
														<span class="text-xs font-bold text-zinc-200">{team.display_name}</span>
													</div>
													<div class="mb-2 text-xs {cell.color}">{cell.label}</div>
													<!--
														Was een directe "Force reset" met een browser-confirm en zonder
														reden. Die knop is vervangen door de ingang naar de sheet: daar
														staat het redenveld, de bevestigingsstap, en de uitgeschreven
														lijst van wat er wel en niet wordt teruggedraaid.
													-->
													<button
														type="button"
														onclick={() => {
															openPopover = null;
															hostToolsTeamId = team.id;
														}}
														class="w-full rounded-lg bg-zinc-800 px-2 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
													>
														Ingrijpen…
													</button>
												</div>
											{/if}
										</div>
									{/each}
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</div>

			<!-- Panel 3: Leaderboard -->
			<div>
				<h2 class="mb-3 text-xs font-semibold tracking-widest text-zinc-400 uppercase">
					Leaderboard
				</h2>
				<div class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
					{#each sortedByScore as team, i (team.id)}
						<div class="flex items-center gap-3 border-b border-zinc-800 px-4 py-3 last:border-0">
							<span class="w-5 text-center text-sm font-black text-zinc-500">
								{livePlaceLabel(team.score, i + 1, '#')}
							</span>
							<div
								class="h-2.5 w-2.5 shrink-0 rounded-full"
								style="background-color: {teamColorHex[team.color] ?? '#666'}"
							></div>
							<span class="flex-1 truncate text-sm text-zinc-200">{team.display_name}</span>
							{#if crownHolderTeamId === team.id}
								<Crown size={14} style="color: #ffe600;" />
							{/if}
							<span class="text-xl font-black text-white tabular-nums">{team.score}</span>
						</div>
					{/each}
				</div>
			</div>
		</div>

		<!-- Activity ticker -->
		<div class="mt-6">
			<h2 class="mb-3 text-xs font-semibold tracking-widest text-zinc-400 uppercase">Activity</h2>
			<div class="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
				{#if activity.length === 0}
					<p class="py-4 text-center text-sm text-zinc-600">No activity yet.</p>
				{:else}
					<div class="max-h-48 space-y-2 overflow-y-auto">
						{#each activity as a (a.id)}
							<div class="border-b border-zinc-800 pb-2 text-xs last:border-0">
								<div class="flex items-center justify-between gap-2">
									<span class="text-zinc-300">{activityLabel(a)}</span>
									<span class="shrink-0 text-zinc-600">{fmtTime(a.created_at)}</span>
								</div>
								{#if a.team_id}
									<span class="text-zinc-500">{teamLabel(a.team_id)}</span>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</div>

		<!--
			Ingrijpen — de vier host-ingrepen voor één team. De sheet krijgt de
			lopende en de terugzetbare challenges uit dezelfde realtime-arrays waar
			de panelen hierboven op draaien.
		-->
		{#if hostToolsTeam}
			<HostToolsSheet
				team={hostToolsTeam}
				setId={data.selectedSetId}
				teamColor={teamColorHex[hostToolsTeam.color] ?? '#666'}
				runningChallenge={lopendeChallenge(hostToolsTeam.id)}
				resettableChallenges={terugzetbareChallenges(hostToolsTeam.id)}
				powerupTypes={data.powerupTypes}
				onclose={() => (hostToolsTeamId = null)}
				ondone={toonMelding}
			/>
		{/if}

		<!-- Bevestiging na een ingreep. Blijft 6 seconden staan: lang genoeg om te
		     lezen wat er gebeurd is, kort genoeg om niet in de weg te zitten. -->
		{#if hostToolsMelding}
			<div class="fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
				<div
					class="max-w-md rounded-xl border border-green-800 bg-green-950 px-4 py-3 text-sm font-medium text-green-200 shadow-2xl"
				>
					{hostToolsMelding}
				</div>
			</div>
		{/if}

		<!-- Team detail: per-challenge answers + breakdown -->
		{#if selectedTeam}
			<Modal title={selectedTeam.display_name} onclose={() => (selectedTeamId = null)}>
				<div class="space-y-3">
					{#each data.challenges as challenge (challenge.id)}
						{@const sub = getSubmission(challenge.id, selectedTeam.id)}
						<div class="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
							<div class="mb-2 flex items-center justify-between gap-2">
								<div class="flex min-w-0 items-center gap-1.5">
									<span class="truncate text-sm font-semibold text-zinc-200">{challenge.title}</span
									>
									<span class="shrink-0 rounded bg-zinc-800 px-1 py-0.5 text-[10px] text-zinc-500"
										>{challenge.variant}</span
									>
								</div>
								{#if sub}
									<span class="shrink-0 text-sm font-black text-white tabular-nums"
										>{sub.score ?? 0}</span
									>
								{/if}
							</div>

							{#if !sub}
								<p class="text-xs text-zinc-600">— not played</p>
							{:else}
								{@const parsed = parseAnswers(sub.answers)}
								{#if parsed.tabs.length === 0}
									<p class="text-xs text-zinc-600">No answers recorded.</p>
								{:else}
									<div class="space-y-2">
										{#each parsed.tabs as tab (tab.tabPosition)}
											{#each tab.slots as slot (slot.slotIndex)}
												<div class="flex flex-wrap gap-x-4 gap-y-1">
													{#if tab.slots.length > 1 || parsed.tabs.length > 1}
														<span class="w-full text-[10px] tracking-wide text-zinc-600 uppercase"
															>Track {tab.tabPosition}{tab.slots.length > 1
																? `.${slot.slotIndex + 1}`
																: ''}</span
														>
													{/if}
													{#each Object.entries(slot.fieldValues) as [field, value]}
														<div class="text-xs">
															<span class="text-zinc-500">{fieldLabel(field)}:</span>
															<span class="text-zinc-200">{value}</span>
															<span class="text-zinc-600">({slot.scored[field] ?? 0} pts)</span>
														</div>
													{/each}
												</div>
											{/each}
										{/each}
									</div>
								{/if}

								{#if parsed.breakdown}
									<div
										class="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-zinc-800 pt-2 text-[11px] text-zinc-500"
									>
										{#each Object.entries(parsed.breakdown) as [key, value]}
											<span
												>{BREAKDOWN_LABELS[key as keyof ScoreBreakdown] ?? key}
												{breakdownValue(key, value)}</span
											>
										{/each}
									</div>
								{/if}
							{/if}
						</div>
					{/each}
				</div>
			</Modal>
		{/if}
	{/if}
</div>
