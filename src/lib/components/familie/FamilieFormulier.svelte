<script lang="ts">
	/**
	 * Het invulformulier van één familielid (/familie/formulier/[token]).
	 * Mobile-first, skin B op de Winterberg-nachtscène.
	 *
	 * Drie standen:
	 *   invullen     (nog niet compleet, of "Aanpassen" getikt) — de velden uit
	 *                het register (FORM_FIELDS)
	 *   ingevuld     de EIGEN antwoorden, met "Aanpassen" zolang het spel niet
	 *                is begonnen
	 *   dicht        het spel is begonnen: de antwoorden, alleen lezen
	 *
	 * Foto's worden in de browser al verkleind (max. 1600 px, JPEG) zodat een
	 * telefoonfoto van 8 MB niet over de lijn hoeft; de server verkleint daarna
	 * nog eens tot 1200 px en haalt alle metadata eruit. Lukt verkleinen in de
	 * browser niet, dan gaat het origineel mee.
	 */
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { Lock, Camera, Quote, Check, Pencil } from 'lucide-svelte';
	import { FORM_FIELDS } from '$lib/familie/form-fields';
	import type { FormView } from '$lib/familie/form-fields';

	type Props = {
		form: FormView;
		message?: string | null;
		errorField?: string | null;
		/** Voorbeeld/screenshot: niets versturen. */
		preview?: boolean;
		/** Voorbeeld: direct in de invulstand beginnen. */
		startEditing?: boolean;
	};
	let {
		form,
		message = null,
		errorField = null,
		preview = false,
		startEditing = false
	}: Props = $props();

	let editing = $state(false);
	$effect.pre(() => {
		if (startEditing) editing = true;
	});
	const mode = $derived(!form.open ? 'dicht' : !form.complete || editing ? 'invullen' : 'ingevuld');

	// Verkleinde foto's per veld (en een lokaal voorbeeld).
	let blobs = $state<Record<string, Blob>>({});
	let previews = $state<Record<string, string>>({});
	let readingPhoto = $state(false);
	let pending = $state(false);

	async function shrink(file: File): Promise<Blob | null> {
		try {
			const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
			const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(bmp.width * scale);
			canvas.height = Math.round(bmp.height * scale);
			const ctx = canvas.getContext('2d');
			if (!ctx) return null;
			ctx.fillStyle = '#ffffff';
			ctx.fillRect(0, 0, canvas.width, canvas.height);
			ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
			bmp.close();
			return await new Promise((res) => canvas.toBlob((b) => res(b), 'image/jpeg', 0.85));
		} catch {
			return null;
		}
	}

	async function pick(key: string, e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		readingPhoto = true;
		const small = await shrink(file);
		readingPhoto = false;
		if (previews[key]) URL.revokeObjectURL(previews[key]);
		if (small) blobs[key] = small;
		else delete blobs[key];
		previews[key] = URL.createObjectURL(small ?? file);
	}

	const submit: SubmitFunction = ({ formData, cancel }) => {
		if (preview || pending || readingPhoto) {
			cancel();
			return;
		}
		for (const [key, blob] of Object.entries(blobs)) formData.set(key, blob, 'foto.jpg');
		pending = true;
		return async ({ result, update }) => {
			await update({ reset: false });
			pending = false;
			if (result.type === 'success') {
				editing = false;
				for (const url of Object.values(previews)) URL.revokeObjectURL(url);
				blobs = {};
				previews = {};
			}
		};
	};

	const textValue = (key: string) => {
		const a = form.answers[key];
		return a?.type === 'text' ? a.value : '';
	};
	const photoSrc = (key: string) => {
		const a = form.answers[key];
		return a?.type === 'photo' ? a.src : null;
	};
</script>

