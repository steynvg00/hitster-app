<script lang="ts">
	/**
	 * Game builder · het rad als SVG. Puur weergave: krijgt een hoek en tekent.
	 * De animatie (spin-player.ts) zet `angle`; iPad en TV gebruiken hetzelfde
	 * component, dus ze zien er exact hetzelfde uit.
	 *
	 * Kleuren van vakken en rand zijn data van het rad (RadConfig); lettertypen
	 * komen uit het thema (--b-font-heading, --b-font-body).
	 */
	import type { RadConfig } from './types';
	import { segmentArcs, segmentIndexAt } from './spin';

	let {
		config,
		angle = 0,
		size = 600,
		ticked
	}: {
		config: RadConfig;
		angle?: number;
		size?: number | string;
		/** vak onder de wijzer wisselde (voor geluid of trilling) */
		ticked?: (index: number) => void;
	} = $props();

	const R = 100;
	const FACE = 86;

	const arcs = $derived(segmentArcs(config));

	function pt(deg: number, r: number): [number, number] {
		const a = (deg * Math.PI) / 180;
		return [Math.sin(a) * r, -Math.cos(a) * r];
	}

	function path(from: number, to: number): string {
		const [x1, y1] = pt(from, FACE);
		const [x2, y2] = pt(to, FACE);
		const large = to - from > 180 ? 1 : 0;
		return `M0 0 L${x1.toFixed(3)} ${y1.toFixed(3)} A${FACE} ${FACE} 0 ${large} 1 ${x2.toFixed(3)} ${y2.toFixed(3)} Z`;
	}

	const colors = $derived(
		config.segments.map((s, i) => {
			const p = config.palette[i % config.palette.length];
			return { fill: s.fill ?? p[0], ink: s.ink ?? p[1] };
		})
	);

	// Wijzer laten tikken bij elk nieuw vak.
	let current = $state(-1);
	let flick = $state(false);
	let flickTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const i = segmentIndexAt(config, angle);
		if (i !== current) {
			const first = current === -1;
			current = i;
			if (!first) {
				ticked?.(i);
				flick = true;
				clearTimeout(flickTimer);
				flickTimer = setTimeout(() => (flick = false), 70);
			}
		}
	});

	const sizeCss = $derived(typeof size === 'number' ? `${size}px` : size);
	const rimId = `rim-${Math.random().toString(36).slice(2, 8)}`;
	const hubId = `${rimId}-hub`;
</script>

<div class="wheel" style:width={sizeCss} style:height={sizeCss}>
	<svg viewBox="-104 -112 208 216" role="img" aria-label="Rad: {config.name}">
		<defs>
			<radialGradient id={rimId}>
				<stop offset="0.86" stop-color={config.rim[1]} />
				<stop offset="0.93" stop-color={config.rim[0]} />
				<stop offset="1" stop-color={config.rim[1]} />
			</radialGradient>
			<radialGradient id={hubId} cx="0.38" cy="0.35" r="0.75">
				<stop offset="0" stop-color="#fff3c8" />
				<stop offset="0.5" stop-color={config.peg} />
				<stop offset="1" stop-color="#7a5520" />
			</radialGradient>
		</defs>

		<circle r={R + 2} cy="3" fill="rgba(0,0,0,0.45)" />
		<circle r={R} fill="url(#{rimId})" />

		<g transform="rotate({angle})">
			{#each config.segments as seg, i (seg.id)}
				{@const a = arcs[i]}
				{@const mid = (a.from + a.to) / 2}
				{@const span = a.to - a.from}
				{@const fs = Math.min(17, span * 0.55)}
				<path
					d={path(a.from, a.to)}
					fill={colors[i].fill}
					stroke="rgba(0,0,0,0.33)"
					stroke-width="0.8"
				/>
				<g transform="rotate({mid})" fill={colors[i].ink}>
					{#if seg.icon}
						<image
							href={seg.icon}
							x={-fs * 0.75}
							y={-FACE * 0.62 - fs * 0.75}
							width={fs * 1.5}
							height={fs * 1.5}
							preserveAspectRatio="xMidYMid meet"
						/>
						<text class="lab lab--small" y={-FACE * 0.86 + 6} font-size={fs * 0.46}
							>{seg.label}</text
						>
					{:else}
						<text class="lab" y={-FACE * 0.56} font-size={fs * 1.15}>{seg.label}</text>
						{#if seg.sub}
							<text class="sub" y={-FACE * 0.84 + 4} font-size={fs * 0.42}>{seg.sub}</text>
						{/if}
					{/if}
				</g>
			{/each}
			{#each arcs as a, i (i)}
				{@const [x, y] = pt(a.from, 93)}
				<circle
					cx={x}
					cy={y}
					r="2.6"
					fill={config.peg}
					stroke="rgba(0,0,0,0.5)"
					stroke-width="0.6"
				/>
			{/each}
		</g>

		<circle r="17" fill="url(#{hubId})" stroke={config.rim[1]} stroke-width="1.4" />
		{#if config.hub}
			<text class="hub" y="2" font-size="6.2" fill={config.rim[1]}>{config.hub}</text>
		{/if}

		<!-- wijzer, bovenaan -->
		<g class="ptr" class:ptr--flick={flick}>
			<path
				d="M0 -88 L-9 -110 Q0 -114 9 -110 Z"
				fill={config.peg}
				stroke={config.rim[1]}
				stroke-width="1.6"
				stroke-linejoin="round"
			/>
			<circle cy="-106" r="3" fill={config.rim[1]} />
		</g>
	</svg>
</div>

<style>
	.wheel {
		position: relative;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}
	svg {
		width: 100%;
		height: 100%;
		overflow: visible;
		display: block;
	}
	text {
		text-anchor: middle;
		dominant-baseline: middle;
		font-family: var(--b-font-heading, serif);
		font-weight: 800;
	}
	.sub {
		font-family: var(--b-font-body, sans-serif);
		font-weight: 700;
	}
	.hub {
		letter-spacing: 0.02em;
	}
	.ptr {
		transform-origin: 0 -106px;
		transition: transform 70ms ease-out;
		filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.5));
	}
	.ptr--flick {
		transform: rotate(-14deg);
	}
</style>
