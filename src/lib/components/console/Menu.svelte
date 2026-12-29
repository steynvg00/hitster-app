<script lang="ts">
	// Het zwevende eiland: iconen op het toestel van de host, namen erbij als je het uitklapt. Op een telefoon
	// staat hetzelfde menu onderin het scherm, met de terugknop er los boven.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { MENU, PROFIEL, actieveKnop, terugVan } from '$lib/console/nav';
	import type { HostProfiel } from '$lib/server/host-profiel';
	import Avatar from './Avatar.svelte';
	import Icoon from './Icoon.svelte';
	import Logo from './Logo.svelte';

	interface Props {
		profiel: HostProfiel;
		/** Er is een spel bezig: groen stipje bij Play. */
		loopt: boolean;
		open: boolean;
	}
	let { profiel, loopt, open = $bindable() }: Props = $props();

	const KEY = 'mixup_menu_open';
	onMount(() => {
		open = localStorage.getItem(KEY) === '1';
	});
	function klap() {
		open = !open;
		localStorage.setItem(KEY, open ? '1' : '0');
	}

	const actief = $derived(actieveKnop(page.url.pathname));
	const terug = $derived(terugVan(page.url.pathname));
	const plek = $derived(
		actief === PROFIEL ? MENU.length : MENU.findIndex((m) => m.href === actief)
	);

	// de iconen naast de muis groeien een beetje mee
	let balk: HTMLElement;
	function groei(e: PointerEvent) {
		if (e.pointerType !== 'mouse' || open) return;
		for (const k of balk.querySelectorAll<HTMLElement>('.mkn')) {
			const r = k.getBoundingClientRect();
			const d = Math.abs(e.clientY - r.top - r.height / 2) / r.height;
			k.style.setProperty('--m', Math.max(0, 1 - d / 2.4).toFixed(3));
		}
	}
	function krimp() {
		for (const k of balk.querySelectorAll<HTMLElement>('.mkn')) k.style.removeProperty('--m');
	}
</script>

