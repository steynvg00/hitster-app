-- 0087_builder_intake.sql
--
-- Game builder · het intakeformulier. Eén antwoord per persoon per veld,
-- autosave per vraag, hervatten, versturen en een lock-moment. Bouwt voort op
-- de uitnodigingen (token per persoon) uit 0085 en raakt geen M!XUP-tabel.
--
-- ── Wat hier staat ───────────────────────────────────────────────────────────
--   builder_intake_answers   (form, persoon, veld) → antwoord (jsonb)
--   builder_intake_status    (form, persoon) → waar was hij, verstuurd wanneer
--   bucket builder-media     PRIVÉ, voor spraakopnames (foto's en tekeningen
--                            gaan als JPEG naar familie-fotos, zoals in 0085)
--
-- ── Niemand ziet de antwoorden vooraf ────────────────────────────────────────
--   * beide tabellen: RLS aan, GEEN policy, rechten ingetrokken voor anon en
--     authenticated. Alleen service_role (de server) via de functies hieronder;
--   * builder_intake_open / _save / _submit vinden de persoon bij het token en
--     raken UITSLUITEND diens antwoorden;
--   * builder_intake_progress (spelleider) geeft per persoon alleen hoeveel
--     vragen er beantwoord zijn en of hij verstuurd is. Nooit een antwoord.
--
-- ── Doorschrijven naar de challenges ─────────────────────────────────────────
-- Velden met een `fact` in de config (bv. kinderfoto → photo, stopzin → quote)
-- schrijven hun antwoord ook in familie_person_facts (field = veld-id), net
-- als het formulier uit 0085. "Wie is dit?" en "Wie zei dit?" vinden ze daar.
--
-- ── Sluiten ──────────────────────────────────────────────────────────────────
-- Zoals 0085: opslaan kan zolang het spel in de lobby staat (gedeelde lock op
-- de spelrij). Een eigen lock-tijd per formulier controleert de server.
--
-- Herhaalbaar. Handmatig draaien in de Supabase SQL Editor, NA 0083 t/m 0086.

CREATE TABLE IF NOT EXISTS builder_intake_answers (
  form_id     text NOT NULL CHECK (form_id ~ '^[a-z0-9-]{1,40}$'),
  person_id   uuid NOT NULL REFERENCES familie_people(id) ON DELETE CASCADE,
  field_id    text NOT NULL CHECK (field_id ~ '^[a-z][a-z_]{1,40}$'),
  answer      jsonb NOT NULL CHECK (pg_column_size(answer) <= 16384),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (form_id, person_id, field_id)
);

CREATE TABLE IF NOT EXISTS builder_intake_status (
  form_id      text NOT NULL CHECK (form_id ~ '^[a-z0-9-]{1,40}$'),
  person_id    uuid NOT NULL REFERENCES familie_people(id) ON DELETE CASCADE,
  position     integer NOT NULL DEFAULT 0 CHECK (position BETWEEN 0 AND 200),
  submitted_at timestamptz,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (form_id, person_id)
);

ALTER TABLE builder_intake_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE builder_intake_status  ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON builder_intake_answers, builder_intake_status FROM anon, authenticated;

-- Privé-bucket voor spraakopnames: geen policy, alleen de server.
DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    EXECUTE $q$
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES ('builder-media', 'builder-media', false, 3145728,
              ARRAY['audio/mp4', 'audio/webm', 'audio/ogg', 'audio/mpeg'])
      ON CONFLICT (id) DO UPDATE
        SET public = false, file_size_limit = 3145728,
            allowed_mime_types = ARRAY['audio/mp4', 'audio/webm', 'audio/ogg', 'audio/mpeg']
    $q$;
  END IF;
END $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Functies (alleen service_role; de server controleert het token)
-- ═════════════════════════════════════════════════════════════════════════════

-- Persoon bij een token, of niets.
CREATE OR REPLACE FUNCTION builder__intake_person(p_token text)
RETURNS familie_people LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT p.* FROM familie_invites i JOIN familie_people p ON p.id = i.person_id
   WHERE p_token ~ '^[0-9a-f]{64}$' AND i.token = p_token;
$$;

