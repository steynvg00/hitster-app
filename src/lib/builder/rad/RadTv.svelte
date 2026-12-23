<script lang="ts">
	/**
	 * Game builder · het rad op de TV (1920×1080). Speelt een draai af met
	 * exact de hoeken en duur uit de draai (zelfde afspeler als de iPad) en
	 * toont daarna de uitslag groot, met de teamnaam.
	 *
	 * Een TV die later aanhaakt (herladen), springt naar waar de draai nu is;
	 * is hij al klaar, dan staat de uitslag er meteen.
	 */
	import Wheel from './Wheel.svelte';
	import SpinOutcome from './SpinOutcome.svelte';
	import { playSpin, type PlayHandle } from './player';
	import type { RadConfig, Spin } from './types';

	let {
		spin,
		wheel,
		elapsedMs = 0
	}: {
		spin: Spin;
		wheel: RadConfig;
		/** hoe lang de draai al bezig is als de TV hem binnenkrijgt */
		elapsedMs?: number;
	} = $props();

	let angle = $state(0);
	let done = $state(false);

	const segment = $derived(wheel.segments.find((s) => s.id === spin.segmentId) ?? null);

	$effect(() => {
		const s = spin;
		const late = elapsedMs;
		done = false;
		let h: PlayHandle | null = null;
		if (late >= s.durationMs) {
			angle = s.endAngle;
			done = true;
		} else {
			h = playSpin(
				s,
				(a) => (angle = a),
				() => (done = true),
				{ elapsedMs: Math.max(0, late) }
			);
		}
		return () => h?.stop();
	});
</script>

<section class="tv">
	<div class="tv__wheel">
		<Wheel config={wheel} {angle} size="100%" />
	</div>
	<div class="tv__side">
		<p class="tv__kind">{wheel.name}</p>
		{#if done && segment}
			<SpinOutcome {segment} team={spin.teamLabel} big />
		{:else}
			<h2 class="tv__wait">{spin.teamLabel ?? 'Een team'} draait…</h2>
		{/if}
	</div>
</section>

<style>
	.tv {
		width: 1920px;
		height: 1080px;
		display: grid;
		grid-template-columns: 940px 1fr;
		align-items: center;
		gap: 60px;
		padding: 70px 90px;
		box-sizing: border-box;
		background: var(--b-bg) var(--b-bg-image-landscape) center / cover no-repeat;
		color: var(--b-text);
		font-family: var(--b-font-body);
	}
	.tv__wheel {
		width: 900px;
		height: 900px;
		filter: drop-shadow(0 30px 50px rgba(0, 0, 0, 0.65));
	}
	.tv__side {
		display: flex;
		flex-direction: column;
		gap: 28px;
	}
	.tv__kind {
		margin: 0;
		font: 700 34px/1 var(--b-font-heading);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--b-accent);
		text-shadow: 0 3px 10px rgba(0, 0, 0, 0.7);
	}
	.tv__wait {
		margin: 0;
		font: 800 72px/1.1 var(--b-font-heading);
		text-shadow: 0 4px 14px rgba(0, 0, 0, 0.75);
	}
</style>
