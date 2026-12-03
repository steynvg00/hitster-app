<script lang="ts" module>
	/**
	 * TV-spelbord (placeholder-kaart, eigen tekening).
	 *
	 * Start in het dorp links, vier bergen, finish bij de hut rechts. Je loopt
	 * omhoog over genummerde velden, of neemt de LIFT (rechte kabel, kost
	 * punten) naar de top. Naar beneden gaat het over een PISTE: blauw, rood
	 * of zwart. Op de Bremberg kies je zelf welke.
	 */
	import type { TeamKey, Variant } from './Shield.svelte';

	type Pt = [number, number];
	type Piste = 'blue' | 'red' | 'black';

	const START: Pt = [110, 812];
	const FINISH: Pt = [1318, 812];
	const PEAKS: { at: Pt; name: string; h: number }[] = [
		{ at: [305, 205], name: 'Kahler Asten', h: 842 },
		{ at: [602, 262], name: 'Bremberg', h: 810 },
		{ at: [902, 190], name: 'Sürenberg', h: 790 },
		{ at: [1182, 250], name: 'Poppenberg', h: 746 }
	];
	const VALLEYS: Pt[] = [
		[445, 716],
		[745, 732],
		[1035, 726]
	];
	const ASCENTS: Pt[][] = [
		[
			[175, 732],
			[218, 644],
			[248, 556],
			[270, 466],
			[287, 376],
			[298, 288]
		],
		[
			[488, 642],
			[522, 560],
			[552, 476],
			[576, 392],
			[592, 322]
		],
		[
			[788, 652],
			[826, 562],
			[856, 472],
			[878, 382],
			[892, 292]
		],
		[
			[1078, 642],
			[1112, 552],
			[1142, 462],
			[1164, 372]
		]
	];
	// Hoofdroute naar beneden (kwadratische bocht: van top, via ctrl, naar dal)
	const DESCENTS: { from: Pt; ctrl: Pt; to: Pt; piste: Piste }[] = [
		{ from: [305, 205], ctrl: [430, 330], to: [445, 716], piste: 'blue' },
		{ from: [602, 262], ctrl: [720, 420], to: [745, 732], piste: 'red' },
		{ from: [902, 190], ctrl: [1010, 360], to: [1035, 726], piste: 'red' },
		{ from: [1182, 250], ctrl: [1290, 480], to: [1318, 812], piste: 'black' }
	];
	// Keuzepistes op de Bremberg (naast de rode hoofdroute)
	const ALT_PISTES: { d: string; piste: Piste; label: string; at: Pt }[] = [
		{ d: 'M602 262 Q860 300 745 732', piste: 'blue', label: 'Blauw', at: [772, 298] },
		{ d: 'M602 262 L745 732', piste: 'black', label: 'Zwart', at: [548, 650] }
	];
	// tag = waar langs de kabel het kostenkaartje hangt (gekozen tussen de velden)
	const LIFTS: { from: Pt; to: Pt; cost: number; tag: number }[] = [
		{ from: [130, 782], to: [284, 214], cost: 3, tag: 0.32 },
		{ from: [455, 762], to: [588, 250], cost: 3, tag: 0.32 },
		{ from: [752, 772], to: [888, 178], cost: 4, tag: 0.66 },
		{ from: [1042, 762], to: [1168, 238], cost: 4, tag: 0.2 }
	];

	function q(from: Pt, ctrl: Pt, to: Pt, t: number): Pt {
		const u = 1 - t;
		return [
			u * u * from[0] + 2 * u * t * ctrl[0] + t * t * to[0],
			u * u * from[1] + 2 * u * t * ctrl[1] + t * t * to[1]
		];
	}

	export type Field = { n: number; at: Pt; piste?: Piste; kind?: 'start' | 'top' | 'finish' };

	// Velden in speelvolgorde
	export const FIELDS: Field[] = (() => {
		const out: Field[] = [{ n: 0, at: START, kind: 'start' }];
		const push = (at: Pt, extra: Partial<Field> = {}) => out.push({ n: out.length, at, ...extra });
		for (let m = 0; m < 4; m++) {
			for (const p of ASCENTS[m]) push(p);
			push(PEAKS[m].at, { kind: 'top' });
			const d = DESCENTS[m];
			for (const t of [0.25, 0.5, 0.75]) push(q(d.from, d.ctrl, d.to, t), { piste: d.piste });
			if (m < 3) push(VALLEYS[m], { piste: d.piste });
		}
		push(FINISH, { kind: 'finish' });
		return out;
	})();
