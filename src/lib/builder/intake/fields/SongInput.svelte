<script lang="ts">
	/** song: titel, artiest en eventueel een link (Spotify, YouTube…). */
	import type { FieldOf } from '../types';

	let { value = $bindable() }: { field: FieldOf<'song'>; value: unknown } = $props();

	const start = value as { title?: string; artist?: string; link?: string } | undefined;
	let title = $state(start?.title ?? '');
	let artist = $state(start?.artist ?? '');
	let link = $state(start?.link ?? '');
	$effect(() => {
		value = title || artist || link ? { title, artist, link } : undefined;
	});
</script>

<div class="bi-stack">
	<div>
		<label class="bi-label" for="bi-song-t">Titel</label>
		<input
			id="bi-song-t"
			class="bi-input"
			type="text"
			maxlength="120"
			autocomplete="off"
			bind:value={title}
		/>
	</div>
	<div>
		<label class="bi-label" for="bi-song-a"
			>Artiest <span class="bi-opt-tag">(mag leeg)</span></label
		>
		<input
			id="bi-song-a"
			class="bi-input"
			type="text"
			maxlength="120"
			autocomplete="off"
			bind:value={artist}
		/>
	</div>
	<div>
		<label class="bi-label" for="bi-song-l">Link <span class="bi-opt-tag">(mag leeg)</span></label>
		<input
			id="bi-song-l"
			class="bi-input"
			type="url"
			inputmode="url"
			maxlength="300"
			autocomplete="off"
			placeholder="https://…"
			bind:value={link}
		/>
	</div>
</div>

<style>
	.bi-opt-tag {
		font-weight: 400;
		color: var(--b-muted);
	}
</style>
