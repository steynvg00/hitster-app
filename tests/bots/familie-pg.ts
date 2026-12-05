// Wegwerp-Postgres voor de familie-bots (zelfde opzet als in
// verify-familie-beurten.ts): initdb + pg_ctl in een tijdelijke map, eigen
// poort, alleen een unix-socket, Supabase-rollen en -standaardrechten
// nagebootst. Er wordt NIETS in Supabase gedraaid.

import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { RpcClient } from '../../src/lib/server/familie/turns.ts';

process.env.LC_ALL = 'C';
process.env.LANG = 'C';
process.env.PGOPTIONS = '-c client_min_messages=warning';

export type SqlResult = { ok: boolean; out: string; err: string };

export function createPg() {
	const dir = mkdtempSync(join(tmpdir(), 'familie-pg-'));
	const dataDir = join(dir, 'data');
	const port = String(58000 + Math.floor(Math.random() * 2000));
	let started = false;

	function cleanup() {
		if (started)
			spawnSync('pg_ctl', ['-D', dataDir, '-m', 'immediate', 'stop'], { stdio: 'ignore' });
		rmSync(dir, { recursive: true, force: true });
	}
	process.on('exit', cleanup);
	process.on('SIGINT', () => process.exit(130));

	function psqlArgs(extra: string[]): string[] {
		return [
			'-h',
			dir,
			'-p',
			port,
			'-U',
			'postgres',
			'-d',
			'postgres',
			'-X',
			'-q',
			'-At',
			'-v',
			'ON_ERROR_STOP=1',
			...extra
		];
	}

	function sql(text: string, role?: string): SqlResult {
		const full = role ? `SET ROLE ${role};\n${text}` : text;
		const r = spawnSync('psql', psqlArgs(['-c', full]), { encoding: 'utf8' });
		return { ok: r.status === 0, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() };
	}

	function sqlAsync(text: string, role?: string): Promise<SqlResult> {
		const full = role ? `SET ROLE ${role};\n${text}` : text;
		return new Promise((resolve) => {
			const p = spawn('psql', psqlArgs(['-c', full]));
			let out = '';
			let err = '';
			p.stdout.on('data', (d) => (out += d));
			p.stderr.on('data', (d) => (err += d));
			p.on('close', (code) => resolve({ ok: code === 0, out: out.trim(), err: err.trim() }));
		});
	}

	function which(bin: string): boolean {
		return spawnSync('which', [bin], { encoding: 'utf8' }).status === 0;
	}

	function boot(): { ok: boolean; err: string } {
		for (const b of ['initdb', 'pg_ctl', 'psql'])
			if (!which(b)) return { ok: false, err: `'${b}' niet gevonden (brew install postgresql@16)` };
		const init = spawnSync(
			'initdb',
			['-D', dataDir, '-A', 'trust', '-U', 'postgres', '-E', 'UTF8', '--locale=C', '--no-sync'],
			{ encoding: 'utf8' }
		);
		if (init.status !== 0) return { ok: false, err: init.stderr };
		const start = spawnSync(
			'pg_ctl',
			[
				'-D',
				dataDir,
				'-l',
				join(dir, 'log'),
				'-w',
				'-o',
				`-k ${dir} -p ${port} -c listen_addresses=''`,
				'start'
			],
			{ encoding: 'utf8' }
		);
		if (start.status !== 0)
			return { ok: false, err: start.stderr + readFileSync(join(dir, 'log'), 'utf8') };
		started = true;
		const b = sql(`
			CREATE ROLE anon NOLOGIN;
			CREATE ROLE authenticated NOLOGIN;
			CREATE ROLE service_role NOLOGIN BYPASSRLS;
			GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
			ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
			ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
			ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
			CREATE PUBLICATION supabase_realtime;
		`);
		return { ok: b.ok, err: b.err };
	}

	function applyFile(path: string): SqlResult {
		const r = spawnSync('psql', psqlArgs(['-f', path]), { encoding: 'utf8' });
		return { ok: r.status === 0, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() };
	}

	return { port, boot, sql, sqlAsync, applyFile };
}

export function lit(v: unknown, key = ''): string {
	if (v === null || v === undefined) return 'NULL';
	if (typeof v === 'number') return String(v);
	if (typeof v === 'boolean') return v ? 'true' : 'false';
	// uuid[]-parameters (p_…_ids) als Postgres-array, de rest als jsonb.
	if (Array.isArray(v) && key.endsWith('_ids'))
		return `ARRAY[${v.map((x) => lit(x)).join(', ')}]::uuid[]`;
	if (typeof v === 'object') return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
	return `'${String(v).replace(/'/g, "''")}'`;
}

export function rpcSql(fn: string, args: Record<string, unknown> = {}): string {
	const named = Object.entries(args).map(([k, v]) => `${k} => ${lit(v, k)}`);
	return `SELECT public.${fn}(${named.join(', ')})::text;`;
}

/** De rpc-interface van de servercode, via psql in een gegeven rol. */
export function rpcClient(pg: ReturnType<typeof createPg>, role = 'service_role'): RpcClient {
	return {
		rpc(fn, args = {}) {
			const r = pg.sql(rpcSql(fn, args), role);
			if (!r.ok) return Promise.resolve({ data: null, error: { message: r.err } });
			return Promise.resolve({ data: r.out === '' ? null : JSON.parse(r.out), error: null });
		}
	};
}

/** Zelfde, maar asynchroon (voor gelijktijdige aanroepen). */
export function rpcClientAsync(pg: ReturnType<typeof createPg>, role = 'service_role'): RpcClient {
	return {
		async rpc(fn, args = {}) {
			const r = await pg.sqlAsync(rpcSql(fn, args), role);
			if (!r.ok) return { data: null, error: { message: r.err } };
			return { data: r.out === '' ? null : JSON.parse(r.out), error: null };
		}
	};
}
