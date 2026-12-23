/**
 * Familie-editie · Supabase-clients.
 *
 * Eigen, ongetypeerde clients in plaats van $lib/server/supabase: die zijn
 * getypeerd op het M!XUP-schema (Functions = never) en de familie-editie
 * verandert dat schema bewust niet. Zelfde sleutels, zelfde regels:
 *   admin  service role, alleen server, voor alle familie_*-RPC's
 *   anon   alleen familie_tv_state()
 * Plus de privé-bucket voor formulierfoto's (alleen via de service role) en
 * het geheim waarmee de server foto-URL's ondertekent.
 */
import { createClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY } from '$env/static/public';
import { COOKIE_SECRET, SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';
import type { RpcClient } from './turns';
import { PHOTO_BUCKET, type PhotoStore } from './photos';
import { MEDIA_BUCKET, type MediaStore } from '../builder/media';

const opts = { auth: { persistSession: false, autoRefreshToken: false } };

export function familieAdmin(): RpcClient {
	return createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, opts);
}

export function familieAnon(): RpcClient {
	return createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, opts);
}

/** De privé-bucket familie-fotos. Alleen de server komt erbij (service role). */
export function familiePhotoStore(): PhotoStore {
	const bucket = () =>
		createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, opts).storage.from(PHOTO_BUCKET);
	return {
		async put(name, bytes) {
			const { error } = await bucket().upload(name, bytes, {
				contentType: 'image/jpeg',
				upsert: false
			});
			if (error) throw new Error(`foto opslaan: ${error.message}`);
		},
		async get(name) {
			const { data, error } = await bucket().download(name);
			if (error || !data) return null;
			return new Uint8Array(await data.arrayBuffer());
		},
		async remove(names) {
			if (names.length) await bucket().remove(names);
		}
	};
}

/** Geheim voor de foto-URL's; photos.ts leidt er een eigen sleutel van af. */
export const familiePhotoSecret = (): string => COOKIE_SECRET;

/** De privé-bucket builder-media (spraakopnames, 0087). Alleen de server. */
export function familieMediaStore(): MediaStore {
	const bucket = () =>
		createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, opts).storage.from(MEDIA_BUCKET);
	return {
		async put(name, bytes, contentType) {
			const { error } = await bucket().upload(name, bytes, { contentType, upsert: false });
			if (error) throw new Error(`opname opslaan: ${error.message}`);
		},
		async get(name) {
			const { data, error } = await bucket().download(name);
			if (error || !data) return null;
			return new Uint8Array(await data.arrayBuffer());
		},
		async remove(names) {
			if (names.length) await bucket().remove(names);
		}
	};
}