<div class="ff">
	<div class="ff__raute" aria-hidden="true"></div>
	<main class="ff__main">
		<header class="ff__head">
			<p class="ff__kicker">{form.gameName} · familiespel</p>
			<h1 class="wbu-title ff__title">Hoi {form.name}!</h1>
		</header>

		<section class="secret" aria-label="Over je antwoorden">
			<span class="secret__icon" aria-hidden="true"><Lock size={22} strokeWidth={2.5} /></span>
			<p>
				<strong>Je antwoorden worden in het spel gebruikt.</strong>
				Niemand ziet ze vooraf, ook de spelleider niet. Pas tijdens het spel komen ze op het scherm, en
				dan moet de familie raden dat ze van jou zijn.
			</p>
		</section>

		{#if message}
			<p class="wbu-card msg" role="alert">{message}</p>
		{/if}

		{#if mode === 'invullen'}
			<form
				class="fields"
				method="POST"
				enctype="multipart/form-data"
				use:enhance={submit}
				novalidate={preview}
			>
				{#each FORM_FIELDS as f, i (f.key)}
					<fieldset class="wbu-card field" class:field--error={errorField === f.key}>
						<legend class="field__legend">
							<span class="field__n">{i + 1}</span>
							<span class="field__label">{f.label}</span>
						</legend>
						<p class="field__help">{f.help}</p>
						{#if f.type === 'photo'}
							{@const current = previews[f.key] ?? photoSrc(f.key)}
							<label class="photo" class:photo--empty={!current}>
								{#if current}
									<img class="photo__img" src={current} alt="Jouw foto" />
								{:else}
									<span class="photo__empty" aria-hidden="true"
										><Camera size={40} strokeWidth={2} /></span
									>
								{/if}
								<span class="wbu-btn wbu-btn--secondary photo__btn">
									{readingPhoto ? 'Even geduld…' : current ? 'Andere foto kiezen' : 'Kies een foto'}
								</span>
								<input
									class="photo__input"
									type="file"
									name={f.key}
									accept="image/*"
									required={f.required && !current && !preview}
									onchange={(e) => pick(f.key, e)}
								/>
							</label>
						{:else}
							<div class="quote">
								<span class="quote__mark" aria-hidden="true"
									><Quote size={22} strokeWidth={2.5} /></span
								>
								<input
									class="wbu-input quote__input"
									type="text"
									name={f.key}
									value={textValue(f.key)}
									placeholder={f.placeholder}
									maxlength={f.maxLength}
									required={f.required && !preview}
									autocomplete="off"
									enterkeyhint="done"
								/>
							</div>
						{/if}
					</fieldset>
				{/each}

				<button
					class="wbu-btn wbu-btn--primary save"
					type="submit"
					disabled={pending || readingPhoto}
				>
					{pending ? 'Bezig met opslaan…' : 'Opslaan'}
				</button>
				{#if form.complete}
					<button class="cancel" type="button" onclick={() => (editing = false)}
						>Niet aanpassen</button
					>
				{/if}
			</form>
		{:else}
			<section class="wbu-card done">
				<p class="done__head">
					<span class="done__check" aria-hidden="true"><Check size={20} strokeWidth={3.5} /></span>
					{mode === 'dicht'
						? 'Het spel is begonnen. Dit heb je ingevuld:'
						: 'Dank je wel! Dit heb je ingevuld:'}
				</p>
				<dl class="done__list">
					{#each FORM_FIELDS as f (f.key)}
						<div class="done__item">
							<dt>{f.label}</dt>
							<dd>
								{#if f.type === 'photo'}
									{#if photoSrc(f.key)}
										<img class="done__photo" src={photoSrc(f.key)} alt="Jouw foto" />
									{:else}
										<span class="done__none">Nog niets</span>
									{/if}
								{:else if textValue(f.key)}
									<span class="done__quote">“{textValue(f.key)}”</span>
								{:else}
									<span class="done__none">Nog niets</span>
								{/if}
							</dd>
						</div>
					{/each}
				</dl>
				{#if mode === 'ingevuld'}
					<button
						class="wbu-btn wbu-btn--secondary edit"
						type="button"
						onclick={() => (editing = true)}
					>
						<Pencil size={18} strokeWidth={2.5} aria-hidden="true" /> Aanpassen
					</button>
					<p class="done__note">Je kunt dit aanpassen tot het spel begint.</p>
				{:else}
					<p class="done__note">Aanpassen kan niet meer. Veel plezier in Winterberg!</p>
				{/if}
			</section>
		{/if}
	</main>
</div>

<style>
	.ff {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
		color: var(--wbu-ink);
		font-family: var(--wbu-font-body);
		background:
			linear-gradient(rgba(14, 10, 8, 0.55), rgba(14, 10, 8, 0.7)),
			url('/uploads/winterberg/bg-village-night.jpg') center top / cover no-repeat;
	}
	.ff__raute {
		height: 12px;
		background: var(--wbu-raute-line) left center / auto 100% repeat-x;
		border-bottom: 2px solid var(--wbu-gold);
	}
	.ff__main {
		flex: 1;
		width: min(560px, 100%);
		margin: 0 auto;
		padding: 18px 16px 28px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.ff__head {
		color: #fff8ec;
		text-shadow: 0 2px 6px rgba(0, 0, 0, 0.55);
	}
	.ff__kicker {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 17px;
		color: var(--wbu-cream-2);
	}
	.ff__title {
		font-size: clamp(44px, 13vw, 60px);
		line-height: 1;
		color: #fff8ec;
	}
	.secret {
		display: flex;
		gap: 12px;
		align-items: flex-start;
		padding: 14px 16px;
		border-radius: 10px;
		background: rgba(14, 10, 8, 0.72);
		border: 2px solid var(--wbu-gold);
		color: #fff8ec;
		font-size: 16px;
		line-height: 1.4;
	}
	.secret strong {
		display: block;
		font-size: 18px;
		color: var(--wbu-window);
	}
	.secret__icon {
		flex: 0 0 auto;
		width: 40px;
		height: 40px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		background: var(--wbu-gold);
		color: var(--wbu-ink);
	}
	.msg {
		padding: 10px 14px;
		font-weight: 800;
		color: var(--wbu-red);
	}
	.fields {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.field {
		padding: 14px 16px 16px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		border: var(--wbu-card-border);
	}
	.field--error {
		border-color: var(--wbu-red);
	}
	.field__legend {
		display: flex;
		align-items: center;
		gap: 10px;
		float: left; /* legend in de flow van de kaart */
		width: 100%;
	}
	.field__n {
		flex: 0 0 auto;
		width: 34px;
		height: 34px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		background: var(--wbu-red);
		color: #fff8ec;
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 19px;
	}
	.field__label {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 22px;
		line-height: 1.1;
	}
	.field__help {
		clear: both;
		font-size: 15px;
		font-weight: 600;
		color: var(--wbu-ink-2);
	}
	.photo {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		cursor: pointer;
	}
	.photo__img {
		width: min(240px, 70%);
		aspect-ratio: 3 / 4;
		object-fit: cover;
		border: 6px solid #fffaf0;
		border-radius: 4px;
		box-shadow: 0 3px 0 rgba(0, 0, 0, 0.3);
	}
	.photo__empty {
		width: min(240px, 70%);
		aspect-ratio: 3 / 4;
		display: grid;
		place-items: center;
		border: 3px dashed var(--wbu-gold);
		border-radius: 8px;
		background: var(--wbu-cream-2);
		color: var(--wbu-gold-dark);
	}
	.photo__btn {
		min-height: 52px;
		width: 100%;
		font-size: 20px;
		pointer-events: none;
	}
	.photo__input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}
	.quote {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.quote__mark {
		color: var(--wbu-gold-dark);
	}
	.quote__input {
		flex: 1;
		min-height: 54px;
		font-family: var(--wbu-font-chalk);
		font-weight: 700;
		font-size: 21px;
	}
	.save {
		min-height: 62px;
		font-size: 26px;
	}
	.save:disabled {
		opacity: 0.6;
	}
	.cancel {
		align-self: center;
		padding: 6px 12px;
		color: #fff8ec;
		font-weight: 800;
		text-decoration: underline;
	}
	.done {
		padding: 16px 18px 18px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.done__head {
		display: flex;
		align-items: center;
		gap: 10px;
		font-weight: 900;
		font-size: 19px;
	}
	.done__check {
		flex: 0 0 auto;
		width: 32px;
		height: 32px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		background: var(--wbu-green);
		color: #fff8ec;
	}
	.done__list {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.done__item dt {
		font-family: var(--wbu-font-label);
		font-weight: 700;
		font-size: 17px;
		color: var(--wbu-ink-2);
		margin-bottom: 4px;
	}
	.done__photo {
		width: min(200px, 60%);
		aspect-ratio: 3 / 4;
		object-fit: cover;
		border: 6px solid #fffaf0;
		border-radius: 4px;
		box-shadow: 0 3px 0 rgba(0, 0, 0, 0.3);
	}
	.done__quote {
		font-family: var(--wbu-font-chalk);
		font-weight: 700;
		font-size: 24px;
		line-height: 1.2;
	}
	.done__none {
		font-weight: 700;
		color: var(--wbu-ink-2);
	}
	.edit {
		min-height: 54px;
		font-size: 21px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
	}
	.done__note {
		font-size: 15px;
		font-weight: 700;
		color: var(--wbu-ink-2);
		text-align: center;
	}
</style>
