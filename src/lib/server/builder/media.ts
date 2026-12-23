/**
 * Game builder · spraakopnames uit het formulier: bewaren en tonen.
 *
 * Zelfde opzet als de foto's (src/lib/server/familie/photos.ts):
 *   bewaren  onder een willekeurige naam (32 hex + extensie) in de privé-
 *            bucket builder-media. In de database staat `audio:<naam>`.
 *   tonen    alleen via een ondertekende, kortlevende URL
 *            /familie/media/<hex>.<ext>.<exp>.<sig>; anders 403.
 *
 * Het bestand wordt niet hercodeerd (geen ffmpeg op Vercel); we controleren
 * het type aan de eerste bytes en de grootte. Audio bevat geen GPS of foto's.
 *
 * Geen $env-imports (bots draaien deze code direct).
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const MEDIA_BUCKET = 'builder-media';
export const AUDIO_MAX_BYTES = 3 * 1024 * 1024;
const BLOCK_MS = 5 * 60 * 1000;

export type AudioExt = 'm4a' | 'webm' | 'ogg' | 'mp3';
export const AUDIO_TYPES: Record<AudioExt, string> = {
	m4a: 'audio/mp4',
	webm: 'audio/webm',
	ogg: 'audio/ogg',
	mp3: 'audio/mpeg'
};

const STORED = /^audio:([0-9a-f]{32}\.(m4a|webm|ogg|mp3))$/;
const NAME = /^[0-9a-f]{32}\.(m4a|webm|ogg|mp3)$/;

export interface MediaStore {
	put(name: string, bytes: Uint8Array, contentType: string): Promise<void>;
	get(name: string): Promise<Uint8Array | null>;
	remove(names: string[]): Promise<void>;
}

/** Soort audio aan de eerste bytes; geen herkenbare audio: null. */
export function sniffAudio(b: Uint8Array): AudioExt | null {
	if (b.byteLength < 12 || b.byteLength > AUDIO_MAX_BYTES) return null;
	const s = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));
	if (s(4, 4) === 'ftyp') return 'm4a';
	if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm';
	if (s(0, 4) === 'OggS') return 'ogg';
	if (s(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'mp3';
	return null;
}

export function newAudioName(ext: AudioExt): string {
	return `${randomBytes(16).toString('hex')}.${ext}`;
}

export function audioValue(name: string): string {
	if (!NAME.test(name)) throw new Error('ongeldige objectnaam');
	return `audio:${name}`;
}

export function audioNameOf(value: unknown): string | null {
	return typeof value === 'string' ? (STORED.exec(value)?.[1] ?? null) : null;
}

function key(secret: string): Buffer {
	if (!secret) throw new Error('geen geheim voor media-URL’s');
	return createHmac('sha256', secret).update('builder-media-url-v1').digest();
}
const mac = (secret: string, payload: string) =>
	createHmac('sha256', key(secret)).update(payload).digest('base64url');

export function signMediaUrl(name: string, secret: string, now = Date.now()): string {
	if (!NAME.test(name)) throw new Error('ongeldige objectnaam');
	const exp = (Math.floor(now / BLOCK_MS) + 2) * BLOCK_MS;
	const payload = `${name}.${exp.toString(36)}`;
	return `/familie/media/${payload}.${mac(secret, payload)}`;
}

export function verifyMediaToken(token: string, secret: string, now = Date.now()): string | null {
	const m = /^([0-9a-f]{32}\.(?:m4a|webm|ogg|mp3))\.([0-9a-z]{1,12})\.([A-Za-z0-9_-]{43})$/.exec(
		token
	);
	if (!m) return null;
	const [, name, expRaw, sig] = m;
	const want = Buffer.from(mac(secret, `${name}.${expRaw}`));
	const got = Buffer.from(sig);
	if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
	const exp = parseInt(expRaw, 36);
	if (!Number.isFinite(exp) || now >= exp) return null;
	return name;
}

export async function serveMedia(
	token: string,
	deps: { store: MediaStore; secret: string; now?: number }
): Promise<Response> {
	const now = deps.now ?? Date.now();
	const name = verifyMediaToken(token, deps.secret, now);
	if (!name) return new Response('Geen toegang', { status: 403 });
	const bytes = await deps.store.get(name);
	if (!bytes) return new Response('Niet gevonden', { status: 404 });
	const ext = name.split('.')[1] as AudioExt;
	return new Response(bytes as BodyInit, {
		status: 200,
		headers: {
			'content-type': AUDIO_TYPES[ext],
			'cache-control': 'private, max-age=300',
			'x-content-type-options': 'nosniff',
			'referrer-policy': 'no-referrer',
			'accept-ranges': 'none'
		}
	});
}
