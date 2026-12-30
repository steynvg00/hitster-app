<script lang="ts">
	import { themeStore, type ThemeName } from '$lib/stores/theme.svelte';
	import { onMount } from 'svelte';
	import { KNAL_COOKIE } from '$lib/inlog3d/roulatie';
	import { rustig } from '$lib/console/rustig.svelte';
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';
	import { Bewaar } from '$lib/console/bewaar.svelte';
	import { soortNaam } from '$lib/console/challenge-soorten';
	import Icoon from '$lib/components/console/Icoon.svelte';
	import Paneel from '$lib/components/console/Paneel.svelte';
	import SoortLogo from '$lib/components/console/SoortLogo.svelte';

	let { data }: { data: PageData } = $props();

	onMount(() => themeStore.init());

	let toastVisible = $state(false);
	let toastTimeout: ReturnType<typeof setTimeout>;

	function apply(name: ThemeName) {
		themeStore.set(name);
		clearTimeout(toastTimeout);
		toastVisible = true;
		toastTimeout = setTimeout(() => (toastVisible = false), 2000);
	}

	const themes: { name: ThemeName; label: string; description: string; preview: string }[] = [
		{
			name: 'classic',
			label: 'Classic',
			description: 'Clean utilitarian. No effects.',
			preview: 'bg-zinc-900 border-zinc-700'
		},
		{
			name: 'tactical',
			label: 'Tactical Console',
			description: 'Clean angular UI, dot-grid background, clipped tile corners.',
			preview: 'bg-[#050810] border-[rgba(55,75,130,0.6)]'
		},
		{
			name: 'led_stage',
			label: 'LED Stage Wall',
			description: 'Shifting UV/ice gradient mesh with neon-pulsing tile borders.',
			preview: 'bg-[#030008] border-[rgba(80,50,220,0.6)]'
		},
		{
			name: 'sound_reactive',
			label: 'Sound Reactive',
			description: 'Animated EQ bars at the bottom, green beats on every tile.',
			preview: 'bg-[#060a10] border-[rgba(0,220,100,0.4)]'
		},
		{
			name: 'max_defqon',
			label: 'Maximum Defqon',
			description: 'Rotating UV gradient, laser sweep, particles, maximum glow.',
			preview: 'bg-[#0a0018] border-[rgba(160,60,255,0.6)]'
		},
		{
			name: 'mainstage',
			label: 'Mainstage',
			description: 'Festival stage depth — truss, light cones, smoke haze, particles.',
			preview: 'bg-[#0a0e1a] border-[rgba(60,80,140,0.5)]'
		},
		{
			name: 'showtime',
			label: 'Showtime',
			description: 'Illustrated stage backdrop with cycling LED glow, flames, confetti.',
			preview: 'bg-[#0a0a0a] border-[rgba(220,38,38,0.5)]'
		}
	];

	const VELD: Record<string, string> = {
		artist: 'Artiest',
		title: 'Titel',
		year: 'Jaar',
		label: 'Label',
		festival: 'Festival',
		grouping: 'Groepering'
	};
	const punten = new Bewaar();
	const toegang = new Bewaar();
	let mail = $state('');
	let themas = $state(false);

	function speelOpening() {
		document.cookie = `${KNAL_COOKIE}=1; path=/; max-age=60; samesite=lax`;
		location.href = '/admin';
	}
</script>

<svelte:head><title>Instellingen | M!XUP</title></svelte:head>

