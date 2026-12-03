-- 0083_familie_console.sql
--
-- Familie-editie (Winterberg): een LOSSE spelmodus naast M!XUP. Raakt geen
-- enkele bestaande tabel; alles heeft het voorvoegsel familie_.
--
-- ── Wat hier staat ───────────────────────────────────────────────────────────
--   familie_games       één spel: status, wie er aan de beurt is, beurt, ronde
--   familie_teams       vier teams per spel: positie, munten, beurtvolgorde
--   familie_log         wat er per beurt gebeurde (zet, bijverdienen, afronden)
--   familie_tv_signal   inhoudsloos tellertje per spel, alleen voor realtime
--
-- ── Geheim blijft geheim ─────────────────────────────────────────────────────
-- Later komen hier hints en een eindlocatie bij. Die mogen NOOIT bij de TV
-- terechtkomen. Daarom:
--   * games, teams en log hebben RLS aan en GEEN policy: anon en authenticated
--     zien niets, en hun tabelrechten worden ook nog ingetrokken;
--   * de TV leest uitsluitend via familie_tv_state(): een SECURITY DEFINER-
--     functie die een vaste, met de hand gekozen lijst velden teruggeeft;
--   * realtime voor de TV loopt via familie_tv_signal. Die tabel bevat alleen
--     (game_id, seq, updated_at). De TV hoort DAT er iets veranderde en vraagt
--     daarna de RPC opnieuw op — de inhoud gaat nooit over realtime.
-- Een nieuwe geheime kolom op games/teams lekt dus niet vanzelf: hij moet eerst
-- in familie_tv_state() worden opgenomen, en dat is een bewuste daad.
--
-- ── Beurten: server-side autoritatief ────────────────────────────────────────
-- De spelregels die op data rusten (bestaat de verbinding, wat kost hij) staan
-- in TypeScript: src/lib/familie/{config.ts,graph.json}, gecontroleerd in
-- src/lib/server/familie/turns.ts. De functies hieronder bewaken wat alleen
-- de database betrouwbaar kan: volgorde en gelijktijdigheid.
--   * elke actie neemt de VERWACHTE turn_number mee en pakt de spelrij met
--     SELECT … FOR UPDATE. Klopt het nummer niet meer, dan gebeurt er niets
--     en komt reason = 'stale' terug. Een dubbele tik of een retry op
--     "Beurt afronden" schuift dus nooit twee teams door;
--   * één verplaatsing en één keer bijverdienen per beurt (turn_moved /
--     turn_earned);
--   * munten kunnen niet onder nul (CHECK + expliciete controle);
--   * de beurtvolgorde wordt één keer geschud, bij de start.
-- Deze functies zijn alleen voor service_role; anon kan ze niet aanroepen.
--
-- Herhaalbaar: alles is IF NOT EXISTS / CREATE OR REPLACE / DROP … IF EXISTS.
--
-- Handmatig draaien in de Supabase SQL Editor. NIET automatisch.

-- ═════════════════════════════════════════════════════════════════════════════
-- Tabellen
-- ═════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS familie_games (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL DEFAULT 'Winterberg',
  status          text NOT NULL DEFAULT 'lobby'
                    CHECK (status IN ('lobby', 'running', 'finished')),
  current_team_id uuid,
  turn_number     int  NOT NULL DEFAULT 0 CHECK (turn_number >= 0),
  round           int  NOT NULL DEFAULT 0 CHECK (round >= 0),
  -- Toestand van de lopende beurt. Teruggezet bij elke beurtwissel.
  turn_claimed    boolean NOT NULL DEFAULT false, -- "Wij zijn het team" getikt
  turn_moved      boolean NOT NULL DEFAULT false, -- verplaatsing gedaan
  turn_earned     boolean NOT NULL DEFAULT false, -- bijverdiend
  -- Koppelcode voor de iPad (console). Alleen service_role leest hem.
  console_code    text NOT NULL DEFAULT upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  created_by      uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  started_at      timestamptz,
  finished_at     timestamptz
);

