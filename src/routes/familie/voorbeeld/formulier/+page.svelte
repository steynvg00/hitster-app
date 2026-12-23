<script lang="ts">
	/**
	 * Dev-only demo van het intakeformulier: alle 28 veldtypes, opslaan in het
	 * geheugen van de browser (de echte server-validatie draait hier ook, via
	 * het gedeelde veldregister).
	 *
	 *   ?formulier=familie   het echte familieformulier (2 vragen)
	 *   ?fout=1              elke tweede keer opslaan mislukt (foutscherm testen)
	 *   ?dicht=1             formulier is al dicht
	 *   ?verstuurd=1         al verstuurd: opent op het controlescherm
	 */
	import { page } from '$app/state';
	import ThemeRoot from '$lib/builder/ThemeRoot.svelte';
	import { WINTERBERG } from '$lib/builder/themes/winterberg';
	import IntakeFlow, {
		type SaveRequest,
		type SaveResponse
	} from '$lib/builder/intake/IntakeFlow.svelte';
	import { INTAKES } from '$lib/builder/intake/winterberg';
	import { isMedia, validateField } from '$lib/builder/intake/fields';
	import type { IntakeView } from '$lib/builder/intake/types';

	const q = page.url.searchParams;
	const config = INTAKES[q.get('formulier') ?? 'demo'] ?? INTAKES.demo;
	const people = [
		{ id: 'p1', name: 'Oma Riet' },
		{ id: 'p2', name: 'Opa Henk' },
		{ id: 'p3', name: 'Steyn' },
		{ id: 'p4', name: 'Lotte' },
		{ id: 'p5', name: 'Bram' }
	];
	const view: IntakeView = {
		name: 'Oma Riet',
		gameName: 'Winterberg 2027',
		open: q.get('dicht') !== '1',
		submitted: q.get('verstuurd') === '1',
		position: 0,
		answers: {},
		people,
		selfId: 'p1'
	};
	let calls = 0;

	async function save(req: SaveRequest): Promise<SaveResponse> {
		await new Promise((r) => setTimeout(r, 250));
		if (q.get('fout') === '1' && ++calls % 2 === 1) return { ok: false };
		const f = config.fields.find((x) => x.id === req.fieldId)!;
		if (req.mode !== 'set') return { ok: true };
		const m = isMedia(f);
		if (m && req.file) {
			const src = URL.createObjectURL(req.file);
			return { ok: true, answer: m === 'audio' ? { src, seconds: req.value } : { src } };
		}
		const v = validateField(f, req.value, { people, selfId: 'p1' });
		return v.ok ? { ok: true, answer: v.value } : { ok: false, message: v.message };
	}
</script>

<svelte:head><title>Voorbeeld · intakeformulier</title></svelte:head>

<ThemeRoot theme={WINTERBERG}>
	<IntakeFlow {config} theme={WINTERBERG} {view} {save} submit={async () => ({ ok: true })} />
</ThemeRoot>