</script>

<script lang="ts">
	import Shield, { TEAMS } from './Shield.svelte';

	let {
		variant,
		pieces,
		active
	}: {
		variant: Variant;
		pieces: { team: TeamKey; field: number }[];
		active: TeamKey;
	} = $props();

	const c = $derived(
		variant === 'a'
			? {
					paper: '#f1ede3',
					mountain: '#5f6f85',
					mountainEdge: '#2a1f18',
					snow: '#ffffff',
					ground: '#f7f5f0',
					tagBg: '#f4f1ea',
					tagEdge: '#2a1f18',
					ink: '#231a14',
					fir: '#1f4a37',
					labelFont: "'Zilla Slab', Georgia, serif"
				}
			: {
					paper: '#efe0bd',
					mountain: '#66717f',
					mountainEdge: '#4a2e19',
					snow: '#fffaf0',
					ground: '#f6ecd4',
					tagBg: '#f4e7c8',
					tagEdge: '#b08a3e',
					ink: '#2a1a10',
					fir: '#1f4a37',
					labelFont: "'Alegreya', Georgia, serif"
				}
	);
	const pisteColor: Record<Piste, string> = {
		blue: '#2f63a8',
		red: '#b3262e',
		black: '#1b1b1b'
	};

	function snowCap([x, y]: Pt) {
		return `M${x - 58} ${y + 122} L${x} ${y} L${x + 58} ${y + 122} L${x + 36} ${y + 102} L${x + 16} ${y + 126} L${x - 8} ${y + 98} L${x - 30} ${y + 124} Z`;
	}
	function mountain([x, y]: Pt, w: number) {
		return `M${x - w} 840 L${x} ${y - 22} L${x + w} 840 Z`;
	}
	// Plat bosje dennen
	function firs(x: number, y: number, n: number) {
		return Array.from({ length: n }, (_, i) => {
			const fx = x + i * 16;
			const fy = y + (i % 2) * 8;
			return `M${fx} ${fy} L${fx + 8} ${fy - 22} L${fx + 16} ${fy} Z`;
		}).join(' ');
	}

	// Looppad alleen op de klimmen: dal (of start) → velden → top.
	const walkPath = [0, 1, 2, 3]
		.map((m) => {
			const pts = [m === 0 ? START : VALLEYS[m - 1], ...ASCENTS[m], PEAKS[m].at];
			return 'M' + pts.map((p) => p.join(' ')).join(' L');
		})
		.join(' ');

	function piecesOn(n: number) {
		return pieces.filter((p) => p.field === n);
	}
</script>

