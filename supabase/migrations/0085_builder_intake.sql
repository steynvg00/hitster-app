-- 0085_builder_intake.sql
--
-- Game builder · het intakeformulier. Eén antwoord per uitgenodigde vriend
-- per veld, autosave per vraag, hervatten, versturen. Toegang via de
-- uitnodigingslink (builder_invites.token uit 0083_builder_kern.sql). Raakt
-- geen M!XTER-tabel.
--
-- ── Wat hier staat ───────────────────────────────────────────────────────────
--   builder_intake_answers   (form, uitnodiging, veld) → antwoord (jsonb)
--   builder_intake_status    (form, uitnodiging) → waar was hij, verstuurd wanneer
--   bucket builder-fotos     PRIVÉ, foto's en tekeningen (JPEG, zonder metadata)
--   bucket builder-media     PRIVÉ, spraakopnames
--
-- ── Niemand ziet de antwoorden vooraf ────────────────────────────────────────
--   * beide tabellen: RLS aan, GEEN policy, rechten ingetrokken voor anon en
--     authenticated. Alleen service_role (de server) via de functies hieronder;
--   * builder_intake_open / _save / _submit vinden de uitnodiging bij het token
--     en raken UITSLUITEND diens antwoorden;
--   * builder_intake_progress (host) geeft per vriend alleen hoeveel vragen er
--     beantwoord zijn en of hij verstuurd is. Nooit een antwoord.
--
-- ── Sluiten ──────────────────────────────────────────────────────────────────
-- Opslaan kan zolang het spel klaar of open staat (gedeelde lock op de
-- spelrij). Zodra het spel begint, is het formulier dicht. Een eigen
-- lock-tijd per formulier controleert de server.
--
-- Herhaalbaar. Handmatig draaien in de Supabase SQL Editor, NA 0083 en 0084.

CREATE TABLE IF NOT EXISTS builder_intake_answers (
  form_id    text NOT NULL CHECK (form_id ~ '^[a-z0-9-]{1,40}$'),
  invite_id  uuid NOT NULL REFERENCES builder_invites(id) ON DELETE CASCADE,
  field_id   text NOT NULL CHECK (field_id ~ '^[a-z][a-z_]{1,40}$'),
  answer     jsonb NOT NULL CHECK (pg_column_size(answer) <= 16384),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (form_id, invite_id, field_id)
);

CREATE TABLE IF NOT EXISTS builder_intake_status (
  form_id      text NOT NULL CHECK (form_id ~ '^[a-z0-9-]{1,40}$'),
  invite_id    uuid NOT NULL REFERENCES builder_invites(id) ON DELETE CASCADE,
  position     integer NOT NULL DEFAULT 0 CHECK (position BETWEEN 0 AND 200),
  submitted_at timestamptz,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (form_id, invite_id)
);

ALTER TABLE builder_intake_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE builder_intake_status  ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON builder_intake_answers, builder_intake_status FROM anon, authenticated;

-- Privé-buckets: geen policy, alleen de server.
DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    EXECUTE $q$
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES ('builder-fotos', 'builder-fotos', false, 3145728, ARRAY['image/jpeg'])
      ON CONFLICT (id) DO UPDATE
        SET public = false, file_size_limit = 3145728, allowed_mime_types = ARRAY['image/jpeg']
    $q$;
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

-- Uitnodiging bij een token, of niets.
CREATE OR REPLACE FUNCTION builder__intake_invite(p_token text)
RETURNS builder_invites LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT i.* FROM builder_invites i WHERE p_token ~ '^[0-9a-f]{64}$' AND i.token = p_token;
$$;

-- Openen: wie ben ik, staat het nog open, MIJN antwoorden, waar was ik, en de
-- namen van de uitgenodigden (voor "kies een persoon" en "voorspelling").
CREATE OR REPLACE FUNCTION builder_intake_open(p_token text, p_form_id text)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = public, pg_temp AS $$
DECLARE
  i builder_invites;
  g builder_games;
  s builder_intake_status;
BEGIN
  i := builder__intake_invite(p_token);
  IF i.id IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO g FROM builder_games WHERE id = i.game_id;
  SELECT * INTO s FROM builder_intake_status WHERE form_id = p_form_id AND invite_id = i.id;
  RETURN jsonb_build_object(
    'person_id', i.id,
    'name',      (SELECT name FROM builder_friends WHERE id = i.friend_id),
    'game_name', g.name,
    'open',      g.phase IN ('klaar', 'open'),
    'position',  COALESCE(s.position, 0),
    'submitted_at', s.submitted_at,
    'answers',   COALESCE((SELECT jsonb_object_agg(a.field_id, a.answer)
                             FROM builder_intake_answers a
                            WHERE a.form_id = p_form_id AND a.invite_id = i.id), '{}'::jsonb),
    'people',    COALESCE((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'name', f.name)
                                            ORDER BY f.name)
                             FROM builder_invites x JOIN builder_friends f ON f.id = x.friend_id
                            WHERE x.game_id = i.game_id AND x.status <> 'komt_niet'), '[]'::jsonb)
  );
END $$;