CREATE TABLE IF NOT EXISTS familie_teams (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id       uuid NOT NULL REFERENCES familie_games(id) ON DELETE CASCADE,
  slug          text NOT NULL
                  CHECK (slug IN ('kahler-asten', 'bremberg', 'surenberg', 'poppenberg')),
  name          text NOT NULL,
  captain_name  text NOT NULL DEFAULT '',
  position_node text NOT NULL DEFAULT 'dorp',
  coins         int  NOT NULL DEFAULT 0 CHECK (coins >= 0),
  turn_index    int  CHECK (turn_index >= 0), -- NULL tot de start
  hints_found   int  NOT NULL DEFAULT 0 CHECK (hints_found BETWEEN 0 AND 4),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT familie_teams_game_slug_key UNIQUE (game_id, slug),
  CONSTRAINT familie_teams_game_turn_index_key UNIQUE (game_id, turn_index)
);

DO $$ BEGIN
  ALTER TABLE familie_games
    ADD CONSTRAINT familie_games_current_team_fk
    FOREIGN KEY (current_team_id) REFERENCES familie_teams(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS familie_log (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  game_id     uuid NOT NULL REFERENCES familie_games(id) ON DELETE CASCADE,
  turn_number int  NOT NULL,
  team_id     uuid REFERENCES familie_teams(id) ON DELETE SET NULL,
  type        text NOT NULL,
  payload     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS familie_log_game_idx ON familie_log (game_id, id);

CREATE TABLE IF NOT EXISTS familie_tv_signal (
  game_id    uuid PRIMARY KEY REFERENCES familie_games(id) ON DELETE CASCADE,
  seq        bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ═════════════════════════════════════════════════════════════════════════════
-- RLS en rechten
-- ═════════════════════════════════════════════════════════════════════════════

ALTER TABLE familie_games     ENABLE ROW LEVEL SECURITY;
ALTER TABLE familie_teams     ENABLE ROW LEVEL SECURITY;
ALTER TABLE familie_log       ENABLE ROW LEVEL SECURITY;
ALTER TABLE familie_tv_signal ENABLE ROW LEVEL SECURITY;

-- Geen policies op games/teams/log: niemand behalve service_role (BYPASSRLS).
-- Supabase geeft anon/authenticated standaard tabelrechten; die trekken we
-- hier expliciet in, zodat een later per ongeluk toegevoegde policy nog
-- steeds niets opent.
REVOKE ALL ON familie_games, familie_teams, familie_log FROM anon, authenticated;

-- Het signaal mag iedereen lezen (nodig voor realtime), niemand schrijven.
REVOKE ALL ON familie_tv_signal FROM anon, authenticated;
GRANT SELECT ON familie_tv_signal TO anon, authenticated;
DROP POLICY IF EXISTS familie_tv_signal_read ON familie_tv_signal;
CREATE POLICY familie_tv_signal_read ON familie_tv_signal
  FOR SELECT TO anon, authenticated USING (true);

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE familie_tv_signal;
EXCEPTION WHEN others THEN null;
END $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Signaal: elke wijziging aan een spel of team tikt de teller op
-- ═════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION familie__bump_signal() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_game uuid;
BEGIN
  -- IF in plaats van CASE: plpgsql lost NEW.game_id ook in een niet-gekozen
  -- CASE-tak op, en familie_games heeft die kolom niet.
  IF TG_TABLE_NAME = 'familie_games' THEN
    v_game := NEW.id;
  ELSE
    v_game := NEW.game_id;
  END IF;
  INSERT INTO familie_tv_signal (game_id, seq, updated_at)
    VALUES (v_game, 1, now())
  ON CONFLICT (game_id) DO UPDATE
    SET seq = familie_tv_signal.seq + 1, updated_at = now();
  RETURN NULL;
END $$;

-- Alleen INSERT/UPDATE: bij DELETE verdwijnt de signaalrij via de cascade.
DROP TRIGGER IF EXISTS familie_games_signal ON familie_games;
CREATE TRIGGER familie_games_signal AFTER INSERT OR UPDATE ON familie_games
  FOR EACH ROW EXECUTE FUNCTION familie__bump_signal();
DROP TRIGGER IF EXISTS familie_teams_signal ON familie_teams;
CREATE TRIGGER familie_teams_signal AFTER INSERT OR UPDATE ON familie_teams
  FOR EACH ROW EXECUTE FUNCTION familie__bump_signal();

-- ═════════════════════════════════════════════════════════════════════════════
-- Lezen
-- ═════════════════════════════════════════════════════════════════════════════

-- Volledige staat voor console en spelleider. Alleen service_role.
CREATE OR REPLACE FUNCTION familie_console_state(p_game_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN g.id IS NULL THEN NULL ELSE jsonb_build_object(
    'game', to_jsonb(g),
    'teams', COALESCE((
      SELECT jsonb_agg(to_jsonb(t) ORDER BY t.turn_index NULLS LAST, t.slug)
      FROM familie_teams t WHERE t.game_id = g.id
    ), '[]'::jsonb)
  ) END
  FROM (SELECT 1) one
  LEFT JOIN familie_games g ON g.id = p_game_id;
$$;

-- Lijst voor het spelleider-scherm. Alleen service_role.
CREATE OR REPLACE FUNCTION familie_list_games() RETURNS jsonb
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(familie_console_state(g.id) ORDER BY g.created_at DESC), '[]'::jsonb)
  FROM (SELECT id, created_at FROM familie_games ORDER BY created_at DESC LIMIT 20) g;
$$;

-- TV: de ENIGE weg voor anon. Vaste veldenlijst, met de hand gekozen.
-- Zonder p_game_id: het meest recente lopende spel, anders het meest recente.
CREATE OR REPLACE FUNCTION familie_tv_state(p_game_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  g familie_games;
BEGIN
  IF p_game_id IS NULL THEN
    SELECT * INTO g FROM familie_games
      ORDER BY (status = 'running') DESC, created_at DESC LIMIT 1;
  ELSE
    SELECT * INTO g FROM familie_games WHERE id = p_game_id;
  END IF;
  IF g.id IS NULL THEN RETURN NULL; END IF;

  RETURN jsonb_build_object(
    'game_id',     g.id,
    'name',        g.name,
    'status',      g.status,
    'round',       g.round,
    'turn_number', g.turn_number,
    'teams', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'slug',          t.slug,
        'name',          t.name,
        'position_node', t.position_node,
        'coins',         t.coins,
        'hints_found',   t.hints_found,
        'turn_index',    t.turn_index,
        'is_current',    t.id = g.current_team_id
      ) ORDER BY t.turn_index NULLS LAST, t.slug)
      FROM familie_teams t WHERE t.game_id = g.id
    ), '[]'::jsonb)
  );
