/**
 * Familie-editie · Supabase-clients.
 *
 * Eigen, ongetypeerde clients in plaats van $lib/server/supabase: die zijn
 * getypeerd op het M!XUP-schema (Functions = never) en de familie-editie
 * verandert dat schema bewust niet. Zelfde sleutels, zelfde regels:
 *   admin  service role, alleen server, voor alle familie_*-RPC's
 *   anon   alleen familie_tv_state()
 */
import { createClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY } from '$env/static/public';
import { SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';
import type { RpcClient } from './turns';

const opts = { auth: { persistSession: false, autoRefreshToken: false } };

export function familieAdmin(): RpcClient {
	return createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, opts);
}

export function familieAnon(): RpcClient {
	return createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, opts);
}
