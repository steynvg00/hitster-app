/**
 * Game builder · de kern, server-side (migratie 0083_builder_kern.sql).
 *
 * Dunne laag over de RPC's: tokens en verzoeknummers maakt de server hier
 * (crypto), de regels zelf staan in de database (fases, rechten, punten in
 * één transactie met de geschiedenis, pogingen met eigen nummer en eindtijd).
 *
 * Wie de host is, komt ALTIJD van de ingelogde gebruiker (locals.user.id),
 * nooit uit een formulier. Elke host-functie neemt die als `host`.
 *
 * Geen $env-imports: de database-client komt als parameter binnen, zodat
 * tests/bots/verify-builder-kern.ts deze code direct kan draaien.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import type { RpcClient } from './rpc.ts';
import type { PhotoStore } from './photos.ts';
import type { MediaStore } from './media.ts';

export type Phase = 'klaar' | 'open' | 'bezig' | 'gepauzeerd' | 'afgelopen';
export type Role = 'speler' | 'op_afstand';
export type InviteStatus = 'verstuurd' | 'gezien' | 'komt' | 'komt_niet' | 'op_afstand';

export type Reason =
	| 'bad_input'
	| 'not_found'
	| 'wrong_phase'
	| 'conflict'
	| 'taken'
	| 'attempt_closed'
	| 'reason_required'
	| 'no_timer'
	| 'nothing_to_reset'
	| 'cannot_undo'
	| 'remote_player'
	| 'db_error';

export type Fail = { ok: false; reason: Reason };
export type Ok<T = object> = { ok: true } & T;
export type R<T = object> = Ok<T> | Fail;

const TOKEN = /^[0-9a-f]{64}$/;
export const isToken = (v: unknown): v is string => typeof v === 'string' && TOKEN.test(v);
export const newToken = () => randomBytes(32).toString('hex');
export const newRequestId = () => randomUUID();

async function call<T>(db: RpcClient, fn: string, args: Record<string, unknown>): Promise<R<T>> {
	const { data, error } = await db.rpc(fn, args);
	if (error || !data) return { ok: false, reason: 'db_error' };
	const r = data as { ok: boolean; reason?: Reason } & T;
	return r.ok ? (r as Ok<T>) : { ok: false, reason: r.reason ?? 'db_error' };
}

async function read<T>(
	db: RpcClient,
	fn: string,
	args: Record<string, unknown>
): Promise<T | null> {
	const { data, error } = await db.rpc(fn, args);
	if (error) throw new Error(`${fn}: ${error.message}`);
	return (data as T | null) ?? null;
}

// ── vrienden ────────────────────────────────────────────────────────────────

export type Friend = {
	id: string;
	name: string;
	pass_token: string;
	archived?: boolean;
	push?: boolean;
};

export const addFriend = (db: RpcClient, host: string, name: string) =>
	call<{ friend: Friend }>(db, 'builder_friend_add', {
		p_host: host,
		p_name: name,
		p_token: newToken()
	});

export const updateFriend = (
	db: RpcClient,
	host: string,
	friend: string,
	patch: { name?: string; archived?: boolean }
) =>
	call(db, 'builder_friend_update', {
		p_host: host,
		p_friend: friend,
		p_name: patch.name ?? null,
		p_archived: patch.archived ?? null
	});

export const listFriends = async (db: RpcClient, host: string) =>
	(await read<Friend[]>(db, 'builder_friends_list', { p_host: host })) ?? [];

export type PushSubscription = { endpoint: string; p256dh: string; auth: string };
export const subscribePush = (db: RpcClient, passToken: string, sub: PushSubscription) =>
	isToken(passToken)
		? call(db, 'builder_push_subscribe', { p_pass_token: passToken, p: sub })
		: Promise.resolve<Fail>({ ok: false, reason: 'not_found' });

export const setHostLink = (db: RpcClient, host: string, slug: string, gameId: string | null) =>
	call(db, 'builder_host_link_set', { p_host: host, p_slug: slug, p_game: gameId });

export const resolveHostLink = (db: RpcClient, slug: string) =>
	/^[a-z0-9-]{3,40}$/.test(slug)
		? read<string>(db, 'builder_host_link_resolve', { p_slug: slug })
		: Promise.resolve(null);

// ── spellen ─────────────────────────────────────────────────────────────────

export type NewGame = {
	host: string;
	type: string;
	name: string;
	label?: string | null;
	theme?: string | null;
	setup?: Record<string, unknown>;
	teams: { slug: string; name: string; color?: string | null }[];
};

export const createGame = (db: RpcClient, g: NewGame) =>
	call<{ game_id: string }>(db, 'builder_game_create', { p: g });

export const saveSetup = (
	db: RpcClient,
	host: string,
	gameId: string,
	setup: Record<string, unknown>,
	name?: string
) =>
	call<{ version: number }>(db, 'builder_game_setup', {
		p_game: gameId,
		p_host: host,
		p_setup: setup,
		p_name: name ?? null
	});

export type GameRow = {
	id: string;
	type: string;
	name: string;
	label: string | null;
	theme: string | null;
	setup: Record<string, unknown>;
	phase: Phase;
	snapshot: Record<string, unknown>;
	version: number;
	played_seconds: number;
	running_since: string | null;
	ends_at: string | null;
	started_at: string | null;
	ended_at: string | null;
	last_activity_at: string;
};
export type TeamRow = {
	id: string;
	slug: string;
	name: string;
	color: string | null;
	position: number;
	score: number;
};
export type PlayerRow = {
	id: string;
	friend_id: string | null;
	team_id: string | null;
	name: string;
	role: Role;
};
export type InviteRow = {
	id: string;
	friend_id: string;
	name: string;
	token: string;
	status: InviteStatus;
};
export type AttemptRow = {
	id: string;
	team_id: string;
	moment: string;
	nr: number;
	started_at: string;
	ends_at: string | null;
};
export type GameState = {
	game: GameRow;
	teams: TeamRow[];
	players: PlayerRow[];
	invites: InviteRow[];
	attempts: AttemptRow[];
};

export const loadGame = (db: RpcClient, host: string, gameId: string) =>
	read<GameState>(db, 'builder_game_load', { p_game: gameId, p_host: host });

export const listGames = async (db: RpcClient, host: string) =>
	(await read<
		{
			id: string;
			type: string;
			name: string;
			label: string | null;
			phase: Phase;
			last_activity_at: string;
			played_seconds: number;
		}[]
	>(db, 'builder_games_list', { p_host: host })) ?? [];

export const setPhase = (
	db: RpcClient,
	host: string,
	gameId: string,
	to: Phase,
	winner?: { teamId?: string | null; label?: string | null }
) =>
	call<{ version: number }>(db, 'builder_game_phase', {
		p_game: gameId,
		p_host: host,
		p_to: to,
		p_actor: host,
		p_winner_team: winner?.teamId ?? null,
		p_winner_label: winner?.label ?? null
	});

export const saveSnapshot = (
	db: RpcClient,
	host: string,
	gameId: string,
	version: number,
	patch: Record<string, unknown>
) =>
	call<{ version: number }>(db, 'builder_snapshot_save', {
		p_game: gameId,
		p_host: host,
		p_version: version,
		p_patch: patch
	});

export const loadBlockState = <T>(db: RpcClient, gameId: string, block: string) =>
	read<{ version: number; state: T }>(db, 'builder_state_load', { p_game: gameId, p_block: block });

export const saveBlockState = (
	db: RpcClient,
	gameId: string,
	block: string,
	version: number,
	state: Record<string, unknown>
) =>
	call<{ version: number }>(db, 'builder_state_save', {
		p_game: gameId,
		p_block: block,
		p_version: version,
		p_state: state
	});

// ── uitnodigen, pasje, wachtkamer ───────────────────────────────────────────

export const invite = (db: RpcClient, host: string, gameId: string, friendId: string) =>
	call<{ invite_id: string; token: string }>(db, 'builder_invite', {
		p_game: gameId,
		p_host: host,
		p_friend: friendId,
		p_token: newToken()
	});

export const uninvite = (db: RpcClient, host: string, gameId: string, friendId: string) =>
	call(db, 'builder_uninvite', { p_game: gameId, p_host: host, p_friend: friendId });

export type InviteView = {
	invite_id: string;
	name: string;
	game_name: string;
	game_type: string;
	theme: string | null;
	phase: Phase;
	status: InviteStatus;
	/** id van het intakeformulier van dit spel (setup.intake.form), of null */
	intake_form: string | null;
};
export const openInvite = (db: RpcClient, token: string) =>
	isToken(token)
		? read<InviteView>(db, 'builder_invite_open', { p_token: token })
		: Promise.resolve(null);

