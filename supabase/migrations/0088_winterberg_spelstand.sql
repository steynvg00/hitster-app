-- 0088_winterberg_spelstand.sql
--
-- Winterberg · "De verloren schat": de spelstand van het bordspel.
--
-- ── Opzet (voorstel) ─────────────────────────────────────────────────────────
-- Zoals het speelbare spel (winterberg/editor/play.js): de hele stand is één
-- JSON-document. De regels rekenen in TypeScript (src/lib/familie/winterberg/
-- engine.ts); de database bewaart, telt versies en voorkomt dat twee
-- apparaten tegelijk een oude stand overschrijven.
--
--   winterberg_state    de volledige stand, GEHEIM: kaarten, schatstukken,
--                       de schattegel en de juiste vlag. Alleen service_role.
--   winterberg_public   wat de TV mag zien (posities, munten, aantal
--                       stukken, nieuws). anon mag lezen; realtime.
--   winterberg_events   wat er gebeurde, per versie (geschiedenis, en om
--                       een fout terug te kunnen draaien)
--
--   winterberg_load(game)                       stand + versie
--   winterberg_save(game, versie, stand, tv, ev) alleen als de versie klopt
--
-- Raakt geen M!XUP-tabel; hangt aan familie_games (0083).
--
-- Herhaalbaar. Handmatig draaien in de Supabase SQL Editor, NA 0083–0087.

CREATE TABLE IF NOT EXISTS winterberg_state (
  game_id    uuid PRIMARY KEY REFERENCES familie_games(id) ON DELETE CASCADE,
  version    integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  state      jsonb   NOT NULL CHECK (jsonb_typeof(state) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS winterberg_public (
  game_id    uuid PRIMARY KEY REFERENCES familie_games(id) ON DELETE CASCADE,
  version    integer NOT NULL DEFAULT 0,
  view       jsonb   NOT NULL CHECK (jsonb_typeof(view) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS winterberg_events (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  game_id    uuid    NOT NULL REFERENCES familie_games(id) ON DELETE CASCADE,
  version    integer NOT NULL,
  action     jsonb   NOT NULL,
  events     jsonb   NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS winterberg_events_game_idx ON winterberg_events (game_id, version);

ALTER TABLE winterberg_state  ENABLE ROW LEVEL SECURITY;
ALTER TABLE winterberg_public ENABLE ROW LEVEL SECURITY;
ALTER TABLE winterberg_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON winterberg_state, winterberg_events, winterberg_public FROM anon, authenticated;

-- Alleen het openbare deel is leesbaar voor de TV.
GRANT SELECT ON winterberg_public TO anon, authenticated;
DROP POLICY IF EXISTS winterberg_public_read ON winterberg_public;
CREATE POLICY winterberg_public_read ON winterberg_public
  FOR SELECT TO anon, authenticated USING (true);

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE winterberg_public;
EXCEPTION WHEN others THEN null;
END $$;

CREATE OR REPLACE FUNCTION winterberg_load(p_game_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object('version', s.version, 'state', s.state)
  FROM winterberg_state s WHERE s.game_id = p_game_id;
$$;

-- p_version = de versie waarop de stand is uitgerekend (0 = nieuw spel).
-- Klopt hij niet meer, dan heeft een ander apparaat intussen gezet: conflict.
CREATE OR REPLACE FUNCTION winterberg_save(
  p_game_id uuid,
  p_version integer,
  p_state   jsonb,
  p_view    jsonb,
  p_action  jsonb,
  p_events  jsonb
) RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_new integer;
BEGIN
  IF p_state IS NULL OR jsonb_typeof(p_state) <> 'object'
     OR p_view IS NULL OR jsonb_typeof(p_view) <> 'object' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM familie_games WHERE id = p_game_id) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;

  IF p_version = 0 THEN
    INSERT INTO winterberg_state (game_id, version, state)
    VALUES (p_game_id, 1, p_state)
    ON CONFLICT (game_id) DO NOTHING;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'conflict');
    END IF;
    v_new := 1;
  ELSE
    UPDATE winterberg_state
       SET version = version + 1, state = p_state, updated_at = now()
     WHERE game_id = p_game_id AND version = p_version
    RETURNING version INTO v_new;
    IF v_new IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'conflict');
    END IF;
  END IF;

  INSERT INTO winterberg_public (game_id, version, view, updated_at)
  VALUES (p_game_id, v_new, p_view, now())
  ON CONFLICT (game_id) DO UPDATE
    SET version = EXCLUDED.version, view = EXCLUDED.view, updated_at = now();

  INSERT INTO winterberg_events (game_id, version, action, events)
  VALUES (p_game_id, v_new, COALESCE(p_action, '{}'::jsonb), COALESCE(p_events, '[]'::jsonb));

  RETURN jsonb_build_object('ok', true, 'version', v_new);
END $$;

DO $$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'winterberg_load(uuid)',
    'winterberg_save(uuid, integer, jsonb, jsonb, jsonb, jsonb)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;
