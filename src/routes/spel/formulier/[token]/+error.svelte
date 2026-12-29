<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head>
	<title>Formulier</title>
	<meta name="robots" content="noindex, nofollow" />
	<meta name="referrer" content="no-referrer" />
</svelte:head>

<main class="fe">
	<h1>Oei.</h1>
	<p>{page.error?.message ?? 'Er ging iets mis.'}</p>
</main>

<style>
	.fe {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 12px;
		max-width: 480px;
		margin: 0 auto;
		padding: 24px;
		font-size: 20px;
		line-height: 1.4;
		color: #e5f2ff;
		background: #0b0b1f;
	}
	h1 {
		font-size: 40px;
		margin: 0;
	}
</style>