export const respondInvite = (
	db: RpcClient,
	token: string,
	status: 'komt' | 'komt_niet' | 'op_afstand'
) =>
	isToken(token)
		? call(db, 'builder_invite_respond', { p_token: token, p_status: status })
		: Promise.resolve<Fail>({ ok: false, reason: 'not_found' });

export type PassView = {
	friend_id: string;
	name: string;
	game: {
		id: string;
		name: string;
		type: string;
		phase: Phase;
		player: { id: string; role: Role; team_id: string | null } | null;
	} | null;
};
export const openPass = (db: RpcClient, passToken: string) =>
	isToken(passToken)
		? read<PassView>(db, 'builder_pass_open', { p_pass_token: passToken })
		: Promise.resolve(null);

export const join = (db: RpcClient, passToken: string, gameId: string, role?: Role) =>
	isToken(passToken)
		? call<{ player_id: string; role: Role; first: boolean }>(db, 'builder_join', {
				p_pass_token: passToken,
				p_game: gameId,
				p_role: role ?? null
			})
		: Promise.resolve<Fail>({ ok: false, reason: 'not_found' });

export const setPlayer = (
	db: RpcClient,
	host: string,
	gameId: string,
	p: { playerId?: string | null; teamId: string | null; name?: string }
) =>
	call<{ player_id: string }>(db, 'builder_player_set', {
		p_game: gameId,
		p_host: host,
		p_player: p.playerId ?? null,
		p_team: p.teamId,
		p_name: p.name ?? null
	});

