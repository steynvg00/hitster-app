-- 0083_builder_kern.sql
--
-- Game builder · de kern onder elk spel dat in de app wordt samengesteld
-- (Treasure Hunt, Matrix of Madness, nieuwe spellen). Vervangt de oude,
-- nooit gedraaide reeks 0083–0088 (familie_*, Winterberg-spelstand).
-- Raakt GEEN M!XTER-tabel: game_sets, teams, players enz. blijven zoals ze zijn.
--
-- ── Wat hier staat ───────────────────────────────────────────────────────────
--   builder_friends        vaste vriendenlijst per host, met een pasje-link
--                          (token). Geen accounts voor vrienden.
--   builder_push           aanmelding voor pushberichten per telefoon
--   builder_games          één spel: soort, opzet (bouwstenen + instellingen),
--                          thema, fase, momentopname om te hervatten, versie,
--                          speelduur, eindtijd van het hele spel
--   builder_host_links     één vaste link per host (NFC) → het spel dat open is
--   builder_teams          teams per spel, met score
--   builder_invites        gastenlijst + uitnodiging met status, per spel
--   builder_players        wie meedoet, met team en rol (speler / op afstand)
--   builder_attempts       één poging per team per moment: eigen nummer en
--                          ÉÉN eindtijd op de server
--   builder_state          stand per bouwsteen (geheim), met versie
--   builder_log            geschiedenis: zetten, ingrepen, fases
--   builder_results*       vaste uitslag per spel, team en speler
--   builder_tv_signal      inhoudsloos tellertje voor realtime
--
-- ── Afspraken ────────────────────────────────────────────────────────────────
--   * Alles is geheim (RLS aan, geen policy, rechten ingetrokken), behalve
--     builder_tv_signal. Alleen service_role (de server) roept de functies aan.
--     De tv leest via builder_tv_state(): een vaste, met de hand gekozen lijst.
--   * Elke host-functie krijgt p_host en weigert een spel van een ander.
--   * Punten worden in de database opgeteld (score = score + delta), in één
--     transactie met de geschiedenis. Nooit onder 0.
--   * Elke zet en ingreep heeft een verzoeknummer (request_id): nog een keer
--     sturen (dubbeltik, netwerk) telt niet dubbel.
--   * Een zet hoort bij een poging; een teruggezette of afgelopen poging
--     neemt niets meer aan.
--   * Elke wijziging verhoogt builder_games.version en het tv-tellertje, zodat
--     schermen ook zonder live-bericht kunnen zien dat er iets veranderde.
--
-- Herhaalbaar. Handmatig draaien in de Supabase SQL Editor.

-- ── Tabellen ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS builder_friends (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id     uuid NOT NULL,
  name        text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  photo       text CHECK (photo IS NULL OR length(photo) <= 200),
  pass_token  text NOT NULL UNIQUE CHECK (pass_token ~ '^[0-9a-f]{64}$'),
  created_at  timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);
CREATE INDEX IF NOT EXISTS builder_friends_host_idx ON builder_friends (host_id, name);

CREATE TABLE IF NOT EXISTS builder_push (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  friend_id  uuid NOT NULL REFERENCES builder_friends(id) ON DELETE CASCADE,
  endpoint   text NOT NULL UNIQUE CHECK (endpoint ~ '^https://' AND length(endpoint) <= 1000),
  p256dh     text NOT NULL CHECK (length(p256dh) <= 200),
  auth       text NOT NULL CHECK (length(auth) <= 100),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS builder_games (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id          uuid NOT NULL,
  type             text NOT NULL CHECK (type ~ '^[a-z0-9-]{1,40}$'),
  name             text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  label            text CHECK (label IS NULL OR length(label) <= 80),
  theme            text CHECK (theme IS NULL OR theme ~ '^[a-z0-9-]{1,40}$'),
  setup            jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(setup) = 'object'),
  phase            text NOT NULL DEFAULT 'klaar'
                   CHECK (phase IN ('klaar', 'open', 'bezig', 'gepauzeerd', 'afgelopen')),
  snapshot         jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(snapshot) = 'object'),
  version          integer NOT NULL DEFAULT 1,
  played_seconds   integer NOT NULL DEFAULT 0 CHECK (played_seconds >= 0),
  running_since    timestamptz,
  ends_at          timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  opened_at        timestamptz,
  started_at       timestamptz,
  ended_at         timestamptz,
  last_activity_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS builder_games_host_idx ON builder_games (host_id, last_activity_at DESC);

