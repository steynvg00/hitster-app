<script lang="ts">
	import { deserialize } from '$app/forms';
	import ThemeRoot from '$lib/builder/ThemeRoot.svelte';
	import RadIpad from '$lib/builder/rad/RadIpad.svelte';
	import { THEMES } from '$lib/builder/themes/winterberg';
	import { GAME_SETUPS } from '$lib/builder/registry';
	import type { Spin } from '$lib/builder/rad/types';

	let { data } = $props();

	const theme = $derived(THEMES[data.themeId]);
	const wheels = $derived(Object.values(GAME_SETUPS[data.setupId].raderen));
	// svelte-ignore state_referenced_locally
	let wheelId = $state(data.wheelId);

	async function post(action: string, body: Record<string, string>) {
		const fd = new FormData();
		for (const [k, v] of Object.entries(body)) fd.set(k, v);
		const res = await fetch(`?/${action}`, {
			method: 'POST',
			body: fd,
			headers: { 'x-sveltekit-action': 'true' }
		});
		return deserialize(await res.text());
	}

	async function requestSpin(wheel: string, power: number) {
		try {
			const r = await post('spin', { wheel, power: String(power) });
			if (r.type === 'success' && r.data?.spin)
				return { ok: true as const, spin: r.data.spin as Spin };
			const msg = r.type === 'failure' ? (r.data?.message as string) : null;
			return { ok: false as const, message: msg ?? 'Draaien lukte niet. Probeer het nog eens.' };
		} catch {
			return { ok: false as const, message: 'Geen verbinding. Probeer het nog eens.' };
		}
	}

	async function finished(spin: Spin) {
		await post('apply', { spin_id: spin.id }).catch(() => {});
	}
</script>

<svelte:head><title>Rad</title></svelte:head>

<ThemeRoot {theme}>
	<div class="screen">
		<RadIpad
			{wheels}
			bind:wheelId
			teamLabel={data.team?.name ?? null}
			rest={data.rest}
			allowPick={data.allowPick}
			{requestSpin}
			{finished}
		/>
	</div>
</ThemeRoot>

<style>
	.screen {
		height: 100svh;
	}
</style>
