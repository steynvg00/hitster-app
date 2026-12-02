<script lang="ts" module>
	/**
	 * Placeholder-skigebiedkaart voor de bord-weergave.
	 *
	 * Een EIGEN gestileerde tekening — geen overtrek van de pistekaart uit het
	 * moodboard (die is auteursrechtelijk beschermd en alleen referentie voor
	 * de opzet). Wat er wel van komt: de taal van een pistekaart — toppen met
	 * hoogte, pistes in blauw/rood/zwart, liften als rechte lijnen, en
	 * challenges als stations op de piste.
	 */
	import type { SkinKey, TeamKey } from './Emblem.svelte';

	export type Piste = 'blue' | 'red' | 'black';
	export type StationStatus = 'done' | 'live' | 'open' | 'locked';
	export type Station = {
		n: number;
		x: number;
		y: number;
		piste: Piste;
		label: string;
		status: StationStatus;
	};

	export const PISTES: { d: string; piste: Piste }[] = [
		{ d: 'M112 160 Q150 260 230 330', piste: 'blue' },
		{ d: 'M360 124 C330 220 420 280 380 400', piste: 'red' },
		{ d: 'M372 126 C450 200 470 300 520 420', piste: 'black' },
		{ d: 'M650 118 C620 200 700 260 680 340', piste: 'red' },
		{ d: 'M662 120 C760 180 820 230 870 300', piste: 'blue' },
		{ d: 'M542 198 C560 260 600 330 620 440', piste: 'black' },
		{ d: 'M202 358 C260 420 330 470 400 500', piste: 'red' },
		{ d: 'M790 254 C760 330 760 420 720 500', piste: 'blue' }
	];

	const LIFTS = [
		[230, 330, 116, 162],
		[380, 400, 362, 127],
		[680, 340, 652, 121],
		[870, 300, 793, 255],
		[400, 500, 205, 360],
		[620, 440, 545, 201]
	];

	const PEAKS = [
		{ x: 110, y: 150, name: 'Kahler Asten', h: 842, dx: 0, dy: -44 },
		{ x: 360, y: 118, name: 'Bremberg', h: 810, dx: 0, dy: -16 },
		{ x: 650, y: 112, name: 'Sürenberg', h: 790, dx: 0, dy: -16 },
		{ x: 540, y: 192, name: 'Poppenberg', h: 746, dx: 10, dy: -14 },
		{ x: 200, y: 352, name: 'Kappe', h: 776, dx: -6, dy: -16 },
		{ x: 790, y: 248, name: 'Herrlohkopf', h: 733, dx: 24, dy: -14 }
	];
</script>

<script lang="ts">
	import Emblem from './Emblem.svelte';

	let {
		skin,
		stations,
		teamsAt
	}: {
		skin: SkinKey;
		stations: Station[];
		teamsAt: { team: TeamKey; station: number }[];
	} = $props();

	const uid = $props.id();

	const pisteColor: Record<Piste, string> = {
		blue: '#2f7df6',
		red: '#e8384f',
		black: '#05070c'
	};

	// Per skin: lucht, drie terreinlagen, rand van de lagen, bomen, labels.
	const look = $derived(
		{
			a: {
				sky: ['#1d2a3b', '#0a0f17'],
				back: '#2a3646',
				mid: '#222c3a',
				front: '#1a2230',
				edge: '#9fe8ff',
				edgeOp: 0.5,
				tree: '#0f151e',
				treeOp: 0.55,
				label: '#cfe9f7',
				casing: '#9fe8ff',
				lift: '#cfe9f7'
			},
			b: {
				sky: ['#1c1040', '#08071a'],
				back: '#110b2c',
				mid: '#0e0a26',
				front: '#0b0820',
				edge: '#00e5ff',
				edgeOp: 0.95,
				tree: '#7c4dff',
				treeOp: 0.25,
				label: '#e5f2ff',
				casing: '#e5f2ff',
				lift: '#ff2daa'
			},
			c: {
				sky: ['#1a1f3d', '#0b1020'],
				back: '#c9d6ea',
				mid: '#dbe5f3',
				front: '#eef3fa',
				edge: '#ffffff',
				edgeOp: 0.9,
				tree: '#1d3a3a',
				treeOp: 0.55,
				label: '#1b1a2c',
				casing: '#ffffff',
				lift: '#3a2414'
			}
		}[skin === 'd' ? 'a' : skin]
	);

	function teamsFor(n: number) {
		return teamsAt.filter((t) => t.station === n);
	}
