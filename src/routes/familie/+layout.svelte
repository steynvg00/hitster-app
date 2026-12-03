<script lang="ts">
	/**
	 * Familie-editie (Winterberg): eigen route-groep naast M!XUP.
	 *
	 * Zet skin B (Hüttenabend) op <html> en laadt de lettertypen. De skin staat
	 * al in de SSR-head (inline script), zodat er geen flits van de M!XUP-look
	 * is; het $effect houdt hem bij client-navigatie en zet de vorige waarde
	 * terug bij het verlaten van /familie.
	 */
	let { children } = $props();

	const SKIN = 'wbu-huette';
	// "<" + "/script>" los: een letterlijke sluittag zou dit script-blok beëindigen.
	const setSkin = `<script>document.documentElement.dataset.skin='${SKIN}'<` + `/script>`;

	$effect(() => {
		const html = document.documentElement;
		const before = html.dataset.skin;
		html.dataset.skin = SKIN;
		return () => {
			if (before && before !== SKIN) html.dataset.skin = before;
			else delete html.dataset.skin;
		};
	});
</script>

<svelte:head>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- vaste string, geen invoer -->
	{@html setSkin}
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=UnifrakturMaguntia&family=Alegreya:wght@400;700&family=Alegreya+SC:wght@700&family=Kalam:wght@400;700&family=Nunito:wght@600;700;800;900&display=swap"
	/>
</svelte:head>

{@render children()}
