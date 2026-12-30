import type { SubmitFunction } from '@sveltejs/kit';

type Antwoord = { error?: string; existingTagUrl?: string } | undefined;

/**
 * Houdt bij of een wijziging is bewaard. Geef `bewaar.stuur()` aan use:enhance; de velden blijven
 * daarna staan zoals ze zijn.
 */
export class Bewaar {
	bezig = $state(0);
	gelukt = $state(false);
	fout = $state('');
	link = $state('');
	#klok: ReturnType<typeof setTimeout> | undefined;

	stuur(vooraf?: (o: { formData: FormData }) => void, na?: (ok: boolean) => void): SubmitFunction {
		return ({ formData }) => {
			vooraf?.({ formData });
			this.bezig++;
			this.gelukt = false;
			return async ({ result, update }) => {
				await update({ reset: false });
				this.bezig--;
				const ok = result.type === 'success' || result.type === 'redirect';
				const antwoord = result.type === 'failure' ? (result.data as Antwoord) : undefined;
				this.fout = ok ? '' : (antwoord?.error ?? 'Bewaren lukte niet. Probeer het nog eens.');
				this.link = antwoord?.existingTagUrl ?? '';
				this.gelukt = ok;
				clearTimeout(this.#klok);
				this.#klok = setTimeout(() => (this.gelukt = false), 1800);
				na?.(ok);
			};
		};
	}
}
