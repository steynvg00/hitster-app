<svg
	viewBox="0 6 130 92"
	fill="none"
	stroke="currentColor"
	stroke-width="5"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	<rect x="6" y="28" width="78" height="54" rx="9" />
	<path d="M6 46h78M20 66h20" />
	<path class="golf" d="M92 42a18 18 0 0 1 0 26" />
	<path class="golf" style:animation-delay="0.2s" d="M101 32a32 32 0 0 1 0 46" />
	<path class="golf" style:animation-delay="0.4s" d="M110 22a46 46 0 0 1 0 66" />
</svg>

<style>
	svg {
		display: block;
		width: 100%;
	}
	.golf {
		animation: golf 1.8s ease-in-out infinite;
	}
	@keyframes golf {
		0%,
		70%,
		100% {
			opacity: 1;
		}
		30% {
			opacity: 0.15;
		}
	}
</style>