// ── pogingen, zetten, ingrepen ──────────────────────────────────────────────

export const startAttempt = (
	db: RpcClient,
	gameId: string,
	teamId: string,
	moment: string,
	seconds: number | null
) =>
	call<{ attempt: AttemptRow }>(db, 'builder_attempt_start', {
		p_game: gameId,
		p_team: teamId,
		p_moment: moment,
		p_seconds: seconds
	});

export type Move = {
	requestId: string;
	attemptId?: string | null;
	teamId?: string | null;
	moment: string;
	block: string;
	result: unknown;
	reward?: Record<string, unknown> | null;
	points?: number;
	close?: boolean;
};
export const recordMove = (db: RpcClient, gameId: string, m: Move) =>
	call<{ log_id: number; points: number; repeat: boolean }>(db, 'builder_move', {
		p: {
			game: gameId,
			request_id: m.requestId,
			attempt_id: m.attemptId ?? null,
			team_id: m.teamId ?? null,
			moment: m.moment,
			block: m.block,
			result: m.result ?? null,
			reward: m.reward ?? null,
			points: m.points ?? 0,
			close: m.close ?? true
		}
	});

export const INGREEP_KINDS = [
	'punten',
	'beloning',
	'tijd',
	'terugzetten',
	'beurt',
	'terugdraaien'
] as const;
export type IngreepKind = (typeof INGREEP_KINDS)[number];

export type Ingreep = {
	requestId: string;
	kind: IngreepKind;
	reason: string;
	teamId?: string | null;
	points?: number;
	reward?: Record<string, unknown>;
	seconds?: number;
	moment?: string | null;
	logId?: number;
};

/**
 * Een host-ingreep. `host` en `actor` komen van de ingelogde gebruiker. Een
 * reden is verplicht (ook in de database afgedwongen).
 */
export function hostIngreep(db: RpcClient, host: string, gameId: string, i: Ingreep) {
	if (!INGREEP_KINDS.includes(i.kind))
		return Promise.resolve<Fail>({ ok: false, reason: 'bad_input' });
	if (!i.reason?.trim()) return Promise.resolve<Fail>({ ok: false, reason: 'reason_required' });
	return call<{
		log_id: number;
		points: number;
		seconds: number;
		affected: number;
		version: number;
		repeat?: boolean;
	}>(db, 'builder_host_ingreep', {
		p: {
			game: gameId,
			host,
			actor: host,
			request_id: i.requestId,
			kind: i.kind,
			reason: i.reason.trim(),
			team_id: i.teamId ?? null,
			points: i.points ?? null,
			reward: i.reward ?? null,
			seconds: i.seconds ?? null,
			moment: i.moment ?? null,
			log_id: i.logId ?? null
		}
	});
}