-- Openen: wie ben ik, staat het nog open, MIJN antwoorden, waar was ik, en de
-- namen in dit spel (voor "kies een persoon" en "voorspelling").
CREATE OR REPLACE FUNCTION builder_intake_open(p_token text, p_form_id text)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = public, pg_temp AS $$
DECLARE
  p familie_people;
  g familie_games;
  s builder_intake_status;
BEGIN
  p := builder__intake_person(p_token);
  IF p.id IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO g FROM familie_games WHERE id = p.game_id;
  SELECT * INTO s FROM builder_intake_status WHERE form_id = p_form_id AND person_id = p.id;
  RETURN jsonb_build_object(
    'person_id', p.id,
    'name',      p.name,
    'game_name', g.name,
    'open',      g.status = 'lobby',
    'position',  COALESCE(s.position, 0),
    'submitted_at', s.submitted_at,
    'answers',   COALESCE((SELECT jsonb_object_agg(a.field_id, a.answer)
                             FROM builder_intake_answers a
                            WHERE a.form_id = p_form_id AND a.person_id = p.id), '{}'::jsonb),
    'people',    COALESCE((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name)
                                            ORDER BY x.sort_order, x.name)
                             FROM familie_people x WHERE x.game_id = p.game_id), '[]'::jsonb)
  );
END $$;

-- Eén antwoord opslaan (autosave bij Volgende).
--   p_mode      'set' (p_answer bewaren) | 'clear' (overgeslagen) | 'keep'
--               (alleen de positie bijwerken)
--   p_fact      { kind, value } of NULL: doorschrijven naar familie_person_facts
--   p_required  verplichte veld-ids (uit de config). Was het formulier al
--               verstuurd en mist er nu iets, dan is het niet meer verstuurd.
-- Geeft het VORIGE antwoord terug, zodat de server een vervangen bestand kan
-- opruimen.
CREATE OR REPLACE FUNCTION builder_intake_save(
  p_token text, p_form_id text, p_field_id text, p_mode text,
  p_answer jsonb, p_position integer, p_fact jsonb, p_required jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  p       familie_people;
  g       familie_games;
  v_prev  jsonb;
  v_miss  int;
BEGIN
  p := builder__intake_person(p_token);
  IF p.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  -- Gedeelde lock: familie_start_game (FOR UPDATE) wacht op ons en andersom.
  SELECT * INTO g FROM familie_games WHERE id = p.game_id FOR SHARE;
  IF g.status <> 'lobby' THEN RETURN jsonb_build_object('ok', false, 'reason', 'forms_closed'); END IF;

  IF p_form_id !~ '^[a-z0-9-]{1,40}$' OR p_field_id !~ '^[a-z][a-z_]{1,40}$'
     OR p_mode NOT IN ('set', 'clear', 'keep')
     OR (p_mode = 'set' AND (p_answer IS NULL OR pg_column_size(p_answer) > 16384))
     OR p_position IS NULL OR p_position NOT BETWEEN 0 AND 200
     OR jsonb_typeof(COALESCE(p_required, '[]'::jsonb)) <> 'array'
     OR (p_fact IS NOT NULL AND (
           COALESCE(p_fact->>'kind', '') NOT IN ('photo', 'quote')
        OR length(COALESCE(p_fact->>'value', '')) NOT BETWEEN 1 AND 4000
        OR (p_fact->>'kind' = 'photo' AND p_fact->>'value' !~ '^store:[0-9a-f]{32}\.jpg$'))) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;

  SELECT answer INTO v_prev FROM builder_intake_answers
   WHERE form_id = p_form_id AND person_id = p.id AND field_id = p_field_id;

  IF p_mode = 'set' THEN
    INSERT INTO builder_intake_answers (form_id, person_id, field_id, answer)
      VALUES (p_form_id, p.id, p_field_id, p_answer)
      ON CONFLICT (form_id, person_id, field_id)
      DO UPDATE SET answer = EXCLUDED.answer, updated_at = now();
  ELSIF p_mode = 'clear' THEN
    DELETE FROM builder_intake_answers
     WHERE form_id = p_form_id AND person_id = p.id AND field_id = p_field_id;
  END IF;

  -- Doorschrijven naar de challenges.
  IF p_mode = 'set' AND p_fact IS NOT NULL THEN
    INSERT INTO familie_person_facts (person_id, kind, value, is_placeholder, field)
      VALUES (p.id, p_fact->>'kind', p_fact->>'value', false, p_field_id)
      ON CONFLICT (person_id, field) WHERE field IS NOT NULL
      DO UPDATE SET kind = EXCLUDED.kind, value = EXCLUDED.value, created_at = now();
  ELSIF p_mode = 'clear' THEN
    DELETE FROM familie_person_facts WHERE person_id = p.id AND field = p_field_id;
  END IF;

  INSERT INTO builder_intake_status (form_id, person_id, position)
    VALUES (p_form_id, p.id, p_position)
    ON CONFLICT (form_id, person_id)
    DO UPDATE SET position = EXCLUDED.position, updated_at = now();

  -- Verstuurd, maar nu een verplicht antwoord weggehaald: niet meer verstuurd.
  SELECT count(*) INTO v_miss
    FROM jsonb_array_elements_text(COALESCE(p_required, '[]'::jsonb)) AS r(field)
   WHERE NOT EXISTS (SELECT 1 FROM builder_intake_answers a
                      WHERE a.form_id = p_form_id AND a.person_id = p.id AND a.field_id = r.field);
  IF v_miss > 0 THEN
    UPDATE builder_intake_status SET submitted_at = NULL
     WHERE form_id = p_form_id AND person_id = p.id AND submitted_at IS NOT NULL;
    UPDATE familie_invites SET ingevuld_op = NULL WHERE person_id = p.id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'previous', v_prev);
