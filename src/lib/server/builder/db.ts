/**
 * Game builder · Supabase-clients.
 *
 * Eigen, ongetypeerde clients in plaats van $lib/server/supabase: die zijn
 * getypeerd op het M!XTER-schema (Functions = never) en de builder verandert
 * dat schema bewust niet. Zelfde sleutels, zelfde regels:
 *   admin  service role, alleen server, voor alle builder_*-RPC's
 *   anon   alleen builder_tv_state() en builder_spin_latest()
 * Plus de privé-buckets voor foto's en opnames (alleen via de service role) en
 * het geheim waarmee de server media-URL's ondertekent.
 */
import { createClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY } from '$env/static/public';
import { COOKIE_SECRET, SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';
import type { RpcClient } from './rpc';
import { PHOTO_BUCKET, type PhotoStore } from './photos';
import { MEDIA_BUCKET, type MediaStore } from './media';

const opts = { auth: { persistSession: false, autoRefreshToken: false } };

export function builderAdmin(): RpcClient {
	return createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, opts);
}

export function builderAnon(): RpcClient {
	return createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, opts);
}

function bucket(name: string) {
	return createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, opts).storage.from(name);
}

/** De privé-bucket builder-fotos. Alleen de server komt erbij (service role). */
export function builderPhotoStore(): PhotoStore {
	return {
		async put(name, bytes) {
			const { error } = await bucket(PHOTO_BUCKET).upload(name, bytes, {
				contentType: 'image/jpeg',
				upsert: false
			});
			if (error) throw new Error(`foto opslaan: ${error.message}`);
		},
		async get(name) {
			const { data, error } = await bucket(PHOTO_BUCKET).download(name);
			if (error || !data) return null;
			return new Uint8Array(await data.arrayBuffer());
		},
		async remove(names) {
			if (names.length) await bucket(PHOTO_BUCKET).remove(names);
		}
	};
}

/** De privé-bucket builder-media (spraakopnames). Alleen de server. */
export function builderMediaStore(): MediaStore {
	return {
		async put(name, bytes, contentType) {
			const { error } = await bucket(MEDIA_BUCKET).upload(name, bytes, {
				contentType,
				upsert: false
			});
			if (error) throw new Error(`opname opslaan: ${error.message}`);
		},
		async get(name) {
			const { data, error } = await bucket(MEDIA_BUCKET).download(name);
			if (error || !data) return null;
			return new Uint8Array(await data.arrayBuffer());
		},
		async remove(names) {
			if (names.length) await bucket(MEDIA_BUCKET).remove(names);
		}
	};
}

/** Geheim voor de media-URL's; photos.ts en media.ts leiden er eigen sleutels van af. */
export const builderSecret = (): string => COOKIE_SECRET;