export type LogRow = {
	id: number;
	kind: 'zet' | 'ingreep' | 'fase';
	sub: string | null;
	moment: string | null;
	block: string | null;
	team_id: string | null;
	points: number;
	seconds: number;
	result: unknown;
	reward: unknown;
	reason: string | null;
	undoes: number | null;
	undone_by: number | null;
	created_at: string;
};
export const listLog = async (db: RpcClient, host: string, gameId: string, limit = 50) =>
	(await read<LogRow[]>(db, 'builder_log_list', {
		p_game: gameId,
		p_host: host,
		p_limit: limit
	})) ?? [];

// ── spel verwijderen (migratie 0087) ──────────────────────────────────────

const PHOTO_REF = /^store:([0-9a-f]{32}\.jpg)$/;
const AUDIO_REF = /^audio:([0-9a-f]{32}\.(?:m4a|webm|ogg|mp3))$/;

/**
 * Verwijdert één spel van deze host met al zijn eigen gegevens (teams,
 * uitnodigingen, spelers, pogingen, geschiedenis, uitslag, raddraaien,
 * intake-antwoorden). Vrienden, andere spellen en M!XTER blijven staan.
 * Weigert tijdens het spel ('wrong_phase'): eerst afsluiten.
 *
 * Daarna haalt hij de foto's en audio weg die alleen dit spel gebruikte. Lukt
 * dat niet, dan is het spel toch weg; `files_left` zegt hoeveel er bleven.
 */
export async function deleteGame(
	db: RpcClient,
	stores: { photos: PhotoStore; audio: MediaStore },
	host: string,
	gameId: string
): Promise<R<{ files_removed: number; files_left: number }>> {
	const r = await call<{ files: string[] }>(db, 'builder_game_delete', {
		p_game: gameId,
		p_host: host
	});
	if (!r.ok) return r;
	const photos: string[] = [];
	const audio: string[] = [];
	for (const f of r.files ?? []) {
		const p = PHOTO_REF.exec(f)?.[1];
		const a = AUDIO_REF.exec(f)?.[1];
		if (p) photos.push(p);
		else if (a) audio.push(a);
	}
	let left = 0;
	await stores.photos.remove(photos).catch(() => (left += photos.length));
	await stores.audio.remove(audio).catch(() => (left += audio.length));
	return { ok: true, files_removed: photos.length + audio.length - left, files_left: left };
}

// ── resultaten en tv ────────────────────────────────────────────────────────

export const writeResults = (db: RpcClient, host: string, gameId: string) =>
	call(db, 'builder_results_write', { p_game: gameId, p_host: host });

export type ResultRow = {
	game_id: string;
	type: string;
	name: string;
	label: string | null;
	finished: boolean;
	winner_team_id: string | null;
	winner_label: string | null;
	duration_seconds: number;
	last_played_at: string;
	teams: {
		team_id: string;
		name: string;
		color: string | null;
		place: number;
		points: number;
		scores: Record<string, number>;
		players: string[];
	}[];
};
export const listResults = async (db: RpcClient, host: string) =>
	(await read<ResultRow[]>(db, 'builder_results_list', { p_host: host })) ?? [];

export type FriendStats = {
	friend_id: string;
	name: string;
	games: number;
	wins: number;
	points: number;
	per_game: {
		game_id: string;
		type: string;
		name: string;
		finished: boolean;
		team: string;
		place: number;
		points: number;
		scores: Record<string, number>;
		won: boolean;
		last_played_at: string;
	}[];
};
export const friendStats = async (db: RpcClient, host: string) =>
	(await read<FriendStats[]>(db, 'builder_friend_stats', { p_host: host })) ?? [];

export type TvState = {
	game_id: string;
	type: string;
	opzet: string | null;
	name: string;
	theme: string | null;
	phase: Phase;
	version: number;
	ends_at: string | null;
	beurt: string | null;
	publiek: Record<string, unknown>;
	teams: { id: string; name: string; color: string | null; score: number; players: string[] }[];
	waiting: string[];
	recent: {
		kind: string;
		sub: string | null;
		block: string | null;
		team_id: string | null;
		points: number;
		at: string;
	}[];
};
/** Voor de tv: met de anon-client, via de vaste veldenlijst. */
export const tvState = (anon: RpcClient, gameId: string) =>
	read<TvState>(anon, 'builder_tv_state', { p_game: gameId });