-- Eén antwoord opslaan (autosave bij Volgende).
--   p_mode      'set' (p_answer bewaren) | 'clear' (overgeslagen) | 'keep'
--               (alleen de positie bijwerken)
--   p_required  verplichte veld-ids (uit de config). Was het formulier al
--               verstuurd en mist er nu iets, dan is het niet meer verstuurd.
-- Geeft het VORIGE antwoord terug, zodat de server een vervangen bestand kan
-- opruimen.
CREATE OR REPLACE FUNCTION builder_intake_save(
  p_token text, p_form_id text, p_field_id text, p_mode text,
  p_answer jsonb, p_position integer, p_required jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  i       builder_invites;
  g       builder_games;
  v_prev  jsonb;
  v_miss  int;
BEGIN
  i := builder__intake_invite(p_token);
  IF i.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  -- Gedeelde lock: een fasewissel (FOR UPDATE) wacht op ons en andersom.
  SELECT * INTO g FROM builder_games WHERE id = i.game_id FOR SHARE;
  IF g.phase NOT IN ('klaar', 'open') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'forms_closed');
  END IF;

  IF p_form_id !~ '^[a-z0-9-]{1,40}$' OR p_field_id !~ '^[a-z][a-z_]{1,40}$'
     OR p_mode NOT IN ('set', 'clear', 'keep')
     OR (p_mode = 'set' AND (p_answer IS NULL OR pg_column_size(p_answer) > 16384))
     OR p_position IS NULL OR p_position NOT BETWEEN 0 AND 200
     OR jsonb_typeof(COALESCE(p_required, '[]'::jsonb)) <> 'array' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;

  SELECT answer INTO v_prev FROM builder_intake_answers
   WHERE form_id = p_form_id AND invite_id = i.id AND field_id = p_field_id;

  IF p_mode = 'set' THEN
    INSERT INTO builder_intake_answers (form_id, invite_id, field_id, answer)
      VALUES (p_form_id, i.id, p_field_id, p_answer)
      ON CONFLICT (form_id, invite_id, field_id)
      DO UPDATE SET answer = EXCLUDED.answer, updated_at = now();
  ELSIF p_mode = 'clear' THEN
    DELETE FROM builder_intake_answers
     WHERE form_id = p_form_id AND invite_id = i.id AND field_id = p_field_id;
  END IF;

  INSERT INTO builder_intake_status (form_id, invite_id, position)
    VALUES (p_form_id, i.id, p_position)
    ON CONFLICT (form_id, invite_id)
    DO UPDATE SET position = EXCLUDED.position, updated_at = now();

  -- Verstuurd, maar nu een verplicht antwoord weggehaald: niet meer verstuurd.
  SELECT count(*) INTO v_miss
    FROM jsonb_array_elements_text(COALESCE(p_required, '[]'::jsonb)) AS r(field)
   WHERE NOT EXISTS (SELECT 1 FROM builder_intake_answers a
                      WHERE a.form_id = p_form_id AND a.invite_id = i.id AND a.field_id = r.field);
  IF v_miss > 0 THEN
    UPDATE builder_intake_status SET submitted_at = NULL
     WHERE form_id = p_form_id AND invite_id = i.id AND submitted_at IS NOT NULL;
  END IF;

  RETURN jsonb_build_object('ok', true, 'previous', v_prev);
END $$;

-- Versturen: alleen als alle verplichte vragen een antwoord hebben.
CREATE OR REPLACE FUNCTION builder_intake_submit(p_token text, p_form_id text, p_required jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  i      builder_invites;
  g      builder_games;
  v_miss jsonb;
BEGIN
  i := builder__intake_invite(p_token);
  IF i.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  SELECT * INTO g FROM builder_games WHERE id = i.game_id FOR SHARE;
  IF g.phase NOT IN ('klaar', 'open') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'forms_closed');
  END IF;
  IF jsonb_typeof(COALESCE(p_required, '[]'::jsonb)) <> 'array' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;

  SELECT COALESCE(jsonb_agg(r.field), '[]'::jsonb) INTO v_miss
    FROM jsonb_array_elements_text(COALESCE(p_required, '[]'::jsonb)) AS r(field)
   WHERE NOT EXISTS (SELECT 1 FROM builder_intake_answers a
                      WHERE a.form_id = p_form_id AND a.invite_id = i.id AND a.field_id = r.field);
  IF jsonb_array_length(v_miss) > 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'missing', 'missing', v_miss);
  END IF;

  INSERT INTO builder_intake_status (form_id, invite_id, submitted_at)
    VALUES (p_form_id, i.id, now())
    ON CONFLICT (form_id, invite_id)
    DO UPDATE SET submitted_at = now(), updated_at = now();
  RETURN jsonb_build_object('ok', true);
END $$;

-- Host: per uitgenodigde vriend naam, team, link, hoeveel beantwoord,
-- verstuurd. NOOIT een antwoord.
CREATE OR REPLACE FUNCTION builder_intake_progress(p_game_id uuid, p_form_id text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'name',      f.name,
           'team_slug', t.slug,
           'token',     i.token,
           'answered',  (SELECT count(*) FROM builder_intake_answers a
                          WHERE a.form_id = p_form_id AND a.invite_id = i.id),
           'submitted', s.submitted_at IS NOT NULL
         ) ORDER BY f.name), '[]'::jsonb)
  FROM builder_invites i
  JOIN builder_friends f ON f.id = i.friend_id
  LEFT JOIN builder_players p ON p.game_id = i.game_id AND p.friend_id = i.friend_id
  LEFT JOIN builder_teams   t ON t.id = p.team_id
  LEFT JOIN builder_intake_status s ON s.form_id = p_form_id AND s.invite_id = i.id
  WHERE i.game_id = p_game_id;
$$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Functierechten
-- ═════════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'builder__intake_invite(text)',
    'builder_intake_open(text, text)',
    'builder_intake_save(text, text, text, text, jsonb, integer, jsonb)',
    'builder_intake_submit(text, text, jsonb)',
    'builder_intake_progress(uuid, text)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;
