<script lang="ts">
	import type { PageData } from './$types';
	import Lijst, { type Ingang } from '$lib/components/console/Lijst.svelte';

	let { data }: { data: PageData } = $props();

	const FASE: Record<string, string> = {
		joining: 'Spelers kunnen meedoen',
		playing: 'Spel loopt',
		recap: 'Recap'
	};
	const items = $derived.by(() => {
		const l: Ingang[] = [
			{
				href: '/admin/live',
				icoon: 'live',
				t: 'Spel besturen',
				u: 'De stand per team en challenge, met bijsturen',
				let_op: data.actief ? FASE[data.actief.play_state ?? 'joining'] : undefined
			},
			{ href: '/admin/teams', icoon: 'users', t: 'Teams', u: 'Scores aanpassen en teamfoto’s' },
			{
				href: '/admin/review',
				icoon: 'check',
				t: 'Nakijken',
				u: 'Antwoorden die een team laat controleren',
				let_op: data.nakijken ? `${data.nakijken} te doen` : undefined
			}
		];
		if (data.actief)
			l.splice(1, 0, {
				href: `/admin/sets/${data.actief.id}/${data.actief.play_state === 'recap' ? 'recap' : 'lobby'}`,
				icoon: data.actief.play_state === 'recap' ? 'kroon' : 'clock',
				t: data.actief.play_state === 'recap' ? 'Recap' : 'Wachtkamer',
				u: data.actief.name
			});
		else
			l.push({
				href: '/admin/sets',
				icoon: 'games',
				t: 'Open een set',
				u: 'Kies welk spel je gaat spelen'
			});
		return l;
	});
</script>

<svelte:head><title>Play | M!XUP</title></svelte:head>

<div class="con-pg">
	<h1 class="sr-only">Play</h1>
	<Lijst {items} />
</div>