CREATE TABLE IF NOT EXISTS builder_host_links (
  host_id uuid PRIMARY KEY,
  slug    text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{3,40}$'),
  game_id uuid REFERENCES builder_games(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS builder_teams (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id  uuid NOT NULL REFERENCES builder_games(id) ON DELETE CASCADE,
  slug     text NOT NULL CHECK (slug ~ '^[a-z0-9-]{1,40}$'),
  name     text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  color    text CHECK (color IS NULL OR color ~ '^#[0-9a-fA-F]{6}$'),
  position integer NOT NULL DEFAULT 0,
  score    integer NOT NULL DEFAULT 0 CHECK (score >= 0),
  UNIQUE (game_id, slug)
);

CREATE TABLE IF NOT EXISTS builder_invites (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id      uuid NOT NULL REFERENCES builder_games(id) ON DELETE CASCADE,
  friend_id    uuid NOT NULL REFERENCES builder_friends(id) ON DELETE CASCADE,
  token        text NOT NULL UNIQUE CHECK (token ~ '^[0-9a-f]{64}$'),
  status       text NOT NULL DEFAULT 'verstuurd'
               CHECK (status IN ('verstuurd', 'gezien', 'komt', 'komt_niet', 'op_afstand')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  UNIQUE (game_id, friend_id)
);

CREATE TABLE IF NOT EXISTS builder_players (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id   uuid NOT NULL REFERENCES builder_games(id) ON DELETE CASCADE,
  friend_id uuid REFERENCES builder_friends(id) ON DELETE SET NULL,
  team_id   uuid REFERENCES builder_teams(id) ON DELETE SET NULL,
  name      text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  role      text NOT NULL DEFAULT 'speler' CHECK (role IN ('speler', 'op_afstand')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (game_id, friend_id),
  CHECK (role = 'speler' OR team_id IS NULL)
);

CREATE TABLE IF NOT EXISTS builder_attempts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id    uuid NOT NULL REFERENCES builder_games(id) ON DELETE CASCADE,
  team_id    uuid NOT NULL REFERENCES builder_teams(id) ON DELETE CASCADE,
  moment     text NOT NULL CHECK (moment ~ '^[a-z0-9_.-]{1,60}$'),
  nr         integer NOT NULL CHECK (nr >= 1),
  started_at timestamptz NOT NULL DEFAULT now(),
  ends_at    timestamptz,
  closed_at  timestamptz,
  closed_by  text CHECK (closed_by IS NULL OR closed_by IN ('ingeleverd', 'tijd', 'teruggezet')),
  UNIQUE (game_id, team_id, moment, nr)
);
-- Hooguit één open poging per team per moment.
CREATE UNIQUE INDEX IF NOT EXISTS builder_attempts_open_idx
  ON builder_attempts (game_id, team_id, moment) WHERE closed_at IS NULL;

CREATE TABLE IF NOT EXISTS builder_state (
  game_id    uuid NOT NULL REFERENCES builder_games(id) ON DELETE CASCADE,
  block_id   text NOT NULL CHECK (block_id ~ '^[a-z0-9_.-]{1,60}$'),
  version    integer NOT NULL DEFAULT 1,
  state      jsonb NOT NULL CHECK (jsonb_typeof(state) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (game_id, block_id)
);

CREATE TABLE IF NOT EXISTS builder_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  game_id    uuid NOT NULL REFERENCES builder_games(id) ON DELETE CASCADE,
  request_id uuid,
  kind       text NOT NULL CHECK (kind IN ('zet', 'ingreep', 'fase')),
  sub        text CHECK (sub IS NULL OR sub ~ '^[a-z_]{1,30}$'),
  moment     text,
  block      text,
  team_id    uuid,
  attempt_id uuid,
  points     integer NOT NULL DEFAULT 0,
  seconds    integer NOT NULL DEFAULT 0,
  result     jsonb,
  reward     jsonb,
  actor      uuid,
  reason     text CHECK (reason IS NULL OR length(reason) <= 300),
  undoes     bigint REFERENCES builder_log(id),
  undone_by  bigint REFERENCES builder_log(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (game_id, request_id)
);
CREATE INDEX IF NOT EXISTS builder_log_game_idx ON builder_log (game_id, id);

CREATE TABLE IF NOT EXISTS builder_results (
  game_id          uuid PRIMARY KEY REFERENCES builder_games(id) ON DELETE CASCADE,
  host_id          uuid NOT NULL,
  type             text NOT NULL,
  name             text NOT NULL,
  label            text,
  finished         boolean NOT NULL,
  winner_team_id   uuid,
  winner_label     text,
  duration_seconds integer NOT NULL DEFAULT 0,
  last_played_at   timestamptz NOT NULL,
  written_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS builder_result_teams (
  game_id uuid NOT NULL REFERENCES builder_results(game_id) ON DELETE CASCADE,
  team_id uuid NOT NULL,
  name    text NOT NULL,
  color   text,
  place   integer NOT NULL,
  points  integer NOT NULL,
  -- punten per onderdeel: { "<bouwsteen of moment>": punten }
  scores  jsonb NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (game_id, team_id)
);

CREATE TABLE IF NOT EXISTS builder_result_players (
  game_id   uuid NOT NULL REFERENCES builder_results(game_id) ON DELETE CASCADE,
  player_id uuid NOT NULL,
  friend_id uuid,
  team_id   uuid,
  name      text NOT NULL,
  role      text NOT NULL,
  PRIMARY KEY (game_id, player_id)
);
CREATE INDEX IF NOT EXISTS builder_result_players_friend_idx ON builder_result_players (friend_id);

CREATE TABLE IF NOT EXISTS builder_tv_signal (
  game_id    uuid PRIMARY KEY REFERENCES builder_games(id) ON DELETE CASCADE,
  seq        bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ── Rechten ─────────────────────────────────────────────────────────────────

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'builder_friends', 'builder_push', 'builder_games', 'builder_host_links',
    'builder_teams', 'builder_invites', 'builder_players', 'builder_attempts',
    'builder_state', 'builder_log', 'builder_results', 'builder_result_teams',
    'builder_result_players', 'builder_tv_signal'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM anon, authenticated', t);
  END LOOP;
END $$;

GRANT SELECT ON builder_tv_signal TO anon, authenticated;
DROP POLICY IF EXISTS builder_tv_signal_read ON builder_tv_signal;
CREATE POLICY builder_tv_signal_read ON builder_tv_signal
  FOR SELECT TO anon, authenticated USING (true);

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE builder_tv_signal;
EXCEPTION WHEN others THEN null;
END $$;

-- ── Hulpfuncties ────────────────────────────────────────────────────────────

-- Er veranderde iets: versie omhoog, tv-tellertje omhoog.
CREATE OR REPLACE FUNCTION builder__touch(p_game uuid)
RETURNS integer LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE v integer;
BEGIN
  UPDATE builder_games SET version = version + 1, last_activity_at = now()
   WHERE id = p_game RETURNING version INTO v;
  INSERT INTO builder_tv_signal (game_id, seq, updated_at) VALUES (p_game, 1, now())
  ON CONFLICT (game_id) DO UPDATE SET seq = builder_tv_signal.seq + 1, updated_at = now();
  RETURN v;
END $$;

-- Het spel van deze host, op slot voor de rest van de transactie.
CREATE OR REPLACE FUNCTION builder__game(p_game uuid, p_host uuid)
RETURNS builder_games LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE g builder_games;
BEGIN
  SELECT * INTO g FROM builder_games WHERE id = p_game AND host_id = p_host FOR UPDATE;
  RETURN g;
END $$;

CREATE OR REPLACE FUNCTION builder__fail(p_reason text)
RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT jsonb_build_object('ok', false, 'reason', p_reason);
$$;

-- Score van een team aanpassen, in de database, nooit onder 0.
-- Geeft de werkelijke verandering terug (bij de klem op 0 kan die kleiner zijn).
CREATE OR REPLACE FUNCTION builder__add_points(p_team uuid, p_delta integer)
RETURNS integer LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE old integer; new integer;
BEGIN
  SELECT score INTO old FROM builder_teams WHERE id = p_team FOR UPDATE;
  new := greatest(0, old + p_delta);
  UPDATE builder_teams SET score = new WHERE id = p_team;
  RETURN new - old;
END $$;

-- ── Vrienden en de vaste link ───────────────────────────────────────────────

CREATE OR REPLACE FUNCTION builder_friend_add(p_host uuid, p_name text, p_token text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE f builder_friends;
BEGIN
  IF p_host IS NULL OR p_name IS NULL OR length(trim(p_name)) NOT BETWEEN 1 AND 60
     OR p_token IS NULL OR p_token !~ '^[0-9a-f]{64}$' THEN
    RETURN builder__fail('bad_input');
  END IF;
  INSERT INTO builder_friends (host_id, name, pass_token) VALUES (p_host, trim(p_name), p_token)
  RETURNING * INTO f;
  RETURN jsonb_build_object('ok', true, 'friend',
    jsonb_build_object('id', f.id, 'name', f.name, 'pass_token', f.pass_token));
END $$;

CREATE OR REPLACE FUNCTION builder_friend_update(p_host uuid, p_friend uuid, p_name text, p_archived boolean)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF p_name IS NOT NULL AND length(trim(p_name)) NOT BETWEEN 1 AND 60 THEN
    RETURN builder__fail('bad_input');
  END IF;
  UPDATE builder_friends
     SET name = COALESCE(trim(p_name), name),
         archived_at = CASE WHEN p_archived IS NULL THEN archived_at
                            WHEN p_archived THEN COALESCE(archived_at, now()) ELSE NULL END
   WHERE id = p_friend AND host_id = p_host;
  IF NOT FOUND THEN RETURN builder__fail('not_found'); END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION builder_friends_list(p_host uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id', f.id, 'name', f.name, 'pass_token', f.pass_token,
           'archived', f.archived_at IS NOT NULL,
           'push', EXISTS (SELECT 1 FROM builder_push p WHERE p.friend_id = f.id))
         ORDER BY f.name), '[]'::jsonb)
  FROM builder_friends f WHERE f.host_id = p_host;
$$;

CREATE OR REPLACE FUNCTION builder_push_subscribe(p_pass_token text, p jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE f builder_friends;
BEGIN
  SELECT * INTO f FROM builder_friends WHERE pass_token = p_pass_token AND archived_at IS NULL;
  IF f.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  IF p IS NULL OR (p->>'endpoint') IS NULL OR (p->>'endpoint') !~ '^https://'
     OR (p->>'p256dh') IS NULL OR (p->>'auth') IS NULL THEN
    RETURN builder__fail('bad_input');
  END IF;
  INSERT INTO builder_push (friend_id, endpoint, p256dh, auth)
  VALUES (f.id, p->>'endpoint', p->>'p256dh', p->>'auth')
  ON CONFLICT (endpoint) DO UPDATE SET friend_id = EXCLUDED.friend_id,
    p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION builder_host_link_set(p_host uuid, p_slug text, p_game uuid)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF p_slug IS NULL OR p_slug !~ '^[a-z0-9-]{3,40}$' THEN RETURN builder__fail('bad_input'); END IF;
  IF p_game IS NOT NULL AND NOT EXISTS (SELECT 1 FROM builder_games WHERE id = p_game AND host_id = p_host) THEN
    RETURN builder__fail('not_found');
  END IF;
  INSERT INTO builder_host_links (host_id, slug, game_id) VALUES (p_host, p_slug, p_game)
  ON CONFLICT (host_id) DO UPDATE SET slug = EXCLUDED.slug, game_id = EXCLUDED.game_id;
  RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN unique_violation THEN
  RETURN builder__fail('taken');
END $$;

-- De vaste link (NFC): welk spel staat er nu open? Alleen een spel dat
-- open, bezig of gepauzeerd is.
CREATE OR REPLACE FUNCTION builder_host_link_resolve(p_slug text)
RETURNS uuid LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT g.id FROM builder_host_links l JOIN builder_games g ON g.id = l.game_id
   WHERE l.slug = p_slug AND g.phase IN ('open', 'bezig', 'gepauzeerd');
$$;

-- ── Spellen ─────────────────────────────────────────────────────────────────

-- p: { host, type, name, label?, theme?, setup?, teams: [{slug, name, color?}] }
CREATE OR REPLACE FUNCTION builder_game_create(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE g builder_games; t jsonb; i integer := 0;
BEGIN
  IF p IS NULL OR (p->>'host') IS NULL OR jsonb_typeof(p->'teams') IS DISTINCT FROM 'array' THEN
    RETURN builder__fail('bad_input');
  END IF;
  INSERT INTO builder_games (host_id, type, name, label, theme, setup)
  VALUES ((p->>'host')::uuid, p->>'type', trim(p->>'name'), p->>'label', p->>'theme',
          COALESCE(p->'setup', '{}'::jsonb))
  RETURNING * INTO g;
  FOR t IN SELECT * FROM jsonb_array_elements(p->'teams') LOOP
    INSERT INTO builder_teams (game_id, slug, name, color, position)
    VALUES (g.id, t->>'slug', trim(t->>'name'), t->>'color', i);
    i := i + 1;
  END LOOP;
  INSERT INTO builder_tv_signal (game_id) VALUES (g.id);
  RETURN jsonb_build_object('ok', true, 'game_id', g.id);
EXCEPTION WHEN check_violation OR unique_violation OR invalid_text_representation OR not_null_violation THEN
  RETURN builder__fail('bad_input');
END $$;

-- Opzet wijzigen kan alleen zolang het spel nog niet begonnen is.
CREATE OR REPLACE FUNCTION builder_game_setup(p_game uuid, p_host uuid, p_setup jsonb, p_name text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE g builder_games;
BEGIN
  g := builder__game(p_game, p_host);
  IF g.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  IF g.phase NOT IN ('klaar', 'open') THEN RETURN builder__fail('wrong_phase'); END IF;
  IF p_setup IS NULL OR jsonb_typeof(p_setup) <> 'object' THEN RETURN builder__fail('bad_input'); END IF;
  UPDATE builder_games SET setup = p_setup, name = COALESCE(trim(p_name), name) WHERE id = g.id;
  RETURN jsonb_build_object('ok', true, 'version', builder__touch(g.id));
EXCEPTION WHEN check_violation THEN
  RETURN builder__fail('bad_input');
END $$;

-- Volledige stand voor de host (console).
CREATE OR REPLACE FUNCTION builder_game_load(p_game uuid, p_host uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object(
    'game', to_jsonb(g) - 'host_id',
    'teams', COALESCE((SELECT jsonb_agg(to_jsonb(t) - 'game_id' ORDER BY t.position)
                       FROM builder_teams t WHERE t.game_id = g.id), '[]'::jsonb),
    'players', COALESCE((SELECT jsonb_agg(jsonb_build_object(
                  'id', p.id, 'friend_id', p.friend_id, 'team_id', p.team_id,
                  'name', p.name, 'role', p.role) ORDER BY p.joined_at)
                FROM builder_players p WHERE p.game_id = g.id), '[]'::jsonb),
    'invites', COALESCE((SELECT jsonb_agg(jsonb_build_object(
                  'id', i.id, 'friend_id', i.friend_id, 'name', f.name,
                  'token', i.token, 'status', i.status) ORDER BY f.name)
                FROM builder_invites i JOIN builder_friends f ON f.id = i.friend_id
                WHERE i.game_id = g.id), '[]'::jsonb),
    'attempts', COALESCE((SELECT jsonb_agg(to_jsonb(a) - 'game_id' ORDER BY a.started_at)
                FROM builder_attempts a WHERE a.game_id = g.id AND a.closed_at IS NULL), '[]'::jsonb))
  FROM builder_games g WHERE g.id = p_game AND g.host_id = p_host;
$$;

CREATE OR REPLACE FUNCTION builder_games_list(p_host uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id', g.id, 'type', g.type, 'name', g.name, 'label', g.label, 'phase', g.phase,
           'last_activity_at', g.last_activity_at,
           'played_seconds', g.played_seconds
             + CASE WHEN g.running_since IS NULL THEN 0
                    ELSE floor(extract(epoch FROM now() - g.running_since))::integer END)
         ORDER BY g.last_activity_at DESC), '[]'::jsonb)
  FROM builder_games g WHERE g.host_id = p_host;
$$;

-- Fase wisselen. Toegestaan:
--   klaar → open → bezig ⇄ gepauzeerd → afgelopen, open → klaar,
--   bezig → afgelopen. Bij pauzeren en afsluiten wordt de uitslag weggeschreven.
-- p_winner_team / p_winner_label: alleen bij afgelopen, als de winnaar niet
-- uit de punten volgt (de vinder van de schat).
CREATE OR REPLACE FUNCTION builder_game_phase(
  p_game uuid, p_host uuid, p_to text, p_actor uuid,
  p_winner_team uuid DEFAULT NULL, p_winner_label text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE g builder_games; ok boolean; ran integer;
BEGIN
  g := builder__game(p_game, p_host);
  IF g.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  ok := (g.phase, p_to) IN (('klaar','open'), ('open','klaar'), ('open','bezig'),
         ('bezig','gepauzeerd'), ('gepauzeerd','bezig'), ('bezig','afgelopen'),
         ('gepauzeerd','afgelopen'));
  IF NOT ok THEN RETURN builder__fail('wrong_phase'); END IF;
  IF p_winner_team IS NOT NULL AND (p_to <> 'afgelopen' OR NOT EXISTS
       (SELECT 1 FROM builder_teams WHERE id = p_winner_team AND game_id = g.id)) THEN
    RETURN builder__fail('bad_input');
  END IF;

  ran := CASE WHEN g.running_since IS NULL THEN 0
              ELSE floor(extract(epoch FROM now() - g.running_since))::integer END;
  UPDATE builder_games SET
    phase = p_to,
    opened_at = CASE WHEN p_to = 'open' THEN COALESCE(opened_at, now()) ELSE opened_at END,
    started_at = CASE WHEN p_to = 'bezig' THEN COALESCE(started_at, now()) ELSE started_at END,
    ended_at = CASE WHEN p_to = 'afgelopen' THEN now() ELSE ended_at END,
    played_seconds = played_seconds + ran,
    running_since = CASE WHEN p_to = 'bezig' THEN now() ELSE NULL END,
    -- Pauze: de resterende speltijd blijft staan, de eindtijd schuift mee.
    snapshot = CASE WHEN p_to = 'gepauzeerd' AND ends_at IS NOT NULL
                    THEN snapshot || jsonb_build_object('pauze_rest',
                         greatest(0, floor(extract(epoch FROM ends_at - now()))::integer))
                    ELSE snapshot END,
    ends_at = CASE WHEN p_to = 'gepauzeerd' THEN NULL
                   WHEN p_to = 'bezig' AND g.phase = 'gepauzeerd' AND snapshot ? 'pauze_rest'
                   THEN now() + make_interval(secs => (snapshot->>'pauze_rest')::integer)
                   -- Eerste start: totale speltijd uit de opzet (setup.speltijd_seconden).
                   WHEN p_to = 'bezig' AND g.phase = 'open'
                        AND COALESCE(setup->>'speltijd_seconden', '') ~ '^[0-9]{1,6}$'
                   THEN now() + make_interval(secs => (setup->>'speltijd_seconden')::integer)
                   ELSE ends_at END
  WHERE id = g.id;
  IF p_to = 'bezig' THEN
    UPDATE builder_games SET snapshot = snapshot - 'pauze_rest' WHERE id = g.id;
  END IF;
  -- Pauze en einde: lopende pogingen houden hun resterende tijd niet vast;
  -- een spel dat afloopt sluit ze.
  IF p_to = 'afgelopen' THEN
    UPDATE builder_attempts SET closed_at = now(), closed_by = 'tijd'
     WHERE game_id = g.id AND closed_at IS NULL;
  END IF;

  INSERT INTO builder_log (game_id, kind, sub, actor, result)
  VALUES (g.id, 'fase', p_to, p_actor,
          jsonb_build_object('from', g.phase, 'to', p_to));
  IF p_to IN ('gepauzeerd', 'afgelopen') THEN
    PERFORM builder__results_write(g.id, p_winner_team, p_winner_label);
  END IF;
  RETURN jsonb_build_object('ok', true, 'version', builder__touch(g.id));
END $$;

-- Momentopname om te hervatten (fase-onafhankelijk: wie aan de beurt is,
-- volgorde, chapter …). Alleen als p_version de huidige versie is.
CREATE OR REPLACE FUNCTION builder_snapshot_save(p_game uuid, p_host uuid, p_version integer, p_patch jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE g builder_games;
BEGIN
  g := builder__game(p_game, p_host);
  IF g.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  IF g.phase = 'afgelopen' THEN RETURN builder__fail('wrong_phase'); END IF;
  IF g.version <> p_version THEN RETURN builder__fail('conflict'); END IF;
  IF p_patch IS NULL OR jsonb_typeof(p_patch) <> 'object' THEN RETURN builder__fail('bad_input'); END IF;
  UPDATE builder_games SET snapshot = snapshot || p_patch WHERE id = g.id;
  RETURN jsonb_build_object('ok', true, 'version', builder__touch(g.id));
END $$;

-- Stand van één bouwsteen (geheim, bv. de Winterberg-spelstand).
CREATE OR REPLACE FUNCTION builder_state_load(p_game uuid, p_block text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object('version', s.version, 'state', s.state)
  FROM builder_state s WHERE s.game_id = p_game AND s.block_id = p_block;
$$;

-- p_version = de versie waarop de nieuwe stand is uitgerekend (0 = nieuw).
CREATE OR REPLACE FUNCTION builder_state_save(p_game uuid, p_block text, p_version integer, p_state jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE v integer;
BEGIN
  IF p_state IS NULL OR jsonb_typeof(p_state) <> 'object' OR p_block !~ '^[a-z0-9_.-]{1,60}$' THEN
    RETURN builder__fail('bad_input');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM builder_games WHERE id = p_game AND phase <> 'afgelopen') THEN
    RETURN builder__fail('not_found');
  END IF;
  IF p_version = 0 THEN
    INSERT INTO builder_state (game_id, block_id, version, state) VALUES (p_game, p_block, 1, p_state)
    ON CONFLICT DO NOTHING;
    IF NOT FOUND THEN RETURN builder__fail('conflict'); END IF;
    v := 1;
  ELSE
    UPDATE builder_state SET version = version + 1, state = p_state, updated_at = now()
     WHERE game_id = p_game AND block_id = p_block AND version = p_version
     RETURNING version INTO v;
    IF v IS NULL THEN RETURN builder__fail('conflict'); END IF;
  END IF;
  PERFORM builder__touch(p_game);
  RETURN jsonb_build_object('ok', true, 'version', v);
END $$;

-- ── Gastenlijst, uitnodigingen, pasje ───────────────────────────────────────

CREATE OR REPLACE FUNCTION builder_invite(p_game uuid, p_host uuid, p_friend uuid, p_token text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE g builder_games; i builder_invites;
BEGIN
  g := builder__game(p_game, p_host);
  IF g.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  IF g.phase = 'afgelopen' THEN RETURN builder__fail('wrong_phase'); END IF;
  IF NOT EXISTS (SELECT 1 FROM builder_friends WHERE id = p_friend AND host_id = p_host AND archived_at IS NULL) THEN
    RETURN builder__fail('not_found');
  END IF;
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{64}$' THEN RETURN builder__fail('bad_input'); END IF;
  INSERT INTO builder_invites (game_id, friend_id, token) VALUES (g.id, p_friend, p_token)
  ON CONFLICT (game_id, friend_id) DO NOTHING;
  SELECT * INTO i FROM builder_invites WHERE game_id = g.id AND friend_id = p_friend;
  PERFORM builder__touch(g.id);
  RETURN jsonb_build_object('ok', true, 'invite_id', i.id, 'token', i.token);
END $$;

CREATE OR REPLACE FUNCTION builder_uninvite(p_game uuid, p_host uuid, p_friend uuid)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE g builder_games;
BEGIN
  g := builder__game(p_game, p_host);
  IF g.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  IF g.phase NOT IN ('klaar', 'open') THEN RETURN builder__fail('wrong_phase'); END IF;
  DELETE FROM builder_invites WHERE game_id = g.id AND friend_id = p_friend;
  PERFORM builder__touch(g.id);
  RETURN jsonb_build_object('ok', true);
END $$;

-- De uitnodigingslink openen: alleen wat bij DEZE uitnodiging hoort.
-- Zet de status op 'gezien' als hij nog op 'verstuurd' stond.
CREATE OR REPLACE FUNCTION builder_invite_open(p_token text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE i builder_invites; g builder_games; f builder_friends;
BEGIN
  SELECT * INTO i FROM builder_invites WHERE token = p_token;
  IF i.id IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO g FROM builder_games WHERE id = i.game_id;
  SELECT * INTO f FROM builder_friends WHERE id = i.friend_id;
  IF i.status = 'verstuurd' THEN
    UPDATE builder_invites SET status = 'gezien' WHERE id = i.id;
    i.status := 'gezien';
    PERFORM builder__touch(g.id);
  END IF;
  -- intake_form: welk intakeformulier bij dit spel hoort (setup.intake.form),
  -- zodat de uitnodigingslink ook de formulierlink is.
  RETURN jsonb_build_object('invite_id', i.id, 'name', f.name, 'game_name', g.name,
    'game_type', g.type, 'theme', g.theme, 'phase', g.phase, 'status', i.status,
    'intake_form', g.setup->'intake'->>'form');
END $$;

CREATE OR REPLACE FUNCTION builder_invite_respond(p_token text, p_status text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE i builder_invites; g builder_games;
BEGIN
  IF p_status NOT IN ('komt', 'komt_niet', 'op_afstand') THEN RETURN builder__fail('bad_input'); END IF;
  SELECT * INTO i FROM builder_invites WHERE token = p_token FOR UPDATE;
  IF i.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  SELECT * INTO g FROM builder_games WHERE id = i.game_id;
  IF g.phase NOT IN ('klaar', 'open') THEN RETURN builder__fail('wrong_phase'); END IF;
  UPDATE builder_invites SET status = p_status, responded_at = now() WHERE id = i.id;
  PERFORM builder__touch(g.id);
  RETURN jsonb_build_object('ok', true);
END $$;

-- Het pasje: wie ben ik, en (via de vaste link van mijn host) welk spel
-- staat er open en doe ik al mee.
CREATE OR REPLACE FUNCTION builder_pass_open(p_pass_token text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object(
    'friend_id', f.id, 'name', f.name,
    'game', (SELECT jsonb_build_object('id', g.id, 'name', g.name, 'type', g.type, 'phase', g.phase,
               'player', (SELECT jsonb_build_object('id', p.id, 'role', p.role, 'team_id', p.team_id)
                            FROM builder_players p WHERE p.game_id = g.id AND p.friend_id = f.id))
             FROM builder_host_links l JOIN builder_games g ON g.id = l.game_id
             WHERE l.host_id = f.host_id AND g.phase IN ('open', 'bezig', 'gepauzeerd')))
  FROM builder_friends f WHERE f.pass_token = p_pass_token AND f.archived_at IS NULL;
$$;

-- Aanmelden met het pasje in de wachtkamer. Meespelen kan alleen als het spel
-- open staat; op afstand meekijken kan zolang het spel loopt. Twee keer
-- aanmelden geeft dezelfde speler terug.
CREATE OR REPLACE FUNCTION builder_join(p_pass_token text, p_game uuid, p_role text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE f builder_friends; g builder_games; pl builder_players; inv builder_invites; r text;
BEGIN
  SELECT * INTO f FROM builder_friends WHERE pass_token = p_pass_token AND archived_at IS NULL;
  IF f.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  SELECT * INTO g FROM builder_games WHERE id = p_game AND host_id = f.host_id FOR UPDATE;
  IF g.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  SELECT * INTO pl FROM builder_players WHERE game_id = g.id AND friend_id = f.id;
  IF pl.id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', true, 'player_id', pl.id, 'role', pl.role, 'first', false);
  END IF;
  SELECT * INTO inv FROM builder_invites WHERE game_id = g.id AND friend_id = f.id;
  r := COALESCE(p_role, CASE WHEN inv.status = 'op_afstand' THEN 'op_afstand' ELSE 'speler' END);
  IF r NOT IN ('speler', 'op_afstand') THEN RETURN builder__fail('bad_input'); END IF;
  IF r = 'speler' AND g.phase <> 'open' THEN RETURN builder__fail('wrong_phase'); END IF;
  IF r = 'op_afstand' AND g.phase NOT IN ('open', 'bezig', 'gepauzeerd') THEN
    RETURN builder__fail('wrong_phase');
  END IF;
  INSERT INTO builder_players (game_id, friend_id, name, role) VALUES (g.id, f.id, f.name, r)
  RETURNING * INTO pl;
  IF inv.id IS NOT NULL AND inv.status IN ('verstuurd', 'gezien') THEN
    UPDATE builder_invites SET status = CASE WHEN r = 'speler' THEN 'komt' ELSE 'op_afstand' END,
      responded_at = now() WHERE id = inv.id;
  END IF;
  PERFORM builder__touch(g.id);
  RETURN jsonb_build_object('ok', true, 'player_id', pl.id, 'role', pl.role, 'first', true);
END $$;

-- Host: speler in een team zetten (of eruit, p_team NULL), of een speler
-- zonder pasje toevoegen (p_player NULL + p_name).
CREATE OR REPLACE FUNCTION builder_player_set(p_game uuid, p_host uuid, p_player uuid, p_team uuid, p_name text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE g builder_games; pl builder_players;
BEGIN
  g := builder__game(p_game, p_host);
  IF g.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  IF g.phase = 'afgelopen' THEN RETURN builder__fail('wrong_phase'); END IF;
  IF p_team IS NOT NULL AND NOT EXISTS (SELECT 1 FROM builder_teams WHERE id = p_team AND game_id = g.id) THEN
    RETURN builder__fail('not_found');
  END IF;
  IF p_player IS NULL THEN
    IF p_name IS NULL OR length(trim(p_name)) NOT BETWEEN 1 AND 60 THEN RETURN builder__fail('bad_input'); END IF;
    INSERT INTO builder_players (game_id, team_id, name) VALUES (g.id, p_team, trim(p_name)) RETURNING * INTO pl;
  ELSE
    SELECT * INTO pl FROM builder_players WHERE id = p_player AND game_id = g.id FOR UPDATE;
    IF pl.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
    IF pl.role = 'op_afstand' AND p_team IS NOT NULL THEN RETURN builder__fail('remote_player'); END IF;
    UPDATE builder_players SET team_id = p_team WHERE id = pl.id;
  END IF;
  PERFORM builder__touch(g.id);
  RETURN jsonb_build_object('ok', true, 'player_id', pl.id);
END $$;

-- ── Pogingen en zetten ──────────────────────────────────────────────────────

-- Een poging starten voor een team bij een moment. Bestaat er al een open
-- poging, dan die (geen tweede timer). p_seconds NULL = geen tijdslimiet.
CREATE OR REPLACE FUNCTION builder_attempt_start(p_game uuid, p_team uuid, p_moment text, p_seconds integer)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE g builder_games; a builder_attempts; n integer;
BEGIN
  SELECT * INTO g FROM builder_games WHERE id = p_game FOR UPDATE;
  IF g.id IS NULL OR NOT EXISTS (SELECT 1 FROM builder_teams WHERE id = p_team AND game_id = g.id) THEN
    RETURN builder__fail('not_found');
  END IF;
  IF g.phase <> 'bezig' THEN RETURN builder__fail('wrong_phase'); END IF;
  IF p_moment IS NULL OR p_moment !~ '^[a-z0-9_.-]{1,60}$'
     OR (p_seconds IS NOT NULL AND p_seconds NOT BETWEEN 1 AND 86400) THEN
    RETURN builder__fail('bad_input');
  END IF;
  SELECT * INTO a FROM builder_attempts
   WHERE game_id = g.id AND team_id = p_team AND moment = p_moment AND closed_at IS NULL;
  IF a.id IS NULL THEN
    SELECT COALESCE(max(nr), 0) + 1 INTO n FROM builder_attempts
     WHERE game_id = g.id AND team_id = p_team AND moment = p_moment;
    INSERT INTO builder_attempts (game_id, team_id, moment, nr, ends_at)
    VALUES (g.id, p_team, p_moment, n,
            CASE WHEN p_seconds IS NULL THEN NULL ELSE now() + make_interval(secs => p_seconds) END)
    RETURNING * INTO a;
    PERFORM builder__touch(g.id);
  END IF;
  RETURN jsonb_build_object('ok', true, 'attempt', to_jsonb(a) - 'game_id');
END $$;

-- Een zet vastleggen (uitslag + punten). p:
--   { game, request_id, attempt_id?, team_id?, moment, block, result,
--     reward?: {...}, points?: int, close?: bool }
-- Met attempt_id moet die poging nog open zijn en bij dit team horen; een
-- teruggezette, ingeleverde of verlopen poging neemt niets meer aan.
CREATE OR REPLACE FUNCTION builder_move(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE g builder_games; a builder_attempts; team uuid; pts integer; got integer; lid bigint; prev builder_log;
BEGIN
  IF p IS NULL OR (p->>'request_id') IS NULL OR (p->>'game') IS NULL THEN RETURN builder__fail('bad_input'); END IF;
  SELECT * INTO g FROM builder_games WHERE id = (p->>'game')::uuid FOR UPDATE;
  IF g.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  -- Nog een keer hetzelfde verzoek: hetzelfde antwoord, niets dubbel.
  SELECT * INTO prev FROM builder_log WHERE game_id = g.id AND request_id = (p->>'request_id')::uuid;
  IF prev.id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', true, 'log_id', prev.id, 'points', prev.points, 'repeat', true);
  END IF;
  IF g.phase <> 'bezig' THEN RETURN builder__fail('wrong_phase'); END IF;
  team := (p->>'team_id')::uuid;
  IF (p->>'attempt_id') IS NOT NULL THEN
    SELECT * INTO a FROM builder_attempts WHERE id = (p->>'attempt_id')::uuid AND game_id = g.id FOR UPDATE;
    IF a.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
    IF a.closed_at IS NOT NULL THEN RETURN builder__fail('attempt_closed'); END IF;
    IF a.ends_at IS NOT NULL AND now() > a.ends_at + interval '5 seconds' THEN
      UPDATE builder_attempts SET closed_at = now(), closed_by = 'tijd' WHERE id = a.id;
      RETURN builder__fail('attempt_closed');
    END IF;
    IF team IS NOT NULL AND team <> a.team_id THEN RETURN builder__fail('bad_input'); END IF;
    team := a.team_id;
  END IF;
  IF team IS NOT NULL AND NOT EXISTS (SELECT 1 FROM builder_teams WHERE id = team AND game_id = g.id) THEN
    RETURN builder__fail('not_found');
  END IF;
  pts := COALESCE((p->>'points')::integer, 0);
  IF pts <> 0 AND team IS NULL THEN RETURN builder__fail('bad_input'); END IF;
  got := CASE WHEN pts = 0 THEN 0 ELSE builder__add_points(team, pts) END;
  INSERT INTO builder_log (game_id, request_id, kind, moment, block, team_id, attempt_id, points, result, reward)
  VALUES (g.id, (p->>'request_id')::uuid, 'zet', p->>'moment', p->>'block', team, a.id, got,
          p->'result', p->'reward')
  RETURNING id INTO lid;
  IF a.id IS NOT NULL AND COALESCE((p->>'close')::boolean, true) THEN
    UPDATE builder_attempts SET closed_at = now(), closed_by = 'ingeleverd' WHERE id = a.id;
  END IF;
  PERFORM builder__touch(g.id);
  RETURN jsonb_build_object('ok', true, 'log_id', lid, 'points', got, 'repeat', false);
EXCEPTION WHEN invalid_text_representation THEN
  RETURN builder__fail('bad_input');
END $$;

-- ── Host-ingrepen ───────────────────────────────────────────────────────────
-- p: { game, host, actor, request_id, kind, reason, team_id?, points?,
--      reward?, seconds?, moment?, log_id? }
--   punten        points (+/−) voor één team; nooit onder 0
--   beloning      reward (vrij object: munten, powerup, kaart, stappen) voor
--                 één team; de speltype-code verwerkt het
--   tijd          seconds erbij (of eraf) voor: de open poging van één team
--                 bij moment, alle open pogingen bij moment (team leeg), of
--                 de totale speltijd (team en moment leeg)
--   terugzetten   de open of laatste poging van een team bij moment sluiten;
--                 de punten van zijn zetten gaan eraf. De volgende poging
--                 krijgt een nieuw nummer en een eigen tijd.
--   beurt         wie aan de beurt is (snapshot.beurt = team)
--   terugdraaien  één eerdere zet of ingreep (log_id) ongedaan maken
-- Een reden is verplicht. De actor komt van de server, nooit uit een formulier.
CREATE OR REPLACE FUNCTION builder_host_ingreep(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  g builder_games; prev builder_log; target builder_log; v_kind text; team uuid;
  got integer := 0; secs integer := 0; lid bigint; n integer := 0; a builder_attempts;
BEGIN
  IF p IS NULL OR (p->>'request_id') IS NULL OR (p->>'game') IS NULL OR (p->>'host') IS NULL THEN
    RETURN builder__fail('bad_input');
  END IF;
  IF COALESCE(length(trim(p->>'reason')), 0) = 0 THEN RETURN builder__fail('reason_required'); END IF;
  g := builder__game((p->>'game')::uuid, (p->>'host')::uuid);
  IF g.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  SELECT * INTO prev FROM builder_log WHERE game_id = g.id AND request_id = (p->>'request_id')::uuid;
  IF prev.id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', true, 'log_id', prev.id, 'repeat', true);
  END IF;
  IF g.phase NOT IN ('bezig', 'gepauzeerd') THEN RETURN builder__fail('wrong_phase'); END IF;
  v_kind := p->>'kind';
  team := (p->>'team_id')::uuid;
  IF team IS NOT NULL AND NOT EXISTS (SELECT 1 FROM builder_teams WHERE id = team AND game_id = g.id) THEN
    RETURN builder__fail('not_found');
  END IF;

  IF v_kind = 'punten' THEN
    IF team IS NULL OR COALESCE((p->>'points')::integer, 0) = 0 THEN RETURN builder__fail('bad_input'); END IF;
    got := builder__add_points(team, (p->>'points')::integer);

  ELSIF v_kind = 'beloning' THEN
    IF team IS NULL OR jsonb_typeof(p->'reward') IS DISTINCT FROM 'object' THEN RETURN builder__fail('bad_input'); END IF;

  ELSIF v_kind = 'tijd' THEN
    secs := COALESCE((p->>'seconds')::integer, 0);
    IF secs = 0 OR abs(secs) > 3600 THEN RETURN builder__fail('bad_input'); END IF;
    IF (p->>'moment') IS NULL THEN
      IF team IS NOT NULL THEN RETURN builder__fail('bad_input'); END IF;
      IF g.ends_at IS NULL AND NOT (g.snapshot ? 'pauze_rest') THEN RETURN builder__fail('no_timer'); END IF;
      UPDATE builder_games SET
        ends_at = CASE WHEN ends_at IS NULL THEN NULL ELSE ends_at + make_interval(secs => secs) END,
        snapshot = CASE WHEN snapshot ? 'pauze_rest'
                        THEN snapshot || jsonb_build_object('pauze_rest',
                             greatest(0, (snapshot->>'pauze_rest')::integer + secs))
                        ELSE snapshot END
       WHERE id = g.id;
      n := 1;
    ELSE
      UPDATE builder_attempts SET ends_at = ends_at + make_interval(secs => secs)
       WHERE game_id = g.id AND moment = p->>'moment' AND closed_at IS NULL AND ends_at IS NOT NULL
         AND (team IS NULL OR team_id = team);
      GET DIAGNOSTICS n = ROW_COUNT;
      IF n = 0 THEN RETURN builder__fail('no_timer'); END IF;
    END IF;

  ELSIF v_kind = 'terugzetten' THEN
    IF team IS NULL OR (p->>'moment') IS NULL THEN RETURN builder__fail('bad_input'); END IF;
    SELECT * INTO a FROM builder_attempts
     WHERE game_id = g.id AND team_id = team AND moment = p->>'moment'
     ORDER BY nr DESC LIMIT 1 FOR UPDATE;
    IF a.id IS NULL THEN RETURN builder__fail('nothing_to_reset'); END IF;
    UPDATE builder_attempts SET closed_at = COALESCE(closed_at, now()), closed_by = 'teruggezet' WHERE id = a.id;
    -- De punten van de zetten van deze poging eraf.
    SELECT COALESCE(sum(points), 0) INTO got FROM builder_log
     WHERE attempt_id = a.id AND builder_log.kind = 'zet' AND undone_by IS NULL;
    got := CASE WHEN got = 0 THEN 0 ELSE builder__add_points(team, -got) END;

  ELSIF v_kind = 'beurt' THEN
    IF team IS NULL THEN RETURN builder__fail('bad_input'); END IF;
    UPDATE builder_games SET snapshot = snapshot || jsonb_build_object('beurt', team) WHERE id = g.id;

  ELSIF v_kind = 'terugdraaien' THEN
    SELECT * INTO target FROM builder_log WHERE id = (p->>'log_id')::bigint AND game_id = g.id FOR UPDATE;
    IF target.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
    IF target.undone_by IS NOT NULL OR target.kind = 'fase' OR target.undoes IS NOT NULL
       OR target.sub IN ('terugzetten', 'beurt') THEN
      RETURN builder__fail('cannot_undo');
    END IF;
    team := target.team_id;
    IF target.points <> 0 THEN got := builder__add_points(team, -target.points); END IF;
    IF target.sub = 'tijd' AND target.seconds <> 0 THEN
      secs := -target.seconds;
      IF target.moment IS NULL THEN
        UPDATE builder_games SET ends_at = ends_at + make_interval(secs => secs)
         WHERE id = g.id AND ends_at IS NOT NULL;
      ELSE
        UPDATE builder_attempts SET ends_at = ends_at + make_interval(secs => secs)
         WHERE game_id = g.id AND moment = target.moment AND closed_at IS NULL AND ends_at IS NOT NULL
           AND (target.team_id IS NULL OR team_id = target.team_id);
      END IF;
    END IF;
  ELSE
    RETURN builder__fail('bad_input');
  END IF;

  INSERT INTO builder_log (game_id, request_id, kind, sub, moment, team_id, attempt_id, points, seconds,
                           reward, actor, reason, undoes)
  VALUES (g.id, (p->>'request_id')::uuid, 'ingreep', v_kind, p->>'moment', team, a.id, got, secs,
          CASE WHEN v_kind = 'beloning' THEN p->'reward' END,
          (p->>'actor')::uuid, trim(p->>'reason'), target.id)
  RETURNING id INTO lid;
  IF target.id IS NOT NULL THEN UPDATE builder_log SET undone_by = lid WHERE id = target.id; END IF;
  -- Terugzetten: de zetten van die poging tellen niet meer mee (uitslag per onderdeel).
  IF v_kind = 'terugzetten' THEN
    UPDATE builder_log SET undone_by = lid
     WHERE attempt_id = a.id AND builder_log.kind = 'zet' AND undone_by IS NULL;
  END IF;
  RETURN jsonb_build_object('ok', true, 'log_id', lid, 'points', got, 'seconds', secs,
                            'affected', n, 'version', builder__touch(g.id));
EXCEPTION WHEN invalid_text_representation THEN
  RETURN builder__fail('bad_input');
END $$;

-- Geschiedenis voor de host (console): nieuwste eerst.
CREATE OR REPLACE FUNCTION builder_log_list(p_game uuid, p_host uuid, p_limit integer)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(to_jsonb(l) - 'game_id' - 'request_id' ORDER BY l.id DESC), '[]'::jsonb)
  FROM (SELECT * FROM builder_log WHERE game_id = p_game
          AND EXISTS (SELECT 1 FROM builder_games WHERE id = p_game AND host_id = p_host)
        ORDER BY id DESC LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 500)) l;
$$;

-- ── Resultaten ──────────────────────────────────────────────────────────────

-- Vaste uitslag wegschrijven (bij pauze en einde, of op verzoek). Punten per
-- team; per onderdeel uit de geschiedenis (bouwsteen, anders moment, anders
-- soort ingreep; wat teruggedraaid is telt niet). Winnaar: opgegeven, anders het
-- team met de meeste punten (bij gelijkspel geen winnaar).
CREATE OR REPLACE FUNCTION builder__results_write(p_game uuid, p_winner_team uuid, p_winner_label text)
RETURNS void LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE g builder_games; w uuid; wl text; top integer; tops integer;
BEGIN
  SELECT * INTO g FROM builder_games WHERE id = p_game;
  SELECT max(score), count(*) FILTER (WHERE score = (SELECT max(score) FROM builder_teams WHERE game_id = p_game))
    INTO top, tops FROM builder_teams WHERE game_id = p_game;
  IF p_winner_team IS NOT NULL THEN
    w := p_winner_team; wl := p_winner_label;
  ELSIF g.phase = 'afgelopen' AND tops = 1 AND top > 0 THEN
    SELECT id INTO w FROM builder_teams WHERE game_id = p_game AND score = top;
  ELSE
    -- Bij pauze een eerder opgegeven winnaar laten staan.
    SELECT winner_team_id, winner_label INTO w, wl FROM builder_results WHERE game_id = p_game;
  END IF;

  INSERT INTO builder_results (game_id, host_id, type, name, label, finished, winner_team_id,
                               winner_label, duration_seconds, last_played_at, written_at)
  VALUES (g.id, g.host_id, g.type, g.name, g.label, g.phase = 'afgelopen', w, wl,
          g.played_seconds, g.last_activity_at, now())
  ON CONFLICT (game_id) DO UPDATE SET
    name = EXCLUDED.name, label = EXCLUDED.label, finished = EXCLUDED.finished,
    winner_team_id = EXCLUDED.winner_team_id, winner_label = EXCLUDED.winner_label,
    duration_seconds = EXCLUDED.duration_seconds, last_played_at = EXCLUDED.last_played_at,
    written_at = now();

  DELETE FROM builder_result_teams WHERE game_id = g.id;
  INSERT INTO builder_result_teams (game_id, team_id, name, color, place, points, scores)
  SELECT g.id, t.id, t.name, t.color,
         rank() OVER (ORDER BY (t.id = w) DESC, t.score DESC),
         t.score,
         COALESCE((SELECT jsonb_object_agg(k, s) FROM (
                     SELECT COALESCE(l.block, l.moment, l.sub, 'overig') AS k, sum(l.points) AS s
                       FROM builder_log l
                      WHERE l.game_id = g.id AND l.team_id = t.id AND l.points <> 0
                        AND l.undone_by IS NULL AND l.kind IN ('zet', 'ingreep')
                        -- teruggedraaide rijen tellen al niet; de terugdraai-rij zelf dus ook niet
                        AND COALESCE(l.sub, '') NOT IN ('terugzetten', 'terugdraaien')
                      GROUP BY 1) x), '{}'::jsonb)
    FROM builder_teams t WHERE t.game_id = g.id;

  DELETE FROM builder_result_players WHERE game_id = g.id;
  INSERT INTO builder_result_players (game_id, player_id, friend_id, team_id, name, role)
  SELECT g.id, p.id, p.friend_id, p.team_id, p.name, p.role FROM builder_players p WHERE p.game_id = g.id;
END $$;

CREATE OR REPLACE FUNCTION builder_results_write(p_game uuid, p_host uuid)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE g builder_games;
BEGIN
  g := builder__game(p_game, p_host);
  IF g.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  IF g.phase IN ('klaar', 'open') THEN RETURN builder__fail('wrong_phase'); END IF;
  PERFORM builder__results_write(g.id, NULL, NULL);
  RETURN jsonb_build_object('ok', true);
END $$;

-- Statistieken per vriend over alle spellen van deze host. Punten tellen per
-- team: een vriend "heeft" de punten van het team waarin hij of zij zat.
-- Op afstand telt niet mee.
CREATE OR REPLACE FUNCTION builder_friend_stats(p_host uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(x ORDER BY x->>'name'), '[]'::jsonb) FROM (
    SELECT jsonb_build_object(
      'friend_id', f.id, 'name', f.name,
      'games', count(rp.game_id),
      'wins', count(rp.game_id) FILTER (WHERE r.finished AND r.winner_team_id = rp.team_id),
      'points', COALESCE(sum(rt.points), 0),
      'per_game', COALESCE(jsonb_agg(jsonb_build_object(
          'game_id', r.game_id, 'type', r.type, 'name', r.name, 'finished', r.finished,
          'team', rt.name, 'place', rt.place, 'points', rt.points, 'scores', rt.scores,
          'won', r.finished AND r.winner_team_id = rp.team_id, 'last_played_at', r.last_played_at)
          ORDER BY r.last_played_at DESC) FILTER (WHERE r.game_id IS NOT NULL), '[]'::jsonb)) AS x
    FROM builder_friends f
    LEFT JOIN builder_result_players rp ON rp.friend_id = f.id AND rp.role = 'speler'
    LEFT JOIN builder_results r ON r.game_id = rp.game_id AND r.host_id = p_host
    LEFT JOIN builder_result_teams rt ON rt.game_id = rp.game_id AND rt.team_id = rp.team_id
    WHERE f.host_id = p_host
    GROUP BY f.id, f.name) s;
$$;

CREATE OR REPLACE FUNCTION builder_results_list(p_host uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'game_id', r.game_id, 'type', r.type, 'name', r.name, 'label', r.label,
    'finished', r.finished, 'winner_team_id', r.winner_team_id, 'winner_label', r.winner_label,
    'duration_seconds', r.duration_seconds, 'last_played_at', r.last_played_at,
    'teams', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'team_id', t.team_id, 'name', t.name, 'color', t.color, 'place', t.place,
        'points', t.points, 'scores', t.scores,
        'players', COALESCE((SELECT jsonb_agg(p.name ORDER BY p.name) FROM builder_result_players p
                              WHERE p.game_id = r.game_id AND p.team_id = t.team_id), '[]'::jsonb))
        ORDER BY t.place) FROM builder_result_teams t WHERE t.game_id = r.game_id), '[]'::jsonb))
    ORDER BY r.last_played_at DESC), '[]'::jsonb)
  FROM builder_results r WHERE r.host_id = p_host;
$$;

-- ── TV ──────────────────────────────────────────────────────────────────────
-- Vaste, met de hand gekozen velden. Geen tokens, geen vriend-ids, geen
-- bouwsteen-stand, geen uitslag-inhoud van zetten (alleen punten). Van de
-- momentopname alleen snapshot.publiek.
CREATE OR REPLACE FUNCTION builder_tv_state(p_game uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object(
    'game_id', g.id, 'type', g.type, 'opzet', g.setup->>'opzet', 'name', g.name,
    'theme', g.theme, 'phase', g.phase, 'version', g.version, 'ends_at', g.ends_at,
    'beurt', g.snapshot->'beurt', 'publiek', COALESCE(g.snapshot->'publiek', '{}'::jsonb),
    'teams', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'color', t.color, 'score', t.score,
        'players', COALESCE((SELECT jsonb_agg(p.name ORDER BY p.joined_at) FROM builder_players p
                              WHERE p.team_id = t.id AND p.role = 'speler'), '[]'::jsonb))
        ORDER BY t.position) FROM builder_teams t WHERE t.game_id = g.id), '[]'::jsonb),
    'waiting', COALESCE((SELECT jsonb_agg(p.name ORDER BY p.joined_at) FROM builder_players p
                          WHERE p.game_id = g.id AND p.role = 'speler' AND p.team_id IS NULL), '[]'::jsonb),
    'recent', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'kind', l.kind, 'sub', l.sub, 'block', l.block, 'team_id', l.team_id, 'points', l.points,
        'at', l.created_at) ORDER BY l.id DESC)
        FROM (SELECT * FROM builder_log WHERE game_id = g.id AND kind <> 'fase' AND undone_by IS NULL
              ORDER BY id DESC LIMIT 8) l), '[]'::jsonb))
  FROM builder_games g WHERE g.id = p_game AND g.phase <> 'klaar';
$$;

-- ── Rechten op functies ─────────────────────────────────────────────────────

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'builder__touch(uuid)', 'builder__game(uuid, uuid)', 'builder__fail(text)',
    'builder__add_points(uuid, integer)', 'builder__results_write(uuid, uuid, text)',
    'builder_friend_add(uuid, text, text)', 'builder_friend_update(uuid, uuid, text, boolean)',
    'builder_friends_list(uuid)', 'builder_push_subscribe(text, jsonb)',
    'builder_host_link_set(uuid, text, uuid)', 'builder_host_link_resolve(text)',
    'builder_game_create(jsonb)', 'builder_game_setup(uuid, uuid, jsonb, text)',
    'builder_game_load(uuid, uuid)', 'builder_games_list(uuid)',
    'builder_game_phase(uuid, uuid, text, uuid, uuid, text)',
    'builder_snapshot_save(uuid, uuid, integer, jsonb)',
    'builder_state_load(uuid, text)', 'builder_state_save(uuid, text, integer, jsonb)',
    'builder_invite(uuid, uuid, uuid, text)', 'builder_uninvite(uuid, uuid, uuid)',
    'builder_invite_open(text)', 'builder_invite_respond(text, text)',
    'builder_pass_open(text)', 'builder_join(text, uuid, text)',
    'builder_player_set(uuid, uuid, uuid, uuid, text)',
    'builder_attempt_start(uuid, uuid, text, integer)', 'builder_move(jsonb)',
    'builder_host_ingreep(jsonb)', 'builder_log_list(uuid, uuid, integer)',
    'builder_results_write(uuid, uuid)', 'builder_friend_stats(uuid)', 'builder_results_list(uuid)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
  REVOKE ALL ON FUNCTION builder_tv_state(uuid) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION builder_tv_state(uuid) TO anon, authenticated, service_role;
END $$;