<div class="con-pg smal">
	<h1 class="sr-only">Instellingen</h1>
	<h2>Uiterlijk</h2>
	<div class="con-regel">
		<div>
			<strong id="rustig-naam">Minder beweging</strong>
			<span class="con-sub">Achtergronden en menu staan dan stil, en je slaat de opening over</span>
		</div>
		<button
			type="button"
			class="schakel"
			role="switch"
			aria-checked={rustig.aan}
			aria-labelledby="rustig-naam"
			onclick={() => rustig.zet(!rustig.aan)}
		></button>
	</div>
	<div class="con-regel">
		<div>
			<strong>Opening</strong>
			<span class="con-sub">Het 3D-logo dat je na het inloggen ziet</span>
		</div>
		<button type="button" class="con-btn2" disabled={rustig.aan} onclick={speelOpening}>
			Bekijk
		</button>
	</div>

	<section>
		<h2>Punten</h2>
		<p class="con-sub">
			Dit krijgt een team per goed onderdeel, als je bij de challenge zelf niets anders instelt.
			{#if punten.gelukt}<span class="goed" role="status">Bewaard</span>{/if}
		</p>
		{#if punten.fout}<p class="con-fout" role="alert">{punten.fout}</p>{/if}
		{#each data.punten as r (r.soort)}
			<form
				class="punten"
				method="POST"
				action="?/punten"
				use:enhance={punten.stuur()}
				onchange={(e) => e.currentTarget.requestSubmit()}
			>
				<input type="hidden" name="soort" value={r.soort} />
				<a
					href="/admin/variant-defaults/{r.soort}"
					aria-label="{soortNaam(r.soort)}: reeksen en uitleg"
					title="Reeksen en uitleg"
				>
					<SoortLogo soort={r.soort} />
				</a>
				<div>
					{#each r.velden as [veld, n] (veld)}
						<label>
							<span>{VELD[veld] ?? veld}</span>
							<input
								class="con-in"
								type="number"
								inputmode="numeric"
								min="0"
								max="100"
								name="punten_{veld}"
								value={n}
								required
							/>
						</label>
					{/each}
				</div>
			</form>
		{/each}
		<p class="con-sub">Tik op een logo voor de bonus bij een reeks en de uitleg voor spelers.</p>
	</section>

	{#if data.hosts}
		<section>
			<h2>Toegang</h2>
			<p class="con-sub">Alleen deze mensen kunnen als host inloggen.</p>
			{#if toegang.fout}<p class="con-fout" role="alert">{toegang.fout}</p>{/if}
			{#each data.hosts as h (h.id)}
				<div class="con-regel">
					<div>
						<strong class="mail">{h.jij ? 'Jij' : h.email}</strong>
						<span class="con-sub">{h.is_super_admin ? 'Beheerder' : 'Host'}</span>
					</div>
					{#if !h.jij}
						<form
							method="POST"
							action="/admin/whitelist?/removeEmail"
							use:enhance={toegang.stuur()}
						>
							<input type="hidden" name="id" value={h.id} />
							<button
								class="rond"
								aria-label="Haal {h.email} weg"
								onclick={(e) => {
									if (!confirm(`${h.email} kan dan niet meer inloggen. Weghalen?`))
										e.preventDefault();
								}}><Icoon naam="x" maat={18} /></button
							>
						</form>
					{/if}
				</div>
			{/each}
			<form
				class="nieuw"
				method="POST"
				action="/admin/whitelist?/addEmail"
				use:enhance={toegang.stuur(undefined, (ok) => ok && (mail = ''))}
			>
				<input
					class="con-in"
					type="email"
					name="email"
					placeholder="naam@voorbeeld.nl"
					aria-label="E-mailadres"
					bind:value={mail}
					required
				/>
				<button class="con-btn2"><Icoon naam="plus" maat={18} />Voeg toe</button>
			</form>
			<p class="con-sub">
				<a class="link" href="/admin/whitelist">Kies wie beheerder is</a>
			</p>
		</section>
	{/if}

	<!-- Theme picker -->
	<section>
		<h2>Het oude dashboard</h2>
		<div class="con-regel">
			<div>
				<strong>Openen</strong>
				<span class="con-sub">Het vorige dashboard. Deze thema's gelden alleen daar.</span>
			</div>
			<span class="twee">
				<button type="button" class="con-btn2" onclick={() => (themas = true)}
					>Kies een thema</button
				>
				<a class="con-btn2" href="/admin/oud">Open</a>
			</span>
		</div>
	</section>

	{#if themas}
		<Paneel titel="Thema van het oude dashboard" sluit={() => (themas = false)} breed>
			<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
				{#each themes as theme}
					<button
						type="button"
						onclick={() => apply(theme.name)}
						class="group relative rounded-xl border-2 p-0 text-left transition-all focus:outline-none
						{themeStore.current === theme.name
							? 'border-amber-400 ring-2 ring-amber-400/30'
							: 'border-zinc-700 hover:border-zinc-500'}"
					>
						<!-- Mini preview -->
						<div class="relative h-32 overflow-hidden rounded-t-lg border {theme.preview}">
							<!-- Mock tile -->
							<div class="absolute inset-x-3 top-3 rounded-lg border p-2 {theme.preview}">
								<div class="mb-1 flex items-center gap-2">
									<span class="text-base">🎮</span>
									<span
										class="text-lg font-black
										{theme.name === 'sound_reactive' ? 'text-[#00ee88]' : ''}
										{theme.name === 'led_stage' ? 'text-[#90b8ff]' : ''}
										{theme.name === 'max_defqon'
											? 'bg-gradient-to-r from-fuchsia-400 to-blue-400 bg-clip-text text-transparent'
											: ''}
										{theme.name === 'tactical' ? 'text-[#8ab4f8]' : ''}
										{theme.name === 'classic' ? 'text-white' : ''}
										{theme.name === 'mainstage' ? 'text-[#e0e8ff]' : ''}
										{theme.name === 'showtime' ? 'text-[#fca5a5]' : ''}">12</span
									>
								</div>
								<div class="text-[10px] font-semibold tracking-widest text-zinc-500 uppercase">
									Sets
								</div>
							</div>

							<!-- EQ bars hint for sound_reactive -->
							{#if theme.name === 'sound_reactive'}
								<div
									class="absolute right-0 bottom-0 left-0 flex h-10 items-end gap-px px-1 opacity-50"
								>
									{#each Array.from({ length: 20 }, (_, i) => i) as i}
										<div
											class="flex-1 rounded-t bg-gradient-to-t from-[#00dd77] to-[#00aaff]"
											style="height: {12 + (i % 5) * 16}%"
										></div>
									{/each}
								</div>
							{:else if theme.name === 'mainstage'}
								<svg
									class="absolute inset-0 h-full w-full"
									viewBox="0 0 200 128"
									preserveAspectRatio="xMidYMin slice"
									xmlns="http://www.w3.org/2000/svg"
								>
									<defs>
										<linearGradient id="ms-cone" x1="0" y1="0" x2="0" y2="1">
											<stop offset="0%" stop-color="rgba(255,255,255,0.2)" />
											<stop offset="100%" stop-color="rgba(255,255,255,0)" />
										</linearGradient>
									</defs>
									<polygon points="60,18 44,100 76,100" fill="url(#ms-cone)" />
									<polygon points="100,18 80,110 120,110" fill="url(#ms-cone)" opacity="0.7" />
									<polygon points="140,18 124,100 156,100" fill="url(#ms-cone)" />
									<rect x="10" y="14" width="180" height="6" fill="#2a2a2a" rx="1" />
									<rect x="10" y="14" width="4" height="60" fill="#2a2a2a" />
									<rect x="186" y="14" width="4" height="60" fill="#2a2a2a" />
									<ellipse
										cx="60"
										cy="22"
										rx="4"
										ry="3"
										fill="#1e1e1e"
										stroke="#3a3a3a"
										stroke-width="0.5"
									/>
									<ellipse
										cx="100"
										cy="22"
										rx="4"
										ry="3"
										fill="#1e1e1e"
										stroke="#3a3a3a"
										stroke-width="0.5"
									/>
									<ellipse
										cx="140"
										cy="22"
										rx="4"
										ry="3"
										fill="#1e1e1e"
										stroke="#3a3a3a"
										stroke-width="0.5"
									/>
									<ellipse cx="60" cy="22" rx="2" ry="1.5" fill="#dc2626" opacity="0.8" />
									<ellipse cx="100" cy="22" rx="2" ry="1.5" fill="#dc2626" opacity="0.8" />
									<ellipse cx="140" cy="22" rx="2" ry="1.5" fill="#dc2626" opacity="0.8" />
								</svg>
							{:else if theme.name === 'showtime'}
								<svg
									class="absolute inset-0 h-full w-full"
									viewBox="0 0 200 128"
									preserveAspectRatio="xMidYMin slice"
									xmlns="http://www.w3.org/2000/svg"
								>
									<rect x="50" y="20" width="100" height="70" fill="#0a0a0a" rx="2" />
									<rect
										x="50"
										y="20"
										width="100"
										height="70"
										fill="none"
										stroke="#dc2626"
										stroke-width="1.5"
										rx="2"
										style="filter:drop-shadow(0 0 4px #dc2626)"
									/>
									<rect x="54" y="24" width="92" height="62" fill="rgba(20,4,4,0.8)" rx="1" />
									<rect x="30" y="14" width="140" height="5" fill="#2a2a2a" rx="1" />
									<rect x="30" y="14" width="4" height="90" fill="#2a2a2a" />
									<rect x="166" y="14" width="4" height="90" fill="#2a2a2a" />
									<rect
										x="8"
										y="40"
										width="18"
										height="60"
										fill="#1a1a1a"
										rx="2"
										stroke="#2a2a2a"
										stroke-width="0.5"
									/>
									<rect
										x="174"
										y="40"
										width="18"
										height="60"
										fill="#1a1a1a"
										rx="2"
										stroke="#2a2a2a"
										stroke-width="0.5"
									/>
									<rect x="70" y="100" width="60" height="20" fill="#111" rx="2" />
									<text
										x="100"
										y="60"
										text-anchor="middle"
										font-size="10"
										font-weight="bold"
										fill="#dc2626"
										opacity="0.8"
										style="font-family:monospace">MIXUP!</text
									>
								</svg>
							{/if}
						</div>

						<!-- Info -->
						<div class="p-3">
							<div class="flex items-center justify-between">
								<span class="text-sm font-semibold text-zinc-200">{theme.label}</span>
								{#if themeStore.current === theme.name}
									<span
										class="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-400 uppercase"
									>
										Active
									</span>
								{/if}
							</div>
							<p class="mt-0.5 text-xs text-zinc-500">{theme.description}</p>
						</div>
					</button>
				{/each}
			</div>
		</Paneel>
	{/if}
</div>

<!-- Toast -->
{#if toastVisible}
	<div
		class="fixed right-6 bottom-6 z-50 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-3 text-sm text-zinc-200 shadow-2xl"
	>
		Thema gekozen
	</div>
{/if}

<style>
	.smal {
		max-width: 860px;
	}
	section {
		margin-top: 36px;
	}
	.goed {
		color: var(--color-con-ok);
		font-weight: 600;
	}
	.punten {
		display: grid;
		grid-template-columns: 120px minmax(0, 1fr);
		align-items: center;
		gap: 18px;
		padding: 12px 0;
	}
	.punten + .punten {
		border-top: 1px solid var(--color-con-line);
	}
	.punten a {
		display: grid;
		width: 120px;
		height: 44px;
	}
	.punten > div {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 10px;
	}
	.punten span {
		display: block;
		margin-bottom: 3px;
		color: var(--color-con-muted);
		font-size: 14px;
	}
	.mail {
		overflow-wrap: anywhere;
	}
	.nieuw,
	.twee {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.nieuw {
		margin-top: 12px;
	}
	.nieuw .con-in {
		flex: 1 1 220px;
		width: auto;
	}
	.link {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.rond {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		cursor: pointer;
	}
	.rond:hover {
		background: var(--color-con-raised);
	}
	@media (max-width: 640px) {
		.punten {
			grid-template-columns: minmax(0, 1fr);
			gap: 8px;
		}
		.punten > div {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.schakel {
		position: relative;
		width: 62px;
		height: 36px;
		border-radius: 18px;
		background: var(--color-con-sunk);
		box-shadow: inset 0 0 0 1px var(--color-con-line);
		cursor: pointer;
		transition: background 0.2s;
	}
	.schakel::before {
		content: '';
		position: absolute;
		inset: -6px 0;
	}
	.schakel::after {
		content: '';
		position: absolute;
		left: 4px;
		top: 4px;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: #fff;
		transition: transform 0.26s var(--ease-con);
	}
	.schakel[aria-checked='true'] {
		background: var(--acc);
	}
	.schakel[aria-checked='true']::after {
		transform: translateX(26px);
	}
</style>