END $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Spel aanmaken en starten
-- ═════════════════════════════════════════════════════════════════════════════

-- p_teams: [{ "slug": "...", "name": "...", "captain_name": "..." }, …]
CREATE OR REPLACE FUNCTION familie_create_game(p_name text, p_teams jsonb, p_created_by uuid)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_game uuid;
BEGIN
  INSERT INTO familie_games (name, created_by)
    VALUES (COALESCE(NULLIF(trim(p_name), ''), 'Winterberg'), p_created_by)
    RETURNING id INTO v_game;

  INSERT INTO familie_teams (game_id, slug, name, captain_name)
  SELECT v_game, x->>'slug', x->>'name', COALESCE(trim(x->>'captain_name'), '')
  FROM jsonb_array_elements(p_teams) x;

  INSERT INTO familie_log (game_id, turn_number, type, payload)
    VALUES (v_game, 0, 'game_created', jsonb_build_object('teams', p_teams));

  RETURN jsonb_build_object('ok', true, 'game_id', v_game,
                            'state', familie_console_state(v_game));
END $$;

-- Eén keer: beurtvolgorde schudden, iedereen naar de start met startmunten.
CREATE OR REPLACE FUNCTION familie_start_game(p_game_id uuid, p_start_coins int, p_start_node text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  g       familie_games;
  v_n     int;
  v_first uuid;
  v_order jsonb;
BEGIN
  SELECT * INTO g FROM familie_games WHERE id = p_game_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;
  IF g.status <> 'lobby' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_started',
                              'state', familie_console_state(p_game_id));
  END IF;
  IF p_start_coins < 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_amount');
  END IF;

  SELECT count(*) INTO v_n FROM familie_teams WHERE game_id = p_game_id;
  IF v_n < 2 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_enough_teams');
  END IF;

  -- Eerst leeg, dan toewijzen: zo botst de UNIQUE (game_id, turn_index) nooit
  -- halverwege de update.
  UPDATE familie_teams SET turn_index = NULL WHERE game_id = p_game_id;
  WITH shuffled AS (
    SELECT id, (row_number() OVER (ORDER BY random()) - 1)::int AS idx
    FROM familie_teams WHERE game_id = p_game_id
  )
  UPDATE familie_teams t
     SET turn_index = s.idx, position_node = p_start_node,
         coins = p_start_coins, hints_found = 0
    FROM shuffled s
   WHERE t.id = s.id;

  SELECT id INTO v_first FROM familie_teams WHERE game_id = p_game_id AND turn_index = 0;
  SELECT jsonb_agg(slug ORDER BY turn_index) INTO v_order
    FROM familie_teams WHERE game_id = p_game_id;

  UPDATE familie_games
     SET status = 'running', round = 1, turn_number = 1, current_team_id = v_first,
         turn_claimed = false, turn_moved = false, turn_earned = false,
         started_at = now()
   WHERE id = p_game_id;

  INSERT INTO familie_log (game_id, turn_number, team_id, type, payload)
    VALUES (p_game_id, 1, v_first, 'game_started',
            jsonb_build_object('order', v_order, 'start_coins', p_start_coins,
                               'start_node', p_start_node));

  RETURN jsonb_build_object('ok', true, 'state', familie_console_state(p_game_id));
