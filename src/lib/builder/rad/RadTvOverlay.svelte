<script lang="ts">
	/**
	 * De TV hoort een nieuwe draai (realtime INSERT op builder_spins) en legt het
	 * rad over het bord heen: dezelfde animatie als op de iPad, daarna de
	 * uitslag groot. Na `holdMs` verdwijnt het rad weer.
	 */
	import { onMount } from 'svelte';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import ThemeRoot from '../ThemeRoot.svelte';
	import RadTv from './RadTv.svelte';
	import { toClientSpin, type SpinRowLike } from './rows';
	import type { RadConfig, Spin } from './types';
	import type { Theme } from '../theme';

	let {
		gameId,
		raderen,
		theme,
		initial = null,
		holdMs = 9000
	}: {
		gameId: string | null;
		raderen: Record<string, RadConfig>;
		theme: Theme;
		/** laatste draai bij het laden van de pagina */
		initial?: Spin | null;
		holdMs?: number;
	} = $props();

	let spin = $state<Spin | null>(null);
	let elapsed = $state(0);
	let scale = $state(1);
	let hideTimer: ReturnType<typeof setTimeout> | undefined;

	function show(s: Spin, elapsedMs: number) {
		if (!raderen[s.wheelId]) return;
		const left = s.durationMs + holdMs - elapsedMs;
		if (left <= 0) return;
		spin = s;
		elapsed = elapsedMs;
		clearTimeout(hideTimer);
		hideTimer = setTimeout(() => (spin = null), left);
	}

	function fit() {
		scale = Math.min(innerWidth / 1920, innerHeight / 1080);
	}

	onMount(() => {
		fit();
		addEventListener('resize', fit);
		if (initial) show(initial, Math.max(0, Date.now() - Date.parse(initial.startedAt)));
		const channel = supabaseBrowser
			.channel(`builder-spins-${gameId ?? 'all'}`)
			.on(
				'postgres_changes',
				{
					event: 'INSERT',
					schema: 'public',
					table: 'builder_spins',
					...(gameId ? { filter: `game_id=eq.${gameId}` } : {})
				},
				(p) => show(toClientSpin(p.new as SpinRowLike), 0)
			)
			.subscribe();
		return () => {
			removeEventListener('resize', fit);
			clearTimeout(hideTimer);
			supabaseBrowser.removeChannel(channel);
		};
	});
</script>

{#if spin && raderen[spin.wheelId]}
	<div class="overlay" aria-live="polite">
		<ThemeRoot {theme} fill={false}>
			<div class="stage" style:transform="translate(-50%, -50%) scale({scale})">
				{#key spin.id}
					<RadTv {spin} wheel={raderen[spin.wheelId]} elapsedMs={elapsed} />
				{/key}
			</div>
		</ThemeRoot>
	</div>
{/if}

<style>
	.overlay {
		position: fixed;
		inset: 0;
		z-index: 50;
		background: #000;
		animation: fade 300ms ease-out;
	}
	.stage {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1920px;
		height: 1080px;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
</style>
