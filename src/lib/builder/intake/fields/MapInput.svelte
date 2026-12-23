<script lang="ts">
	/**
	 * map_point: Leaflet met OpenStreetMap-tegels. Tik = speld; + en − zijn
	 * groot gemaakt. Leaflet laadt pas in de browser (dynamische import).
	 * De server rondt af op 3 decimalen (±100 m).
	 */
	import { onDestroy, onMount } from 'svelte';
	import type { FieldOf } from '../types';

	let { field, value = $bindable() }: { field: FieldOf<'map_point'>; value: unknown } = $props();

	let el: HTMLDivElement;
	let failed = $state(false);
	let map: import('leaflet').Map | null = null;

	onMount(async () => {
		try {
			const L = (await import('leaflet')).default;
			await import('leaflet/dist/leaflet.css');
			const v = value as { lat: number; lng: number } | undefined;
			const center: [number, number] = v ? [v.lat, v.lng] : (field.center ?? [52.1, 5.3]);
			map = L.map(el, { zoomControl: true, attributionControl: true }).setView(
				center,
				v ? Math.max(field.zoom ?? 6, 10) : (field.zoom ?? 6)
			);
			L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
				maxZoom: 18,
				attribution: '&copy; OpenStreetMap'
			}).addTo(map);
			const style = { radius: 14, color: '#fff', weight: 4, fillColor: '#c0392b', fillOpacity: 1 };
			let pin = v ? L.circleMarker(center, style).addTo(map) : null;
			map.on('click', (e: L.LeafletMouseEvent) => {
				const p = e.latlng;
				if (pin) pin.setLatLng(p);
				else pin = L.circleMarker(p, style).addTo(map!);
				value = { lat: p.lat, lng: p.lng };
			});
		} catch {
			failed = true;
		}
	});

	onDestroy(() => map?.remove());
</script>

{#if failed}
	<p class="bi-error">De kaart laadt niet. Sla deze vraag gerust over.</p>
{/if}
<div class="bi-map" bind:this={el} role="application" aria-label="Kaart: tik de plek aan"></div>
<p class="bi-hint" aria-live="polite">
	{value ? 'Plek gekozen. Tik ergens anders om hem te verzetten.' : 'Nog geen plek gekozen.'}
</p>

<style>
	.bi-map {
		height: min(52svh, 460px);
		min-height: 280px;
		border: 3px solid var(--b-input-border);
		border-radius: calc(var(--b-radius) * 0.75);
		overflow: hidden;
		background: var(--b-input);
	}
	.bi-map :global(.leaflet-control-zoom a) {
		width: 52px;
		height: 52px;
		line-height: 52px;
		font-size: 30px;
	}
	.bi-map :global(.leaflet-control-attribution) {
		font-size: 12px;
	}
</style>
