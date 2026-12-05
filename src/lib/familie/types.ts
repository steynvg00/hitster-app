/**
 * Familie-editie · gedeelde typen en de vier teams.
 *
 * Rijen spiegelen supabase/migrations/0083_familie_console.sql. Bewust NIET in
 * $lib/types/database.ts: de familie-editie raakt de M!XUP-typen niet.
 */

export const TEAM_SLUGS = ['kahler-asten', 'bremberg', 'surenberg', 'poppenberg'] as const;
export type TeamSlug = (typeof TEAM_SLUGS)[number];

export const TEAM_NAMES: Record<TeamSlug, string> = {
	'kahler-asten': 'Kahler Asten',
	bremberg: 'Bremberg',
	surenberg: 'Sürenberg',
	poppenberg: 'Poppenberg'
};

export function isTeamSlug(v: unknown): v is TeamSlug {
	return typeof v === 'string' && (TEAM_SLUGS as readonly string[]).includes(v);
}

export type GameStatus = 'lobby' | 'running' | 'finished';

export type FamilieGame = {
	id: string;
	name: string;
	status: GameStatus;
	current_team_id: string | null;
	turn_number: number;
	round: number;
	turn_claimed: boolean;
	turn_moved: boolean;
	turn_earned: boolean;
	console_code: string;
	created_by: string | null;
	created_at: string;
	started_at: string | null;
	finished_at: string | null;
};

export type FamilieTeam = {
	id: string;
	game_id: string;
	slug: TeamSlug;
	name: string;
	captain_name: string;
	position_node: string;
	coins: number;
	turn_index: number | null;
	hints_found: number;
	created_at: string;
};

/** familie_console_state(): alles, alleen voor de server. */
export type ConsoleState = { game: FamilieGame; teams: FamilieTeam[] };

/** familie_tv_state(): de vaste, publieke veldenlijst. */
export type TvTeam = {
	slug: TeamSlug;
	name: string;
	position_node: string;
	coins: number;
	hints_found: number;
	turn_index: number | null;
	is_current: boolean;
};
export type TvState = {
	game_id: string;
	name: string;
	status: GameStatus;
	round: number;
	turn_number: number;
	teams: TvTeam[];
};

/**
 * familie_tv_challenge() (0084): de lopende challenge voor de TV. Vaste
 * veldenlijst; items alleen kind + value (foto-URL of zin). Nooit wie het is,
 * nooit de keuzes van het team (alleen hoeveel er ingevuld zijn).
 */
export type TvChallenge = {
	game_id: string;
	turn_number: number;
	team_slug: TeamSlug;
	team_name: string;
	kind: string;
	state: 'running' | 'judged';
	started_at: string;
	deadline_at: string;
	server_now: string;
	total: number;
	answered: number;
	items: { kind: 'photo' | 'quote'; value: string }[];
	/** Alleen na afloop. */
	correct: number | null;
	coins: number | null;
	/** Alleen na afloop: per item goed/fout en het juiste antwoord ("Dit was …"). */
	per_item: boolean[] | null;
	reveal: string[] | null;
};

/** Waarom een actie niets deed. De database en de server gebruiken dezelfde codes. */
export type FamilieReason =
	| 'not_found'
	| 'not_running'
	| 'already_started'
	| 'not_enough_teams'
	| 'stale'
	| 'not_your_turn'
	| 'not_claimed'
	| 'already_moved'
	| 'already_earned'
	| 'insufficient_coins'
	| 'position_changed'
	| 'no_connection'
	| 'bad_cost'
	| 'bad_amount'
	| 'bad_input'
	| 'challenge_running'
	| 'no_people'
	| 'people_locked'
	| 'no_challenge'
	| 'already_judged'
	| 'expired'
	| 'too_early'
	| 'db_error';

export const REASON_TEXT: Record<FamilieReason, string> = {
	not_found: 'Dit spel bestaat niet.',
	not_running: 'Het spel loopt niet.',
	already_started: 'Het spel is al gestart.',
	not_enough_teams: 'Er zijn minstens twee teams nodig.',
	stale: 'Deze beurt is al afgerond.',
	not_your_turn: 'Dit team is niet aan de beurt.',
	not_claimed: 'Tik eerst op "Wij zijn het team".',
	already_moved: 'Je hebt deze beurt al gereisd.',
	already_earned: 'Je hebt deze beurt al bijverdiend.',
	insufficient_coins: 'Daar heb je niet genoeg munten voor.',
	position_changed: 'Je positie is intussen veranderd. Kijk opnieuw.',
	no_connection: 'Die verbinding bestaat niet vanaf hier.',
	bad_cost: 'Ongeldige kosten.',
	bad_amount: 'Ongeldig bedrag.',
	bad_input: 'Ongeldige invoer.',
	challenge_running: 'Maak eerst de challenge af.',
	no_people: 'Er is nog geen familie ingeladen, dus er is geen challenge te spelen.',
	people_locked: 'Er zijn al challenges gespeeld; de familie ligt vast.',
	no_challenge: 'Er loopt geen challenge.',
	already_judged: 'Deze challenge is al verstuurd.',
	expired: 'De tijd is om.',
	too_early: 'De tijd is nog niet om.',
	db_error: 'Er ging iets mis met de database.'
};
