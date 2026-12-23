/**
 * Concept-antwoord van een mediaveld in de browser: het opgeslagen bestand
 * (ondertekende URL), of een nieuw bestand dat bij Volgende geüpload wordt.
 */
import type { MediaView } from '../types';

export type MediaDraft =
	| { kind: 'existing'; view: MediaView }
	| { kind: 'new'; blob: Blob; url: string; seconds?: number };

export const isMediaDraft = (v: unknown): v is MediaDraft =>
	!!v &&
	typeof v === 'object' &&
	((v as MediaDraft).kind === 'existing' || (v as MediaDraft).kind === 'new');

export function mediaSrc(v: unknown): string | null {
	if (!isMediaDraft(v)) return null;
	return v.kind === 'new' ? v.url : v.view.src;
}

/**
 * Foto kleiner maken in de browser (langste zijde 2000 px, JPEG): scheelt
 * uploadtijd op mobiel internet en haalt de metadata er al uit. De server
 * verwerkt hem daarna toch opnieuw. Lukt het niet, dan gaat het origineel.
 */
export async function shrinkPhoto(file: Blob, max = 2000): Promise<Blob> {
	try {
		const bmp = await createImageBitmap(file);
		const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
		const w = Math.round(bmp.width * scale);
		const h = Math.round(bmp.height * scale);
		const c = document.createElement('canvas');
		c.width = w;
		c.height = h;
		const ctx = c.getContext('2d');
		if (!ctx) return file;
		ctx.drawImage(bmp, 0, 0, w, h);
		bmp.close?.();
		const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.88));
		return out ?? file;
	} catch {
		return file;
	}
}
