<script lang="ts">
	// Venster over de pagina; op een telefoon schuift het van onderen in beeld.
	import type { Snippet } from 'svelte';
	import type { Bewaar } from '$lib/console/bewaar.svelte';
	import Icoon from './Icoon.svelte';
	interface Props {
		titel: string;
		sluit: () => void;
		breed?: boolean;
		/** Laat bovenin zien of het bewaren lukt. */
		bewaar?: Bewaar;
		children: Snippet;
	}
	let { titel, sluit, breed = false, bewaar, children }: Props = $props();
	let venster: HTMLDialogElement;

	$effect(() => {
		venster.showModal();
		const { overflow } = document.documentElement.style;
		document.documentElement.style.overflow = 'hidden';
		return () => {
			document.documentElement.style.overflow = overflow;
		};
	});
</script>

<dialog
	bind:this={venster}
	class:breed
	aria-label={titel}
	onclose={sluit}
	onclick={(e) => e.target === venster && venster.close()}
>
	<div class="in">
		<header>
			<h2>{titel}</h2>
			{#if bewaar}
				<span class="stand" role="status">
					{bewaar.bezig ? 'Bewaren…' : bewaar.gelukt ? 'Bewaard' : ''}
				</span>
			{/if}
			<button type="button" class="dicht" aria-label="Sluiten" onclick={() => venster.close()}>
				<Icoon naam="x" maat={22} />
			</button>
		</header>
		<div class="lijf">
			{#if bewaar?.fout}
				<p class="con-fout" role="alert">
					{bewaar.fout}
					{#if bewaar.link}<a href={bewaar.link}>Bekijk die tag</a>{/if}
				</p>
			{/if}
			{@render children()}
		</div>
	</div>
</dialog>

<style>
	dialog {
		width: min(640px, calc(100vw - 32px));
		max-height: min(860px, calc(100dvh - 48px));
		margin: auto;
		padding: 0;
		overflow: hidden;
		border-radius: 24px;
		background: linear-gradient(180deg, var(--color-con-card-top), var(--color-con-card));
		color: var(--color-con-text);
		box-shadow:
			var(--shadow-con-2),
			0 0 0 1px var(--color-con-line);
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
		animation: open 0.3s var(--ease-con);
	}
	dialog.breed {
		width: min(860px, calc(100vw - 32px));
	}
	dialog::backdrop {
		background: rgba(8, 5, 28, 0.66);
		animation: donker 0.24s ease;
	}
	.in {
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
	}
	header {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 18px 18px 14px 26px;
	}
	header h2 {
		flex: 1;
		margin: 0;
		min-width: 0;
		font: 800 27px/1.05 var(--font-display);
	}
	.stand {
		color: var(--color-con-ok);
		font-size: 14.5px;
		font-weight: 600;
	}
	.dicht {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		cursor: pointer;
	}
	.dicht:hover {
		background: var(--color-con-raised);
	}
	.lijf {
		position: relative;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0 26px 26px;
	}
	.con-fout a {
		text-decoration: underline;
	}
	.lijf :global(h3) {
		margin: 26px 0 10px;
		font: 800 20px/1.1 var(--font-display);
	}
	@keyframes open {
		from {
			opacity: 0;
			transform: translateY(18px) scale(0.985);
		}
	}
	@keyframes donker {
		from {
			opacity: 0;
		}
	}
	@media (max-width: 640px) {
		dialog,
		dialog.breed {
			width: 100%;
			max-width: none;
			max-height: calc(100dvh - 40px);
			margin: auto 0 0;
			border-radius: 24px 24px 0 0;
		}
		header {
			padding-left: 20px;
		}
		.lijf {
			padding: 0 20px calc(24px + env(safe-area-inset-bottom));
		}
		@keyframes open {
			from {
				transform: translateY(60%);
				opacity: 0.4;
			}
		}
	}
	@media (prefers-reduced-motion: reduce) {
		dialog[open],
		dialog::backdrop {
			animation: none;
		}
	}
</style>
