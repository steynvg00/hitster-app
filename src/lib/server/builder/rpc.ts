/**
 * De database-interface van de builder-servercode: alleen `.rpc()`, ongetypeerd.
 * In productie een Supabase-client (db.ts), in de bots psql op een
 * wegwerp-Postgres (tests/bots/builder-pg.ts).
 */
export type RpcClient = {
	rpc(
		fn: string,
		args?: Record<string, unknown>
	): PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

export const isUuid = (v: unknown): v is string =>
	typeof v === 'string' &&
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
