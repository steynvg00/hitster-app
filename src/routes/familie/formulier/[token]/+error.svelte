<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head>
	<title>Familiespel</title>
	<meta name="robots" content="noindex, nofollow" />
	<meta name="referrer" content="no-referrer" />
</svelte:head>

<div class="fe">
	<main class="wbu-card fe__card">
		<h1 class="wbu-title fe__title">Oei.</h1>
		<p>{page.error?.message ?? 'Er ging iets mis.'}</p>
	</main>
</div>

<style>
	.fe {
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: 16px;
		font-family: var(--wbu-font-body);
		background:
			linear-gradient(rgba(14, 10, 8, 0.55), rgba(14, 10, 8, 0.7)),
			url('/uploads/winterberg/bg-village-night.jpg') center top / cover no-repeat;
	}
	.fe__card {
		width: min(480px, 100%);
		padding: 20px 22px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		font-size: 18px;
		font-weight: 700;
		color: var(--wbu-ink);
	}
	.fe__title {
		font-size: 52px;
		color: var(--wbu-red);
	}
</style>
