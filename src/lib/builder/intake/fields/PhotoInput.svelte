<script lang="ts">
	/** photo en old_photo: één knop die camera of fotorol opent, met voorbeeld. */
	import { Camera, ImagePlus } from 'lucide-svelte';
	import type { Field } from '../types';
	import { mediaSrc, shrinkPhoto, type MediaDraft } from './media';

	let { field, value = $bindable() }: { field: Field; value: unknown } = $props();

	let busy = $state(false);
	const src = $derived(mediaSrc(value));
	const inputId = $derived(`bi-file-${field.id}`);

	async function chosen(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		busy = true;
		const blob = await shrinkPhoto(file);
		const prev = value as MediaDraft | undefined;
		if (prev?.kind === 'new') URL.revokeObjectURL(prev.url);
		value = { kind: 'new', blob, url: URL.createObjectURL(blob) } satisfies MediaDraft;
		busy = false;
	}
</script>

<div class="bi-stack">
	{#if src}
		<img class="bi-preview" {src} alt="Jouw gekozen foto" />
	{/if}
	<input id={inputId} class="bi-file" type="file" accept="image/*" onchange={chosen} />
	<label
		for={inputId}
		class="bi-btn {src ? 'bi-btn--secondary' : 'bi-btn--primary'} bi-btn--wide"
		aria-busy={busy}
	>
		{#if field.type === 'old_photo'}<ImagePlus size={26} />{:else}<Camera size={26} />{/if}
		{busy ? 'Even geduld…' : src ? 'Andere foto kiezen' : 'Foto kiezen'}
	</label>
</div>