END $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Beurtacties
-- ═════════════════════════════════════════════════════════════════════════════

-- Gedeelde poort. Aanroepen NA SELECT … FOR UPDATE op de spelrij.
CREATE OR REPLACE FUNCTION familie__turn_guard(g familie_games, p_team_id uuid, p_expected_turn int)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN g.id IS NULL                          THEN 'not_found'
    WHEN g.status <> 'running'                 THEN 'not_running'
    WHEN g.turn_number <> p_expected_turn      THEN 'stale'
    WHEN g.current_team_id IS DISTINCT FROM p_team_id THEN 'not_your_turn'
    ELSE NULL
  END;
$$;

-- "Wij zijn het team": opent de console voor het team aan de beurt.
-- Idempotent: een tweede tik verandert niets.
CREATE OR REPLACE FUNCTION familie_claim_turn(p_game_id uuid, p_team_id uuid, p_expected_turn int)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  g familie_games;
  v_reason text;
BEGIN
  SELECT * INTO g FROM familie_games WHERE id = p_game_id FOR UPDATE;
  v_reason := familie__turn_guard(g, p_team_id, p_expected_turn);
  IF v_reason IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', v_reason,
                              'state', familie_console_state(p_game_id));
  END IF;

  IF NOT g.turn_claimed THEN
    UPDATE familie_games SET turn_claimed = true WHERE id = p_game_id;
    INSERT INTO familie_log (game_id, turn_number, team_id, type)
      VALUES (p_game_id, g.turn_number, p_team_id, 'turn_claimed');
  END IF;

  RETURN jsonb_build_object('ok', true, 'state', familie_console_state(p_game_id));
END $$;

-- Eén verplaatsing per beurt. Verbinding en kosten zijn al door de server
-- (TypeScript, graph.json + config.ts) bepaald; hier: volgorde, positie en geld.
CREATE OR REPLACE FUNCTION familie_move(
  p_game_id uuid, p_team_id uuid, p_expected_turn int,
  p_from text, p_to text, p_via text, p_cost int
) RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  g familie_games;
  t familie_teams;
  v_reason text;
BEGIN
  SELECT * INTO g FROM familie_games WHERE id = p_game_id FOR UPDATE;
  v_reason := familie__turn_guard(g, p_team_id, p_expected_turn);
  IF v_reason IS NULL AND NOT g.turn_claimed THEN v_reason := 'not_claimed'; END IF;
  IF v_reason IS NULL AND g.turn_moved      THEN v_reason := 'already_moved'; END IF;
  IF v_reason IS NULL AND (p_cost IS NULL OR p_cost < 0) THEN v_reason := 'bad_cost'; END IF;

  IF v_reason IS NULL THEN
    SELECT * INTO t FROM familie_teams
      WHERE id = p_team_id AND game_id = p_game_id FOR UPDATE;
    IF t.position_node IS DISTINCT FROM p_from THEN v_reason := 'position_changed';
    ELSIF t.coins < p_cost                     THEN v_reason := 'insufficient_coins';
    END IF;
  END IF;

  IF v_reason IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', v_reason,
                              'state', familie_console_state(p_game_id));
  END IF;

  UPDATE familie_teams SET position_node = p_to, coins = coins - p_cost WHERE id = p_team_id;
  UPDATE familie_games SET turn_moved = true WHERE id = p_game_id;
  INSERT INTO familie_log (game_id, turn_number, team_id, type, payload)
    VALUES (p_game_id, g.turn_number, p_team_id, 'move',
            jsonb_build_object('from', p_from, 'to', p_to, 'via', p_via,
                               'cost', p_cost, 'coins_after', t.coins - p_cost));

  RETURN jsonb_build_object('ok', true, 'state', familie_console_state(p_game_id));
END $$;

