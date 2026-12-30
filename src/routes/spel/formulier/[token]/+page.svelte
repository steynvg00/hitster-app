<script lang="ts">
	/**
	 * Het intakeformulier van één uitgenodigde vriend: het builder-
	 * intakecomponent, met het formulier en thema van het spel. Opslaan per vraag en versturen gaan via de form actions
	 * ?/save en ?/submit (fetch + deserialize, geen paginaherlaad).
	 */
	import { deserialize } from '$app/forms';
	import ThemeRoot from '$lib/builder/ThemeRoot.svelte';
	import { THEMES, WINTERBERG } from '$lib/builder/themes/winterberg';
	import IntakeFlow, {
		type SaveRequest,
		type SaveResponse,
		type SubmitResponse
	} from '$lib/builder/intake/IntakeFlow.svelte';
	import { INTAKES } from '$lib/builder/intake/winterberg';

	let { data } = $props();

	const config = $derived(INTAKES[data.formId]);
	const theme = $derived((data.themeId && THEMES[data.themeId]) || WINTERBERG);

	type Fail = { message?: string; closed?: boolean; missing?: string[] };

	async function post(action: string, body: FormData) {
		const res = await fetch(`?/${action}`, {
			method: 'POST',
			body,
			headers: { 'x-sveltekit-action': 'true' }
		});
		return deserialize(await res.text());
	}

	async function save(req: SaveRequest): Promise<SaveResponse> {
		const fd = new FormData();
		fd.set('field', req.fieldId);
		fd.set('mode', req.mode);
		fd.set('position', String(req.position));
		if (req.value !== undefined) fd.set('value', JSON.stringify(req.value));
		if (req.file) fd.set('file', req.file, 'bestand');
		const r = await post('save', fd);
		if (r.type === 'success')
			return { ok: true, answer: (r.data as { answer?: unknown })?.answer ?? undefined };
		const d = (r.type === 'failure' ? r.data : {}) as Fail;
		return { ok: false, message: d.message, closed: d.closed };
	}

	async function submit(): Promise<SubmitResponse> {
		const r = await post('submit', new FormData());
		if (r.type === 'success') return { ok: true };
		const d = (r.type === 'failure' ? r.data : {}) as Fail;
		return { ok: false, message: d.message, missing: d.missing, closed: d.closed };
	}
</script>

<svelte:head>
	<title>{data.view.gameName} · {data.view.name}</title>
	<meta name="robots" content="noindex, nofollow" />
	<meta name="referrer" content="no-referrer" />
</svelte:head>

<ThemeRoot {theme}>
	<IntakeFlow {config} {theme} view={data.view} {save} {submit} />
</ThemeRoot>
