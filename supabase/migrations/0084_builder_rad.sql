-- 0084_builder_rad.sql
--
-- Game builder · het rad. Eén tabel met draaien; elke rij is meteen het
-- realtime-bericht naar de TV. Hangt aan de kern (0083_builder_kern.sql) en
-- raakt geen M!XTER-tabel.
--
-- ── Wat hier staat ───────────────────────────────────────────────────────────
--   builder_spins          één draai: welk rad, welk team, welk vak, en de
--                          hoeken en duur waarmee iPad en TV EXACT dezelfde
--                          animatie afspelen
--   builder_spin_rest      rusthoek van een rad (waar de vorige draai stopte)
--   builder_spin_record    draai vastleggen (server; weigert als er nog een
--                          draai loopt, of als de starthoek niet klopt)
--   builder_spin_latest    laatste draai van een spel (TV die later aanhaakt)
--   builder_spin_apply     effect één keer toepassen (applied_at)
--
-- ── Wie bepaalt de uitslag ───────────────────────────────────────────────────
-- De server (src/lib/server/builder/spins.ts) kiest het vak met een
-- cryptografisch toevalsgetal en rekent de eindhoek uit. De iPad stuurt alleen
-- de veegsnelheid mee; die bepaalt het aantal slagen en de duur, nooit het vak.
--
-- ── Geheim ───────────────────────────────────────────────────────────────────
-- Een draai is openbaar (hij staat ook groot op de TV). anon mag lezen, voor
-- realtime; schrijven kan alleen service_role via de functies hieronder.
--
-- Herhaalbaar. Handmatig draaien in de Supabase SQL Editor, NA 0083.

CREATE TABLE IF NOT EXISTS builder_spins (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id      uuid NOT NULL REFERENCES builder_games(id) ON DELETE CASCADE,
  wheel_id     text NOT NULL CHECK (wheel_id ~ '^[a-z0-9-]{1,40}$'),
  team_id      uuid,
  team_label   text CHECK (team_label IS NULL OR length(team_label) <= 60),
  segment_id   text NOT NULL CHECK (segment_id ~ '^[a-z0-9-]{1,40}$'),
  start_angle  double precision NOT NULL CHECK (start_angle >= 0 AND start_angle < 360),
  end_angle    double precision NOT NULL CHECK (end_angle > start_angle),
  duration_ms  integer NOT NULL CHECK (duration_ms BETWEEN 0 AND 15000),
  started_at   timestamptz NOT NULL DEFAULT now(),
  applied_at   timestamptz
);

CREATE INDEX IF NOT EXISTS builder_spins_game_idx
  ON builder_spins (game_id, started_at DESC);
CREATE INDEX IF NOT EXISTS builder_spins_wheel_idx
  ON builder_spins (game_id, wheel_id, started_at DESC);

ALTER TABLE builder_spins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON builder_spins FROM anon, authenticated;
GRANT SELECT ON builder_spins TO anon, authenticated;
DROP POLICY IF EXISTS builder_spins_read ON builder_spins;
CREATE POLICY builder_spins_read ON builder_spins
  FOR SELECT TO anon, authenticated USING (true);

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE builder_spins;
EXCEPTION WHEN others THEN null;
END $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Functies
-- ═════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION builder__spin_json(s builder_spins) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object(
    'id', s.id, 'game_id', s.game_id, 'wheel_id', s.wheel_id,
    'team_id', s.team_id, 'team_label', s.team_label, 'segment_id', s.segment_id,
    'start_angle', s.start_angle, 'end_angle', s.end_angle,
    'duration_ms', s.duration_ms, 'started_at', s.started_at, 'applied_at', s.applied_at
  );
$$;

-- Rusthoek van een rad in [0, 360): waar de laatste draai stopte, anders 0.
CREATE OR REPLACE FUNCTION builder_spin_rest(p_game_id uuid, p_wheel_id text)
RETURNS double precision LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT COALESCE(
    (SELECT end_angle - 360 * floor(end_angle / 360)
       FROM builder_spins
      WHERE game_id = p_game_id AND wheel_id = p_wheel_id
      ORDER BY started_at DESC, id DESC LIMIT 1),
    0);
$$;

