<script lang="ts">
	/**
	 * TV-minimaal. Realtime via familie_tv_signal: die tabel draagt alleen een
	 * teller per spel. Bij elke tik vraagt de pagina de publieke RPC opnieuw op
	 * (server-load); de inhoud gaat nooit over realtime. Een trage poll vangt
	 * een gemiste melding op.
	 */
	import { onMount } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { supabaseBrowser } from '$lib/supabase-browser';
	import TvStand from '$lib/components/familie/TvStand.svelte';
	import RadTvOverlay from '$lib/builder/rad/RadTvOverlay.svelte';
	import { FAMILIE_SETUP } from '$lib/builder/registry';
	import { THEMES } from '$lib/builder/themes/winterberg';

	let { data } = $props();
	const gameId = $derived(data.tv?.game_id ?? null);

	onMount(() => {
		const refresh = () => invalidate('familie:tv');
		const channel = supabaseBrowser
			.channel('familie-tv')
			.on('postgres_changes', { event: '*', schema: 'public', table: 'familie_tv_signal' }, (p) => {
				const row = (p.new ?? {}) as { game_id?: string };
				// Zonder vast spel: elke tik kan een nieuw spel zijn, dus altijd verversen.
				if (!gameId || row.game_id === gameId) refresh();
			})
			.subscribe();
		const poll = setInterval(refresh, 20_000);
		return () => {
			clearInterval(poll);
			supabaseBrowser.removeChannel(channel);
		};
	});
</script>

<svelte:head><title>TV · Familie-editie</title></svelte:head>

<TvStand tv={data.tv} challenge={data.challenge} hintsTotal={data.hintsTotal} />
<RadTvOverlay
	{gameId}
	raderen={FAMILIE_SETUP.raderen}
	theme={THEMES[FAMILIE_SETUP.themeId]}
	initial={data.spin}
/>
{#if data.error && import.meta.env.DEV}
	<p class="dev-err">familie_tv_state: {data.error}</p>
{/if}

<style>
	.dev-err {
		position: fixed;
		bottom: 8px;
		left: 8px;
		padding: 4px 8px;
		background: #231a14;
		color: #f4e7c8;
		font: 700 13px monospace;
	}
</style>