-- Bijverdienen: één keer per beurt, vóór of na de verplaatsing.
-- PLACEHOLDER: het bedrag komt nu direct uit config.ts; later via een opdracht.
CREATE OR REPLACE FUNCTION familie_earn(
  p_game_id uuid, p_team_id uuid, p_expected_turn int, p_amount int, p_source text
) RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  g familie_games;
  v_reason text;
  v_after int;
BEGIN
  SELECT * INTO g FROM familie_games WHERE id = p_game_id FOR UPDATE;
  v_reason := familie__turn_guard(g, p_team_id, p_expected_turn);
  IF v_reason IS NULL AND NOT g.turn_claimed THEN v_reason := 'not_claimed'; END IF;
  IF v_reason IS NULL AND g.turn_earned     THEN v_reason := 'already_earned'; END IF;
  IF v_reason IS NULL AND (p_amount IS NULL OR p_amount <= 0) THEN v_reason := 'bad_amount'; END IF;
  IF v_reason IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', v_reason,
                              'state', familie_console_state(p_game_id));
  END IF;

  UPDATE familie_teams SET coins = coins + p_amount
    WHERE id = p_team_id AND game_id = p_game_id
    RETURNING coins INTO v_after;
  UPDATE familie_games SET turn_earned = true WHERE id = p_game_id;
  INSERT INTO familie_log (game_id, turn_number, team_id, type, payload)
    VALUES (p_game_id, g.turn_number, p_team_id, 'earn',
            jsonb_build_object('amount', p_amount, 'source', p_source, 'coins_after', v_after));

  RETURN jsonb_build_object('ok', true, 'state', familie_console_state(p_game_id));
END $$;

-- Beurt afronden: volgende team, turn_number + 1, na het laatste team ronde + 1.
-- Met een oude turn_number (dubbele tik, retry) gebeurt er NIETS: reason 'stale'.
CREATE OR REPLACE FUNCTION familie_end_turn(p_game_id uuid, p_team_id uuid, p_expected_turn int)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  g familie_games;
  v_reason  text;
  v_n       int;
  v_cur     int;
  v_next    int;
  v_next_id uuid;
  v_round   int;
BEGIN
  SELECT * INTO g FROM familie_games WHERE id = p_game_id FOR UPDATE;
  v_reason := familie__turn_guard(g, p_team_id, p_expected_turn);
  IF v_reason IS NULL AND NOT g.turn_claimed THEN v_reason := 'not_claimed'; END IF;
  IF v_reason IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', v_reason,
                              'state', familie_console_state(p_game_id));
  END IF;

  SELECT count(*) INTO v_n FROM familie_teams
    WHERE game_id = p_game_id AND turn_index IS NOT NULL;
  SELECT turn_index INTO v_cur FROM familie_teams WHERE id = g.current_team_id;
  v_next  := (v_cur + 1) % v_n;
  v_round := g.round + CASE WHEN v_next = 0 THEN 1 ELSE 0 END;
  SELECT id INTO v_next_id FROM familie_teams
    WHERE game_id = p_game_id AND turn_index = v_next;

  UPDATE familie_games
     SET current_team_id = v_next_id, turn_number = g.turn_number + 1, round = v_round,
         turn_claimed = false, turn_moved = false, turn_earned = false
   WHERE id = p_game_id;

  INSERT INTO familie_log (game_id, turn_number, team_id, type, payload)
    VALUES (p_game_id, g.turn_number, p_team_id, 'turn_ended',
            jsonb_build_object('next_team_id', v_next_id, 'next_turn', g.turn_number + 1,
                               'round', v_round, 'moved', g.turn_moved, 'earned', g.turn_earned));

  RETURN jsonb_build_object('ok', true, 'next_team_id', v_next_id,
                            'state', familie_console_state(p_game_id));
END $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Functierechten: alleen familie_tv_state is publiek
-- ═════════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'familie__bump_signal()',
    'familie__turn_guard(familie_games, uuid, int)',
    'familie_console_state(uuid)',
    'familie_list_games()',
    'familie_create_game(text, jsonb, uuid)',
    'familie_start_game(uuid, int, text)',
    'familie_claim_turn(uuid, uuid, int)',
    'familie_move(uuid, uuid, int, text, text, text, int)',
    'familie_earn(uuid, uuid, int, int, text)',
    'familie_end_turn(uuid, uuid, int)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION familie_tv_state(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION familie_tv_state(uuid) TO anon, authenticated, service_role;