-- Draai vastleggen. p: { game_id, wheel_id, team_id?, team_label?, segment_id,
-- start_angle, end_angle, duration_ms }.
--   busy   er loopt nog een draai in dit spel (op welk rad ook): de TV toont
--          er maar één tegelijk
--   stale  de starthoek is niet de rusthoek van dit rad (iemand anders draaide
--          er net tussendoor); de server rekent opnieuw
CREATE OR REPLACE FUNCTION builder_spin_record(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_game  uuid;
  v_wheel text;
  v_rest  double precision;
  s       builder_spins;
BEGIN
  IF jsonb_typeof(p) IS DISTINCT FROM 'object' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;
  BEGIN
    v_game  := (p->>'game_id')::uuid;
  EXCEPTION WHEN others THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END;
  v_wheel := p->>'wheel_id';
  IF v_game IS NULL OR v_wheel IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM builder_games WHERE id = v_game AND phase IN ('bezig', 'gepauzeerd')) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;

  -- Eén draai tegelijk per spel.
  PERFORM pg_advisory_xact_lock(hashtext('builder_spin:' || v_game::text));

  IF EXISTS (SELECT 1 FROM builder_spins
              WHERE game_id = v_game
                AND started_at + make_interval(secs => duration_ms / 1000.0) > now()) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'busy');
  END IF;

  v_rest := builder_spin_rest(v_game, v_wheel);
  IF abs(v_rest - (p->>'start_angle')::double precision) > 1e-6 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'stale', 'rest', v_rest);
  END IF;

  BEGIN
    INSERT INTO builder_spins (game_id, wheel_id, team_id, team_label, segment_id,
                               start_angle, end_angle, duration_ms)
    VALUES (v_game, v_wheel, NULLIF(p->>'team_id', '')::uuid, NULLIF(p->>'team_label', ''),
            p->>'segment_id', (p->>'start_angle')::double precision,
            (p->>'end_angle')::double precision, (p->>'duration_ms')::integer)
    RETURNING * INTO s;
  EXCEPTION WHEN check_violation OR invalid_text_representation OR numeric_value_out_of_range THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END;

  RETURN jsonb_build_object('ok', true, 'spin', builder__spin_json(s));
END $$;

-- Laatste draai van een spel, of NULL. Openbaar (zelfde gegevens als realtime).
CREATE OR REPLACE FUNCTION builder_spin_latest(p_game_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT builder__spin_json(s) FROM builder_spins s
   WHERE s.game_id = p_game_id
   ORDER BY s.started_at DESC, s.id DESC LIMIT 1;
$$;

-- Effect toepassen: precies één keer. first = true alleen bij de eerste aanroep.
-- p_game_id: de draai moet bij dit spel horen (de server geeft het spel mee
-- waarvoor de host is ingelogd).
CREATE OR REPLACE FUNCTION builder_spin_apply(p_spin_id uuid, p_game_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  s builder_spins;
BEGIN
  UPDATE builder_spins SET applied_at = now()
   WHERE id = p_spin_id AND applied_at IS NULL
     AND (p_game_id IS NULL OR game_id = p_game_id)
  RETURNING * INTO s;
  IF FOUND THEN
    RETURN jsonb_build_object('ok', true, 'first', true, 'spin', builder__spin_json(s));
  END IF;
  SELECT * INTO s FROM builder_spins
   WHERE id = p_spin_id AND (p_game_id IS NULL OR game_id = p_game_id);
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  RETURN jsonb_build_object('ok', true, 'first', false, 'spin', builder__spin_json(s));
END $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Functierechten
-- ═════════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'builder__spin_json(builder_spins)',
    'builder_spin_rest(uuid, text)',
    'builder_spin_record(jsonb)',
    'builder_spin_apply(uuid, uuid)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
  -- De TV (anon) mag de laatste draai opvragen; builder__spin_json heeft hij
  -- daarvoor niet zelf nodig, de functie draait met de rechten van de aanroeper
  -- maar leest alleen wat anon via de policy al mag zien.
  REVOKE ALL ON FUNCTION builder_spin_latest(uuid) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION builder_spin_latest(uuid) TO anon, authenticated, service_role;
  GRANT EXECUTE ON FUNCTION builder__spin_json(builder_spins) TO anon, authenticated;
END $$;
