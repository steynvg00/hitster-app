<script lang="ts">
	import Lijst, { type Ingang } from '$lib/components/console/Lijst.svelte';

	const ITEMS: Ingang[] = [
		{
			href: '/admin/challenges',
			icoon: 'star',
			t: 'Challenges',
			u: 'Alle challenges, met de editor per soort'
		},
		{ href: '/admin/tracks', icoon: 'music', t: 'Muziek', u: 'Nummers, clips en mashups' },
		{
			href: '/admin/nfc-tags',
			icoon: 'tag',
			t: 'NFC-tags',
			u: 'Alle tags en aan welk bord of team ze hangen'
		},
		{
			href: '/admin/pools',
			icoon: 'list',
			t: 'Antwoorden',
			u: 'De lijsten waar spelers uit kiezen, zoals artiesten en labels'
		}
	];
</script>

<svelte:head><title>Bibliotheek | M!XUP</title></svelte:head>

<div class="con-pg">
	<h1 class="sr-only">Bibliotheek</h1>
	<Lijst items={ITEMS} />
</div>