</script>

<svg
	viewBox="0 -90 1000 790"
	class="ski-map"
	preserveAspectRatio="xMidYMid slice"
	role="img"
	aria-label="Skigebied Winterberg (placeholder)"
>
	<defs>
		<linearGradient id="{uid}-sky" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color={look.sky[0]} />
			<stop offset="1" stop-color={look.sky[1]} />
		</linearGradient>
		<pattern id="{uid}-trees" width="18" height="14" patternUnits="userSpaceOnUse">
			<path d="M4 12 L7 4 L10 12 Z M12 13 L14.5 6 L17 13 Z" fill={look.tree} />
		</pattern>
		<filter id="{uid}-neon" x="-20%" y="-20%" width="140%" height="140%">
			<feGaussianBlur stdDeviation="3" result="b" />
			<feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
		</filter>
		<radialGradient id="{uid}-window">
			<stop offset="0" stop-color="#ffd29a" />
			<stop offset="1" stop-color="#ff9a3c" stop-opacity="0" />
		</radialGradient>
	</defs>

	<rect y="-90" width="1000" height="790" fill="url(#{uid}-sky)" />

	{#if skin === 'b'}
		<!-- neon-horizon: dunne lijnen in de lucht -->
		{#each [-40, 0, 40, 70, 95] as y (y)}
			<line x1="0" x2="1000" y1={y} y2={y} stroke="#7c4dff" stroke-opacity="0.18" />
		{/each}
	{:else}
		<!-- sterren -->
		{#each Array.from({ length: 40 }, (_, i) => i) as i (i)}
			<circle
				cx={(i * 137) % 1000}
				cy={((i * 53) % 190) - 80}
				r={i % 5 === 0 ? 1.4 : 0.8}
				fill="#e5f2ff"
				opacity={0.35 + (i % 3) * 0.15}
			/>
		{/each}
	{/if}

	<!-- Terrein: drie lagen -->
	<g filter={skin === 'b' ? `url(#${uid}-neon)` : undefined}>
		<path
			d="M0 262 L60 202 L110 150 L170 176 L250 160 L360 118 L450 152 L540 192 L600 142 L650 112 L720 152 L800 202 L870 182 L1000 232 L1000 700 L0 700 Z"
			fill={look.back}
			stroke={look.edge}
			stroke-opacity={look.edgeOp}
			stroke-width={skin === 'b' ? 2 : 1.5}
		/>
	</g>
	<path
		d="M0 262 L60 202 L110 150 L170 176 L250 160 L360 118 L450 152 L540 192 L600 142 L650 112 L720 152 L800 202 L870 182 L1000 232 L1000 700 L0 700 Z"
		fill="url(#{uid}-trees)"
		opacity={look.treeOp}
	/>
	<g filter={skin === 'b' ? `url(#${uid}-neon)` : undefined}>
		<path
			d="M0 420 L120 382 L200 352 L300 400 L420 432 L560 382 L700 302 L790 248 L880 292 L1000 332 L1000 700 L0 700 Z"
			fill={look.mid}
			stroke={skin === 'b' ? '#ff2daa' : look.edge}
			stroke-opacity={skin === 'b' ? 0.8 : look.edgeOp * 0.7}
			stroke-width="1.5"
		/>
	</g>
	<path
		d="M0 420 L120 382 L200 352 L300 400 L420 432 L560 382 L700 302 L790 248 L880 292 L1000 332 L1000 700 L0 700 Z"
		fill="url(#{uid}-trees)"
		opacity={look.treeOp * 0.8}
	/>
	<path
		d="M0 525 Q300 470 520 502 T1000 482 L1000 700 L0 700 Z"
		fill={look.front}
		stroke={look.edge}
		stroke-opacity={look.edgeOp * 0.5}
	/>

	{#if skin === 'b'}
		<!-- hoogtelijnen -->
		{#each [0, 1, 2, 3] as k (k)}
			<path
				d="M0 {300 + k * 40} Q250 {250 + k * 40} 500 {290 + k * 40} T1000 {270 + k * 40}"
				fill="none"
				stroke="#00e5ff"
				stroke-opacity="0.12"
			/>
		{/each}
	{/if}

	<!-- Liften: rechte lijn met masten -->
	{#each LIFTS as [x1, y1, x2, y2], i (i)}
		<line
			{x1}
			{y1}
			{x2}
			{y2}
			stroke={look.lift}
			stroke-width="1.6"
			stroke-dasharray="1 7"
			stroke-linecap="round"
			opacity="0.85"
		/>
		<line {x1} {y1} {x2} {y2} stroke={look.lift} stroke-width="0.8" opacity="0.6" />
	{/each}

	<!-- Pistes: lichte mantel eronder, zodat zwart ook op een donkere kaart leest -->
	{#each PISTES as p, i (i)}
		<path
			d={p.d}
			fill="none"
			stroke={look.casing}
			stroke-opacity={skin === 'c' ? 0.9 : 0.35}
			stroke-width="7"
			stroke-linecap="round"
		/>
		<path
			d={p.d}
			fill="none"
			stroke={pisteColor[p.piste]}
			stroke-width="3.5"
			stroke-linecap="round"
			filter={skin === 'b' && p.piste !== 'black' ? `url(#${uid}-neon)` : undefined}
		/>
	{/each}

	<!-- Astenturm op de Kahler Asten: koperen patina-toren op leisteen -->
	<g transform="translate(110 150)">
		<rect x="-26" y="-6" width="52" height="16" fill="#3a4656" stroke="#0b0b1f" stroke-width="1" />
		<path d="M-30 -6 L0 -16 L30 -6 Z" fill="#2a2420" />
		<rect
			x="-9"
			y="-36"
			width="18"
			height="24"
			rx="2"
			fill="#4fae9b"
			stroke="#0b0b1f"
			stroke-width="1"
		/>
		<path d="M-9 -30 H9 M-9 -24 H9" stroke="#2f7a6b" stroke-width="1" />
		<rect x="-2.5" y="-30" width="5" height="4" fill={skin === 'c' ? '#ffd29a' : '#cfe9f7'} />
		<line x1="0" y1="-36" x2="0" y2="-58" stroke="#cfe9f7" stroke-width="1.2" />
		<line x1="5" y1="-36" x2="5" y2="-50" stroke="#cfe9f7" stroke-width="1" />
		<circle cx="-5" cy="-44" r="4" fill="none" stroke="#cfe9f7" stroke-width="1" />
		{#if skin === 'c'}
			<circle cx="0" cy="2" r="22" fill="url(#{uid}-window)" opacity="0.5" />
			{#each [-18, -8, 2, 12] as wx (wx)}
				<rect x={wx} y="0" width="5" height="4" fill="#ffc27a" />
			{/each}
		{/if}
	</g>

	<!-- Toppen -->
	{#each PEAKS as pk (pk.name)}
		<g transform="translate({pk.x + pk.dx} {pk.y + pk.dy})">
			<text text-anchor="middle" class="ski-map__peak" fill={skin === 'c' ? '#eef3fa' : look.label}
				>{pk.name.toUpperCase()} <tspan class="ski-map__alt">{pk.h} M</tspan></text
			>
		</g>
	{/each}

	<!-- Dorp -->
	<g transform="translate(700 560)">
		{#each [0, 1, 2, 3, 4, 5, 6] as k (k)}
			<g transform="translate({k * 26 - 80} {(k % 3) * 6})">
				<path
					d="M-8 6 L0 -3 L8 6 L8 14 L-8 14 Z"
					fill={skin === 'c' ? '#5a3920' : skin === 'b' ? '#0b0820' : '#2a3646'}
					stroke={skin === 'b' ? '#00e5ff' : '#0b0b1f'}
					stroke-width="0.8"
				/>
				<rect
					x="-3"
					y="7"
					width="5"
					height="4"
					fill={skin === 'c' ? '#ffc27a' : skin === 'b' ? '#ff2daa' : '#9fe8ff'}
					opacity={k % 2 ? 1 : 0.6}
				/>
			</g>
		{/each}
		<text x="110" y="10" class="ski-map__town" fill={skin === 'c' ? '#1b1a2c' : '#e5f2ff'}
			>WINTERBERG</text
		>
	</g>

	<!-- Challenge-stations -->
	{#each stations as s (s.n)}
		<g
			transform="translate({s.x} {s.y})"
			class="ski-map__station"
			opacity={s.status === 'locked' ? 0.55 : 1}
		>
			{#if s.status === 'live'}
				<circle r="22" fill="none" stroke="#00e5ff" stroke-width="2" opacity="0.7">
					<animate attributeName="r" values="16;26;16" dur="2.4s" repeatCount="indefinite" />
					<animate attributeName="opacity" values="0.8;0;0.8" dur="2.4s" repeatCount="indefinite" />
				</circle>
			{/if}
			{#if skin === 'a'}
				<path
					d="M-13 -13 H13 V3 C13 10 7 14 0 14 C-7 14 -13 10 -13 3 Z"
					fill="#1a2230"
					stroke="#9fe8ff"
					stroke-width="1.5"
				/>
				<rect x="-13" y="-13" width="26" height="3" fill="#9fe8ff" />
			{:else if skin === 'b'}
				<path
					d="M0 -16 L16 0 L0 16 L-16 0 Z"
					fill="#0b0820"
					stroke={s.status === 'done' ? '#ff2daa' : '#00e5ff'}
					stroke-width="2"
					filter="url(#{uid}-neon)"
				/>
			{:else}
				<circle r="22" fill="url(#{uid}-window)" opacity={s.status === 'locked' ? 0 : 0.55} />
				<path
					d="M-15 0 L0 -15 L15 0 L15 13 L-15 13 Z"
					fill="#5a3920"
					stroke="#2a1a0e"
					stroke-width="1.5"
				/>
				<path
					d="M-18 1 L0 -18 L18 1"
					fill="none"
					stroke="#f2f8ff"
					stroke-width="3"
					stroke-linecap="round"
				/>
			{/if}
			<circle
				cx={skin === 'c' ? 0 : 0}
				cy={skin === 'c' ? 4 : 0}
				r="8.5"
				fill={pisteColor[s.piste]}
				stroke="#f2f8ff"
				stroke-width="1.5"
			/>
			<text y={skin === 'c' ? 8 : 4} text-anchor="middle" class="ski-map__num"
				>{s.status === 'done' ? '✓' : s.n}</text
			>
			<text
				y={skin === 'c' ? 30 : 30}
				text-anchor="middle"
				class="ski-map__label"
				fill={skin === 'c' ? '#1b1a2c' : '#e5f2ff'}>{s.label}</text
			>
		</g>
	{/each}

	<!-- Waar de teams nu staan -->
	{#each stations as s (s.n)}
		{#each teamsFor(s.n) as t, k (t.team)}
			<foreignObject x={s.x + 16 + k * 26} y={s.y - 40} width="34" height="34">
				<Emblem team={t.team} {skin} size={30} />
			</foreignObject>
		{/each}
	{/each}
</svg>

<style>
	.ski-map {
		display: block;
		width: 100%;
		height: 100%;
	}
	.ski-map__peak {
		font-family: var(--font-data);
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 0.12em;
		paint-order: stroke;
		stroke: rgba(11, 11, 31, 0.75);
		stroke-width: 3px;
	}
	.ski-map__alt {
		font-weight: 400;
		opacity: 0.75;
	}
	.ski-map__town {
		font-family: var(--font-display);
		font-weight: 900;
		font-size: 22px;
		letter-spacing: 0.1em;
	}
	.ski-map__num {
		font-family: var(--font-display);
		font-weight: 900;
		font-size: 12px;
		fill: #fff;
	}
	.ski-map__label {
		font-family: var(--font-ui);
		font-weight: 800;
		font-size: 10px;
		letter-spacing: 0.1em;
		paint-order: stroke;
		stroke: rgba(11, 11, 31, 0.6);
		stroke-width: 2.5px;
	}
	:global(html[data-skin='wb-hutte']) .ski-map__peak {
		stroke: rgba(27, 26, 44, 0.95);
		stroke-width: 5px;
	}
	:global(html[data-skin='wb-hutte']) .ski-map__label {
		stroke: rgba(255, 255, 255, 0.8);
	}
</style>