<div class="ei" class:op={open} style:--n={plek} style:--pn={MENU.length}>
	<a class="logo" href="/admin" aria-label="M!XUP, naar Start"><Logo /></a>
	<nav aria-label="Menu" bind:this={balk} onpointermove={groei} onpointerleave={krimp}>
		<span class="ind"></span>
		{#each MENU as m (m.href)}
			<a
				class="mkn"
				class:on={m.href === actief}
				href={m.href}
				aria-label={m.label}
				aria-current={m.href === actief ? 'page' : undefined}
			>
				<span class="mic">
					<Icoon naam={m.icoon} />
					{#if loopt && m.href === '/admin/play'}<em></em>{/if}
				</span>
				<span class="mt">{m.label}</span>
			</a>
		{/each}
		<a
			class="mkn mpr"
			class:on={actief === PROFIEL}
			href={PROFIEL}
			aria-label="Profiel"
			aria-current={actief === PROFIEL ? 'page' : undefined}
		>
			<span class="mic"><Avatar sleutel={profiel.avatar} /></span>
			<span class="mt">{profiel.naam}</span>
		</a>
		<button
			type="button"
			class="mkn muit"
			onclick={klap}
			aria-expanded={open}
			aria-label={open ? 'Inklappen' : 'Uitklappen'}
		>
			<span class="mic"><Icoon naam="right" /></span>
			<span class="mt">{open ? 'Inklappen' : 'Uitklappen'}</span>
		</button>
	</nav>
	{#if terug}
		<a class="mterug" href={terug.href} aria-label="Terug naar {terug.label}">
			<Icoon naam="left" />
			<span><i>Terug naar</i> {terug.label}</span>
		</a>
	{/if}
</div>

<style>
	.ei {
		--l: 14px;
		--o: 204px;
		--stap: 60px;
		--vlakhoog: calc(var(--pn) * var(--stap) + 136px);
		position: relative;
		height: 100%;
		padding: 86px 0 0 var(--l);
	}
	/* het vlak achter de iconen: alleen dit groeit bij uitklappen */
	.ei::before {
		content: '';
		position: absolute;
		left: var(--l);
		top: 86px;
		width: 72px;
		height: var(--vlakhoog);
		border-radius: 28px;
		background: linear-gradient(180deg, #352a70, #241c50);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.28),
			inset 0 0 0 1px rgba(229, 242, 255, 0.09),
			var(--shadow-con-2);
		transition:
			width 0.34s var(--ease-con),
			top 0.34s var(--ease-con),
			height 0.34s var(--ease-con);
	}
	.logo {
		position: absolute;
		left: 0;
		top: 18px;
		width: 138px;
		transform: translateX(calc(var(--l) + 36px - 69px)) scale(0.6);
		transition: transform 0.34s var(--ease-con);
	}
	nav {
		position: relative;
		display: flex;
		flex-direction: column;
		width: 72px;
		padding: 10px 8px;
		gap: 4px;
		transition: width 0.34s var(--ease-con);
	}
	.ind {
		position: absolute;
		top: 10px;
		left: 8px;
		right: 8px;
		height: 56px;
		border-radius: 19px;
		background: var(--acc);
		transform: translateY(calc(var(--n) * var(--stap)));
		transition: transform 0.42s cubic-bezier(0.3, 1.3, 0.4, 1);
	}
	.mkn {
		--m: 0;
		position: relative;
		display: flex;
		align-items: center;
		height: 56px;
		border-radius: 19px;
		color: #c3cbe9;
		font-weight: 500;
		text-align: left;
		cursor: pointer;
		transition: color 0.18s;
		-webkit-tap-highlight-color: transparent;
	}
	.mkn.on {
		color: var(--color-con-on-accent);
	}
	.mic {
		position: relative;
		display: grid;
		flex: none;
		place-items: center;
		width: 56px;
		height: 56px;
		transform: scale(calc(1 + var(--m) * 0.42));
		transition: transform 0.16s ease-out;
	}
	.mic em {
		position: absolute;
		right: 10px;
		top: 12px;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--color-con-ok);
		box-shadow: 0 0 0 2px #17123a;
	}
	.mt {
		position: absolute;
		left: 70px;
		z-index: 1;
		padding: 8px 13px;
		border-radius: 11px;
		background: #e5f2ff;
		color: #17123a;
		font-size: 14.5px;
		white-space: nowrap;
		opacity: 0;
		translate: -6px 0;
		pointer-events: none;
		transition:
			opacity 0.15s,
			translate 0.2s var(--ease-con);
	}
	.mkn:focus-visible .mt {
		opacity: 1;
		translate: 0 0;
	}
	.muit {
		color: var(--color-con-muted);
	}
	.muit .mic {
		transition: rotate 0.34s var(--ease-con);
	}
	.op .muit .mic {
		rotate: 180deg;
	}
	.mterug {
		position: absolute;
		left: var(--l);
		top: calc(86px + var(--vlakhoog) + 12px);
		display: grid;
		place-items: center;
		width: 72px;
		height: 52px;
		border-radius: 20px;
		color: #fff;
		background: linear-gradient(180deg, #43368a, #33286f);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.28),
			var(--shadow-con-2);
		animation: tin 0.28s var(--ease-con);
		transition: transform 0.16s ease-out;
	}
	.mterug i {
		font-style: normal;
	}
	.mterug:active {
		transform: scale(0.95);
	}
	.mterug span {
		position: absolute;
		left: 80px;
		padding: 8px 13px;
		border-radius: 11px;
		background: #e5f2ff;
		color: #17123a;
		font-size: 14.5px;
		white-space: nowrap;
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.15s;
	}
	.mterug:focus-visible span {
		opacity: 1;
	}
	@keyframes tin {
		from {
			opacity: 0;
			translate: 0 -10px;
		}
	}
	@media (hover: hover) and (pointer: fine) {
		.mkn:not(.on):hover {
			color: #fff;
		}
		.mkn:hover .mt {
			opacity: 1;
			translate: 0 0;
		}
		.mterug:hover {
			background: #4d3f9c;
		}
		.mterug:hover span {
			opacity: 1;
		}
	}

	/* uitgeklapt: de hele hoogte, met namen */
	@media (min-width: 641px) {
		.op::before {
			top: 12px;
			width: var(--o);
			height: calc(100% - 24px);
		}
		.op .logo {
			transform: translateX(calc(var(--l) + var(--o) / 2 - 69px));
		}
		.op nav {
			width: var(--o);
		}
		.op .mic {
			transform: none;
		}
		.op .mt,
		.op .mkn:hover .mt {
			left: 56px;
			right: 8px;
			overflow: hidden;
			padding: 0;
			background: none;
			color: inherit;
			font-size: 15px;
			text-overflow: ellipsis;
			opacity: 1;
			translate: 0 0;
		}
		.op .mterug {
			display: flex;
			align-items: center;
			gap: 10px;
			width: calc(var(--o) - 16px);
			margin-left: 8px;
			padding: 0 12px;
		}
		.op .mterug i {
			display: none;
		}
		.op .mterug span {
			position: static;
			overflow: hidden;
			padding: 0;
			background: none;
			color: inherit;
			text-overflow: ellipsis;
			opacity: 1;
		}
	}
	@media (min-width: 641px) and (max-height: 670px) {
		.ei {
			--stap: 46px;
			--vlakhoog: calc(var(--pn) * var(--stap) + 108px);
			padding-top: 66px;
		}
		.ei:not(.op)::before {
			top: 66px;
		}
		.logo {
			top: 8px;
		}
		.mkn,
		.mic,
		.ind {
			height: 42px;
		}
		.mterug {
			top: calc(66px + var(--vlakhoog) + 8px);
			height: 44px;
		}
	}

	/* telefoon: een balk onderin */
	@media (max-width: 640px) {
		.ei {
			--l: 0px;
			height: auto;
			padding: 4px 12px max(10px, env(safe-area-inset-bottom));
		}
		.ei::before {
			inset: 4px 12px max(10px, env(safe-area-inset-bottom));
			width: auto;
			height: auto;
			transition: none;
		}
		.logo,
		.mt,
		.muit {
			display: none;
		}
		nav {
			display: grid;
			grid-template-columns: repeat(calc(var(--pn) + 1), 1fr);
			gap: 0;
			width: auto;
			padding: 4px;
		}
		.ind {
			left: 4px;
			right: auto;
			top: 4px;
			width: calc((100% - 8px) / (var(--pn) + 1));
			height: 54px;
			transform: translateX(calc(var(--n) * 100%));
		}
		.mkn {
			justify-content: center;
			height: 54px;
		}
		.mic {
			width: auto;
			height: auto;
			transform: none;
		}
		.mic em {
			right: -5px;
			top: -4px;
		}
		.mpr .mic {
			scale: 0.86;
		}
		.mterug {
			left: 12px;
			top: -56px;
			width: 52px;
			border-radius: 50%;
		}
		.mterug span {
			display: none;
		}
	}
	:global(.con.rustig) :is(.ei, .ei *) {
		transition: none;
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.ei::before,
		.ind,
		.logo,
		nav,
		.mic,
		.mterug {
			transition: none;
			animation: none;
		}
	}
</style>
