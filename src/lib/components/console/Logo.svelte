<script lang="ts">
	// Het uitroepteken is een los laagje, negen keer achter elkaar voor wat dikte. Het draait elke 8 seconden een rondje.
	const LAGEN = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2];
</script>

<span class="mlogo" role="img" aria-label="M!XUP">
	<img src="/console/logo-rest.webp" alt="" />
	<span class="ut">
		{#each LAGEN as z (z)}<img src="/console/logo-uit.webp" alt="" style:--z={z} />{/each}
	</span>
</span>

<style>
	.mlogo {
		display: block;
		position: relative;
		aspect-ratio: 420/169;
		container-type: inline-size;
		perspective: 420px;
	}
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		max-width: none;
	}
	.ut {
		position: absolute;
		inset: 0;
		transform-style: preserve-3d;
		transform-origin: 35.2% 50%;
		animation: rondje 8s linear 2s infinite;
	}
	.ut img {
		transform: translateZ(calc(var(--z) * 1.05cqw));
		filter: brightness(0.62);
	}
	.ut img:first-child,
	.ut img:last-child {
		filter: none;
	}
	@keyframes rondje {
		0%,
		82% {
			transform: rotate3d(-0.068, 1, 0, 0deg);
			animation-timing-function: cubic-bezier(0.4, 0, 0.6, 1);
		}
		85% {
			transform: rotate3d(-0.068, 1, 0, -22deg);
			animation-timing-function: cubic-bezier(0.45, 0, 0.2, 1);
		}
		100% {
			transform: rotate3d(-0.068, 1, 0, 360deg);
		}
	}
	:global(.con.rustig) .ut {
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.ut {
			animation: none;
		}
	}
</style>
