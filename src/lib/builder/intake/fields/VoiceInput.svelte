<script lang="ts">
	/**
	 * voice: opnemen met MediaRecorder, hooguit maxSeconds (standaard 30).
	 * iOS Safari neemt op als audio/mp4 (AAC), Chrome/Firefox als webm/ogg; de
	 * server herkent het formaat aan de bytes. Terugluisteren en opnieuw kan.
	 */
	import { onDestroy } from 'svelte';
	import { Mic, Square, RotateCcw } from 'lucide-svelte';
	import type { FieldOf } from '../types';
	import { isMediaDraft, mediaSrc, type MediaDraft } from './media';

	let { field, value = $bindable() }: { field: FieldOf<'voice'>; value: unknown } = $props();

	const max = $derived(field.maxSeconds ?? 30);
	const supported =
		typeof window !== 'undefined' &&
		'MediaRecorder' in window &&
		!!navigator.mediaDevices?.getUserMedia;

	let phase = $state<'idle' | 'recording' | 'error'>('idle');
	let seconds = $state(0);
	let problem = $state('');
	let rec: MediaRecorder | null = null;
	let stream: MediaStream | null = null;
	let chunks: Blob[] = [];
	let started = 0;
	let tick: ReturnType<typeof setInterval> | null = null;

	const src = $derived(mediaSrc(value));
	const length = $derived(
		isMediaDraft(value)
			? value.kind === 'new'
				? (value.seconds ?? 0)
				: (value.view.seconds ?? 0)
			: 0
	);

	function pickType(): string | undefined {
		for (const t of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'])
			if (MediaRecorder.isTypeSupported?.(t)) return t;
		return undefined;
	}

	async function start() {
		problem = '';
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch {
			phase = 'error';
			problem =
				'De microfoon mag niet aan. Sta de microfoon toe in je instellingen en probeer het nog eens.';
			return;
		}
		const type = pickType();
		rec = new MediaRecorder(
			stream,
			type ? { mimeType: type, audioBitsPerSecond: 64000 } : undefined
		);
		chunks = [];
		rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
		rec.onstop = done;
		rec.start(250);
		started = performance.now();
		seconds = 0;
		phase = 'recording';
		tick = setInterval(() => {
			seconds = (performance.now() - started) / 1000;
			if (seconds >= max) stop();
		}, 200);
	}

	function stop() {
		if (tick) clearInterval(tick);
		tick = null;
		if (rec && rec.state !== 'inactive') rec.stop();
	}

	function done() {
		const secs = Math.min(max, (performance.now() - started) / 1000);
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
		phase = 'idle';
		if (!chunks.length || secs < 0.5) {
			problem = 'Dat was te kort. Probeer het nog eens.';
			return;
		}
		const blob = new Blob(chunks, { type: rec?.mimeType || chunks[0].type });
		const prev = value as MediaDraft | undefined;
		if (prev?.kind === 'new') URL.revokeObjectURL(prev.url);
		value = {
			kind: 'new',
			blob,
			url: URL.createObjectURL(blob),
			seconds: Math.round(secs * 10) / 10
		} satisfies MediaDraft;
	}

	onDestroy(() => {
		if (tick) clearInterval(tick);
		if (rec && rec.state !== 'inactive') {
			rec.onstop = null;
			rec.stop();
		}
		stream?.getTracks().forEach((t) => t.stop());
	});
</script>

<div class="bi-stack">
	{#if !supported}
		<p class="bi-error">Opnemen lukt niet in deze browser. Sla deze vraag gerust over.</p>
	{:else if phase === 'recording'}
		<div class="bi-rec" aria-live="polite">
			<span class="bi-rec__dot" aria-hidden="true"></span>
			<span>Opname loopt · {Math.floor(seconds)} van {max} seconden</span>
		</div>
		<div class="bi-rec__bar" aria-hidden="true">
			<span style="width: {(seconds / max) * 100}%"></span>
		</div>
		<button type="button" class="bi-btn bi-btn--primary bi-btn--wide" onclick={stop}
			><Square size={24} /> Stop</button
		>
	{:else}
		{#if src}
			<audio class="bi-audio" controls preload="metadata" {src}></audio>
			<p class="bi-hint">Je opname: {Math.round(length)} seconden.</p>
		{/if}
		<button
			type="button"
			class="bi-btn {src ? 'bi-btn--secondary' : 'bi-btn--primary'} bi-btn--wide"
			onclick={start}
		>
			{#if src}<RotateCcw size={24} /> Opnieuw opnemen{:else}<Mic size={26} /> Start opname{/if}
		</button>
	{/if}
	{#if problem}<p class="bi-error" role="alert">{problem}</p>{/if}
</div>

<style>
	.bi-rec {
		display: flex;
		align-items: center;
		gap: 12px;
		font-weight: 700;
	}
	.bi-rec__dot {
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: var(--b-danger);
		animation: bi-blink 1s infinite;
	}
	.bi-rec__bar {
		height: 12px;
		border-radius: 6px;
		background: var(--b-input);
		overflow: hidden;
	}
	.bi-rec__bar span {
		display: block;
		height: 100%;
		background: var(--b-mark);
	}
	.bi-audio {
		width: 100%;
		height: 54px;
	}
	@keyframes bi-blink {
		50% {
			opacity: 0.3;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bi-rec__dot {
			animation: none;
		}
	}
</style>