END $$;

-- Versturen: alleen als alle verplichte vragen een antwoord hebben. Zet ook
-- familie_invites.ingevuld_op, zodat het spelleider-overzicht uit 0085 klopt.
CREATE OR REPLACE FUNCTION builder_intake_submit(p_token text, p_form_id text, p_required jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  p      familie_people;
  g      familie_games;
  v_miss jsonb;
BEGIN
  p := builder__intake_person(p_token);
  IF p.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  SELECT * INTO g FROM familie_games WHERE id = p.game_id FOR SHARE;
  IF g.status <> 'lobby' THEN RETURN jsonb_build_object('ok', false, 'reason', 'forms_closed'); END IF;
  IF jsonb_typeof(COALESCE(p_required, '[]'::jsonb)) <> 'array' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;

  SELECT COALESCE(jsonb_agg(r.field), '[]'::jsonb) INTO v_miss
    FROM jsonb_array_elements_text(COALESCE(p_required, '[]'::jsonb)) AS r(field)
   WHERE NOT EXISTS (SELECT 1 FROM builder_intake_answers a
                      WHERE a.form_id = p_form_id AND a.person_id = p.id AND a.field_id = r.field);
  IF jsonb_array_length(v_miss) > 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'missing', 'missing', v_miss);
  END IF;

  INSERT INTO builder_intake_status (form_id, person_id, submitted_at)
    VALUES (p_form_id, p.id, now())
    ON CONFLICT (form_id, person_id)
    DO UPDATE SET submitted_at = now(), updated_at = now();
  UPDATE familie_invites SET ingevuld_op = now() WHERE person_id = p.id;

  RETURN jsonb_build_object('ok', true);
END $$;

-- Spelleider: per persoon naam, team, link, hoeveel beantwoord, verstuurd.
-- NOOIT een antwoord.
CREATE OR REPLACE FUNCTION builder_intake_progress(p_game_id uuid, p_form_id text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'name',      p.name,
           'team_slug', t.slug,
           'token',     i.token,
           'answered',  (SELECT count(*) FROM builder_intake_answers a
                          WHERE a.form_id = p_form_id AND a.person_id = p.id),
           'submitted', s.submitted_at IS NOT NULL
         ) ORDER BY p.sort_order, p.name), '[]'::jsonb)
  FROM familie_people p
  LEFT JOIN familie_teams   t ON t.id = p.team_id
  LEFT JOIN familie_invites i ON i.person_id = p.id
  LEFT JOIN builder_intake_status s ON s.form_id = p_form_id AND s.person_id = p.id
  WHERE p.game_id = p_game_id;
$$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Functierechten
-- ═════════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'builder__intake_person(text)',
    'builder_intake_open(text, text)',
    'builder_intake_save(text, text, text, text, jsonb, integer, jsonb, jsonb)',
    'builder_intake_submit(text, text, jsonb)',
    'builder_intake_progress(uuid, text)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;