<svg viewBox="0 0 1400 900" class="board" role="img" aria-label="Spelbord Winterberg">
	<rect width="1400" height="900" fill={c.paper} />

	<!-- Bergen (achter → voor) -->
	{#each [1, 3, 0, 2] as m (m)}
		<path
			d={mountain(PEAKS[m].at, 270)}
			fill={c.mountain}
			stroke={c.mountainEdge}
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d={snowCap(PEAKS[m].at)}
			fill={c.snow}
			stroke={c.mountainEdge}
			stroke-width="2"
			stroke-linejoin="round"
		/>
	{/each}

	<!-- Dennen onderaan de hellingen -->
	<path
		d={[
			firs(40, 800, 5),
			firs(360, 805, 4),
			firs(640, 808, 5),
			firs(930, 806, 4),
			firs(1230, 798, 3)
		].join(' ')}
		fill={c.fir}
	/>
	<!-- Sneeuwveld + dorp + hut -->
	<path
		d="M0 820 Q300 790 700 812 T1400 806 L1400 900 L0 900 Z"
		fill={c.ground}
		stroke={c.mountainEdge}
		stroke-width="2"
	/>

	<!-- Keuzepistes op de Bremberg -->
	{#each ALT_PISTES as p (p.piste)}
		<path d={p.d} fill="none" stroke="#ffffff" stroke-width="12" stroke-linecap="round" />
		<path
			d={p.d}
			fill="none"
			stroke={pisteColor[p.piste]}
			stroke-width="7"
			stroke-linecap="round"
		/>
	{/each}

	<!-- Hoofdroute: pistes in kleur, looppad als stippellijn -->
	{#each DESCENTS as d, i (i)}
		<path
			d="M{d.from.join(' ')} Q{d.ctrl.join(' ')} {d.to.join(' ')}"
			fill="none"
			stroke="#ffffff"
			stroke-width="14"
			stroke-linecap="round"
		/>
		<path
			d="M{d.from.join(' ')} Q{d.ctrl.join(' ')} {d.to.join(' ')}"
			fill="none"
			stroke={pisteColor[d.piste]}
			stroke-width="8"
			stroke-linecap="round"
		/>
	{/each}
	<path
		d={walkPath}
		fill="none"
		stroke={c.ink}
		stroke-width="3"
		stroke-dasharray="2 9"
		stroke-linecap="round"
		opacity="0.8"
	/>

	<!-- Liften: rechte kabel, masten, pijl omhoog, kostenkaartje -->
	{#each LIFTS as l, i (i)}
		{@const dx = l.to[0] - l.from[0]}
		{@const dy = l.to[1] - l.from[1]}
		<line x1={l.from[0]} y1={l.from[1]} x2={l.to[0]} y2={l.to[1]} stroke={c.ink} stroke-width="4" />
		{#each [0.2, 0.45, 0.7] as t (t)}
			<g transform="translate({l.from[0] + dx * t} {l.from[1] + dy * t})">
				<line x1="0" y1="0" x2="0" y2="26" stroke={c.ink} stroke-width="4" />
				<rect x="-7" y="6" width="14" height="10" fill={c.ink} />
			</g>
		{/each}
		<g transform="translate({l.from[0] + dx * 0.88} {l.from[1] + dy * 0.88})">
			<path d="M-11 9 L0 -10 L11 9 Z" fill={c.ink} />
		</g>
		<g transform="translate({l.from[0] + dx * l.tag - 118} {l.from[1] + dy * l.tag - 22})">
			<rect
				width="104"
				height="44"
				rx={variant === 'a' ? 2 : 8}
				fill={c.tagBg}
				stroke={c.tagEdge}
				stroke-width="3"
			/>
			<text
				x="52"
				y="30"
				text-anchor="middle"
				class="b-tag"
				fill={c.ink}
				style="font-family: {c.labelFont}">↑ {l.cost} pt</text
			>
		</g>
	{/each}

	<!-- Velden -->
	{#each FIELDS as f (f.n)}
		{#if f.kind === 'start' || f.kind === 'finish'}
			<g transform="translate({f.at[0]} {f.at[1]})">
				<rect
					x="-74"
					y="-34"
					width="148"
					height="68"
					rx={variant === 'a' ? 2 : 10}
					fill={f.kind === 'finish' ? '#b3262e' : '#1f4a37'}
					stroke={c.tagEdge}
					stroke-width="4"
				/>
				<text
					y="12"
					text-anchor="middle"
					class="b-big"
					fill="#fff8ec"
					style="font-family: {c.labelFont}">{f.kind === 'start' ? 'Start' : 'Finish'}</text
				>
			</g>
		{:else}
			<g transform="translate({f.at[0]} {f.at[1]})">
				<circle
					r={f.kind === 'top' ? 26 : 21}
					fill={f.kind === 'top' ? '#fff8ec' : c.tagBg}
					stroke={f.piste ? pisteColor[f.piste] : c.ink}
					stroke-width={f.piste ? 5 : 3.5}
				/>
				{#if !piecesOn(f.n).length}
					<text y="7" text-anchor="middle" class="b-num" fill={c.ink}>{f.n}</text>
				{/if}
			</g>
		{/if}
	{/each}

	<!-- Toppen: naam + hoogte op een kaartje -->
	{#each PEAKS as pk (pk.name)}
		<g transform="translate({pk.at[0]} {pk.at[1] - 70})">
			<rect
				x="-112"
				y="-30"
				width="224"
				height="50"
				rx={variant === 'a' ? 2 : 10}
				fill={c.tagBg}
				stroke={c.tagEdge}
				stroke-width="3"
			/>
			<text
				y="5"
				text-anchor="middle"
				class="b-peak"
				fill={c.ink}
				style="font-family: {c.labelFont}">{pk.name} <tspan class="b-alt">{pk.h} m</tspan></text
			>
		</g>
	{/each}

	<!-- Keuze-uitleg Bremberg -->
	{#each ALT_PISTES as p (p.piste)}
		<g transform="translate({p.at[0]} {p.at[1]})">
			<rect
				x="0"
				y="-22"
				width={p.label.length * 12 + 26}
				height="38"
				rx={variant === 'a' ? 2 : 8}
				fill={c.tagBg}
				stroke={pisteColor[p.piste]}
				stroke-width="3"
			/>
			<text x="12" y="5" class="b-small" fill={c.ink}>{p.label}</text>
		</g>
	{/each}

	<!-- Teamfiches -->
	{#each FIELDS as f (f.n)}
		{@const here = piecesOn(f.n)}
		{#each here as p, k (p.team)}
			<!-- Fiche óp het veld (bij meer fiches licht verspringend); het
			     veldnummer vervalt dan, de naam staat ernaast. -->
			{@const x = f.at[0] - 20 + k * 16}
			{@const y = f.at[1] - 22 - k * 16}
			<g transform="translate({x} {y})">
				{#if p.team === active}
					<circle cx="20" cy="22" r="32" fill="none" stroke="#b3262e" stroke-width="5" />
				{/if}
				<circle cx="20" cy="22" r="26" fill={c.tagBg} stroke={c.tagEdge} stroke-width="3.5" />
				<g transform="translate(4 3)"><Shield team={p.team} {variant} size={32} /></g>
			</g>
			<g
				transform="translate({f.at[0] + 38 + (here.length - 1) * 16} {f.at[1] -
					15 +
					k * 34 -
					(here.length - 1) * 17})"
			>
				<rect
					x="0"
					y="0"
					width={TEAMS[p.team].name.length * 11 + 18}
					height="30"
					rx={variant === 'a' ? 2 : 6}
					fill={c.tagBg}
					stroke={c.tagEdge}
					stroke-width="2"
				/>
				<text x="9" y="22" class="b-team" fill={c.ink}>{TEAMS[p.team].name}</text>
			</g>
		{/each}
	{/each}
</svg>

<style>
	.board {
		display: block;
		width: 100%;
		height: 100%;
	}
	.b-num {
		font-family: 'Nunito', sans-serif;
		font-weight: 900;
		font-size: 19px;
	}
	.b-peak {
		font-weight: 700;
		font-size: 26px;
	}
	.b-alt {
		font-weight: 400;
		font-size: 21px;
	}
	.b-big {
		font-weight: 700;
		font-size: 34px;
	}
	.b-tag {
		font-weight: 700;
		font-size: 24px;
	}
	.b-small {
		font-family: 'Nunito', sans-serif;
		font-weight: 800;
		font-size: 18px;
	}
	.b-team {
		font-family: 'Nunito', sans-serif;
		font-weight: 900;
		font-size: 18px;
	}
</style>
