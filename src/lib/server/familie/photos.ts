/**
 * Familie-editie · foto's uit het formulier: verwerken, bewaren, tonen.
 *
 *   verwerken   processPhoto(): hercoderen met sharp. Draait de foto rechtop
 *               (EXIF-oriëntatie), verkleint tot hooguit 1200 px aan de
 *               langste kant en schrijft een JPEG ZONDER metadata: geen EXIF,
 *               geen GPS-locatie, geen camera, geen datum.
 *   bewaren     onder een willekeurige naam (32 hex + .jpg) in de privé-
 *               bucket familie-fotos. In de database staat `store:<naam>`.
 *               De naam zegt niets over wie erop staat.
 *   tonen       alleen via een ondertekende URL /familie/foto/<naam>.<exp>.<sig>
 *               die de server uitgeeft bij een challenge-item of bij het eigen
 *               formulier. HMAC-SHA256 met een eigen sleutel (afgeleid van
 *               COOKIE_SECRET), geldig 5–10 minuten. Zonder geldige
 *               ondertekening: 403. Binnen hetzelfde blok van 5 minuten is de
 *               URL gelijk, zodat de browser hem kan cachen terwijl de TV
 *               ververst.
 *
 * Geen $env-imports: het geheim en de opslag komen als parameter binnen, zodat
 * tests/bots/verify-familie-form.ts deze code direct kan draaien.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import sharp from 'sharp';

export const PHOTO_BUCKET = 'familie-fotos';
export const PHOTO_MAX_PX = 1200;
/** Grootste upload die de server nog wil verwerken (na verkleinen in de browser). */
export const PHOTO_MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
/** Lengte van een tijdsblok; een URL is 1–2 blokken geldig. */
export const PHOTO_URL_BLOCK_MS = 5 * 60 * 1000;

const STORED = /^store:([0-9a-f]{32}\.jpg)$/;
const OBJECT_NAME = /^[0-9a-f]{32}\.jpg$/;

/** Opslag voor de foto's. In productie de privé-bucket, in de bot een Map. */
export interface PhotoStore {
	put(name: string, bytes: Uint8Array): Promise<void>;
	get(name: string): Promise<Uint8Array | null>;
	remove(names: string[]): Promise<void>;
}

export function newObjectName(): string {
	return `${randomBytes(16).toString('hex')}.jpg`;
}

export function storedValue(name: string): string {
	if (!OBJECT_NAME.test(name)) throw new Error('ongeldige objectnaam');
	return `store:${name}`;
}

/** `store:<naam>` → naam; al het andere (PLACEHOLDER-paden, zinnen) → null. */
export function objectNameOf(value: string): string | null {
	return STORED.exec(value)?.[1] ?? null;
}

// ── verwerken ────────────────────────────────────────────────────────────────

export type ProcessedPhoto = { bytes: Buffer; width: number; height: number };

/** Hercoderen zonder metadata. Geen (leesbare) afbeelding: null. */
export async function processPhoto(input: Uint8Array): Promise<ProcessedPhoto | null> {
	if (input.byteLength === 0 || input.byteLength > PHOTO_MAX_UPLOAD_BYTES) return null;
	try {
		const { data, info } = await sharp(input, { failOn: 'error', limitInputPixels: 80_000_000 })
			.rotate() // EXIF-oriëntatie toepassen vóór de metadata verdwijnt
			.resize({
				width: PHOTO_MAX_PX,
				height: PHOTO_MAX_PX,
				fit: 'inside',
				withoutEnlargement: true
			})
			.flatten({ background: '#ffffff' }) // transparante PNG → witte achtergrond
			.jpeg({ quality: 82, mozjpeg: true })
			// Geen withMetadata()/keepExif(): sharp schrijft dan niets mee.
			.toBuffer({ resolveWithObject: true });
		return { bytes: data, width: info.width, height: info.height };
	} catch {
		return null;
	}
}

// ── ondertekenen ─────────────────────────────────────────────────────────────

function key(secret: string): Buffer {
	if (!secret) throw new Error('geen geheim voor foto-URL’s');
	return createHmac('sha256', secret).update('familie-foto-url-v1').digest();
}

function mac(secret: string, payload: string): string {
	return createHmac('sha256', key(secret)).update(payload).digest('base64url');
}

/** Ondertekende URL voor één object. Geldig tot het einde van het volgende blok. */
export function signPhotoUrl(name: string, secret: string, now = Date.now()): string {
	if (!OBJECT_NAME.test(name)) throw new Error('ongeldige objectnaam');
	const exp = (Math.floor(now / PHOTO_URL_BLOCK_MS) + 2) * PHOTO_URL_BLOCK_MS;
	const payload = `${name.slice(0, 32)}.${exp.toString(36)}`;
	return `/familie/foto/${payload}.${mac(secret, payload)}`;
}

/** Het token uit de URL controleren. Geldig: de objectnaam; anders null. */
export function verifyPhotoToken(token: string, secret: string, now = Date.now()): string | null {
	const m = /^([0-9a-f]{32})\.([0-9a-z]{1,12})\.([A-Za-z0-9_-]{43})$/.exec(token);
	if (!m) return null;
	const [, hex, expRaw, sig] = m;
	const payload = `${hex}.${expRaw}`;
	const want = Buffer.from(mac(secret, payload));
	const got = Buffer.from(sig);
	if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
	const exp = parseInt(expRaw, 36);
	if (!Number.isFinite(exp) || now >= exp) return null;
	return `${hex}.jpg`;
}

/** Wat een <img src> krijgt: opgeslagen foto's ondertekend, de rest ongewijzigd. */
export function photoSrc(value: string, secret: string, now = Date.now()): string {
	const name = objectNameOf(value);
	return name ? signPhotoUrl(name, secret, now) : value;
}

/** Items van een challenge (console, TV) klaarmaken voor de browser. */
export function signItems<T extends { kind: string; value: string }>(
	items: T[],
	secret: string,
	now = Date.now()
): T[] {
	return items.map((it) =>
		it.kind === 'photo' ? { ...it, value: photoSrc(it.value, secret, now) } : it
	);
}

// ── serveren ─────────────────────────────────────────────────────────────────

/**
 * GET /familie/foto/[token]. Zonder geldige ondertekening (vervalst, verlopen,
 * ander geheim, rommel): 403 en geen enkele byte van de foto.
 */
export async function servePhoto(
	token: string,
	deps: { store: PhotoStore; secret: string; now?: number }
): Promise<Response> {
	const now = deps.now ?? Date.now();
	const name = verifyPhotoToken(token, deps.secret, now);
	if (!name) return new Response('Geen toegang', { status: 403 });
	const bytes = await deps.store.get(name);
	if (!bytes) return new Response('Niet gevonden', { status: 404 });
	const exp = parseInt(token.split('.')[1], 36);
	const maxAge = Math.max(0, Math.floor((exp - now) / 1000));
	return new Response(bytes as BodyInit, {
		status: 200,
		headers: {
			'content-type': 'image/jpeg',
			'cache-control': `private, max-age=${maxAge}`,
			'x-content-type-options': 'nosniff',
			'referrer-policy': 'no-referrer'
		}
	});
}
