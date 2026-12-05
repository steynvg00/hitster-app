-- 0085_familie_formulier.sql
--
-- Familie-editie · het invulformulier. Bouwt voort op 0083 en 0084 en raakt
-- geen M!XUP-tabel.
--
-- ── Wat hier staat ───────────────────────────────────────────────────────────
--   familie_invites        één geheime link per persoon (token) en wanneer
--                          het formulier compleet is ingevuld (ingevuld_op)
--   familie_person_facts   + kolom `field`: welk formulierveld dit antwoord
--                          is. Formulierantwoorden zijn gewone feiten
--                          (is_placeholder = false); de challenge-engine
--                          gebruikt ze, en valt per persoon en soort terug op
--                          de PLACEHOLDER-feiten zolang er niets is ingevuld
--                          (src/lib/familie/challenges/subjects.ts).
--   storage-bucket         familie-fotos, PRIVÉ. Geen enkele policy: alleen
--                          service_role (de server) leest en schrijft.
--
-- ── Niemand ziet de antwoorden vooraf ────────────────────────────────────────
--   * familie_invites: RLS aan, GEEN policy, tabelrechten ingetrokken voor
--     anon en authenticated. Het token is de enige sleutel tot een formulier;
--     een server-route controleert het (src/lib/server/familie/forms.ts);
--   * familie_invite_open / familie_invite_save geven en raken UITSLUITEND
--     de antwoorden van de persoon bij dat token;
--   * familie_form_overview (spelleider) geeft per persoon alleen naam, team,
--     token en ingevuld ja/nee. Nooit een antwoord, ook niet van Steyn;
--   * foto's staan onder een willekeurige naam (32 hex + .jpg) en worden
--     alleen getoond via een kortlevende, door de server ondertekende URL
--     (/familie/foto/…). Uit de naam of de URL valt niet af te leiden wie
--     erop staat.
--
-- ── Sluiten ──────────────────────────────────────────────────────────────────
-- Het formulier is open zolang het spel in de lobby staat. "Formulieren
-- sluiten" op de spelleider-pagina = het spel starten (familie_start_game):
-- daarna weigert familie_invite_save met reason 'forms_closed'. De opslag
-- neemt een gedeelde lock op de spelrij, de start een exclusieve, dus een
-- opslag kan niet tussen de controle en de start door glippen.
--
-- Herhaalbaar. Handmatig draaien in de Supabase SQL Editor, NA 0083 en 0084.

-- ═════════════════════════════════════════════════════════════════════════════
-- Formulierantwoorden als feiten
-- ═════════════════════════════════════════════════════════════════════════════

ALTER TABLE familie_person_facts ADD COLUMN IF NOT EXISTS field text;

DO $$ BEGIN
  ALTER TABLE familie_person_facts ADD CONSTRAINT familie_person_facts_field_ck
    CHECK (field IS NULL OR field ~ '^[a-z][a-z_]{1,40}$');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- Een geüploade foto is altijd een verwijzing naar de privé-bucket onder een
-- willekeurige naam; nooit een URL, nooit een naam van een persoon.
DO $$ BEGIN
  ALTER TABLE familie_person_facts ADD CONSTRAINT familie_person_facts_form_photo_ck
    CHECK (field IS NULL OR kind <> 'photo' OR value ~ '^store:[0-9a-f]{32}\.jpg$');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- Eén antwoord per persoon per formulierveld.
CREATE UNIQUE INDEX IF NOT EXISTS familie_person_facts_field_key
  ON familie_person_facts (person_id, field) WHERE field IS NOT NULL;

-- ═════════════════════════════════════════════════════════════════════════════
-- Uitnodigingen
-- ═════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS familie_invites (
  person_id   uuid PRIMARY KEY REFERENCES familie_people(id) ON DELETE CASCADE,
  -- 64 hex: twee keer de toevalsbits van gen_random_uuid() (2 × 122 bits).
  token       text NOT NULL UNIQUE CHECK (token ~ '^[0-9a-f]{64}$'),
  -- Gezet zodra alle verplichte velden een antwoord hebben; NULL = nog niet.
  ingevuld_op timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE familie_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON familie_invites FROM anon, authenticated;

CREATE OR REPLACE FUNCTION familie__new_token() RETURNS text
LANGUAGE sql VOLATILE SET search_path = public, pg_temp AS $$
  SELECT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
$$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Privé-bucket voor de foto's
-- ═════════════════════════════════════════════════════════════════════════════
-- public = false en GEEN policy op storage.objects voor deze bucket: anon en
-- authenticated kunnen niets lezen, schrijven of opsommen. Alleen de server
-- (service role) komt erbij. Alleen JPEG (de server hercodeert elke upload),
-- hooguit 5 MB.
DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    EXECUTE $q$
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES ('familie-fotos', 'familie-fotos', false, 5242880, ARRAY['image/jpeg'])
      ON CONFLICT (id) DO UPDATE
        SET public = false, file_size_limit = 5242880, allowed_mime_types = ARRAY['image/jpeg']
    $q$;
  END IF;
END $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Familie inladen: nu met een link per persoon
-- ═════════════════════════════════════════════════════════════════════════════
-- Gelijk aan 0084, plus:
--   * weigert ook zodra iemand iets heeft ingevuld (people_locked): opnieuw
--     inladen zou die antwoorden weggooien;
--   * maakt per persoon een uitnodiging. Wie er al was (zelfde naam) houdt
--     zijn token, zodat verstuurde links blijven werken.

CREATE OR REPLACE FUNCTION familie_set_people(p_game_id uuid, p_people jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  g        familie_games;
  x        jsonb;
  f        jsonb;
  v_team   uuid;
  v_person uuid;
  v_tokens jsonb;
  v_i      int := 0;
BEGIN
  SELECT * INTO g FROM familie_games WHERE id = p_game_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  IF jsonb_typeof(p_people) IS DISTINCT FROM 'array' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;
  IF EXISTS (SELECT 1 FROM familie_challenge_runs WHERE game_id = p_game_id)
     OR EXISTS (SELECT 1 FROM familie_person_facts f JOIN familie_people p ON p.id = f.person_id
                 WHERE p.game_id = p_game_id AND f.field IS NOT NULL) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'people_locked');
  END IF;

  SELECT COALESCE(jsonb_object_agg(p.name, i.token), '{}'::jsonb) INTO v_tokens
    FROM familie_invites i JOIN familie_people p ON p.id = i.person_id
   WHERE p.game_id = p_game_id;

  DELETE FROM familie_people WHERE game_id = p_game_id;

  FOR x IN SELECT * FROM jsonb_array_elements(p_people) LOOP
    v_team := NULL;
    IF x->>'team_slug' IS NOT NULL THEN
      SELECT id INTO v_team FROM familie_teams WHERE game_id = p_game_id AND slug = x->>'team_slug';
      IF v_team IS NULL THEN
        RAISE EXCEPTION 'familie_set_people: onbekend team %', x->>'team_slug';
      END IF;
    END IF;
    INSERT INTO familie_people (game_id, name, team_id, sort_order)
      VALUES (p_game_id, trim(x->>'name'), v_team, v_i)
      RETURNING id INTO v_person;
    INSERT INTO familie_invites (person_id, token)
      VALUES (v_person, COALESCE(v_tokens->>trim(x->>'name'), familie__new_token()));
    v_i := v_i + 1;
    FOR f IN SELECT * FROM jsonb_array_elements(COALESCE(x->'facts', '[]'::jsonb)) LOOP
      INSERT INTO familie_person_facts (person_id, kind, value, is_placeholder)
        VALUES (v_person, f->>'kind', f->>'value', COALESCE((f->>'is_placeholder')::boolean, false));
    END LOOP;
  END LOOP;

  INSERT INTO familie_log (game_id, turn_number, type, payload)
    VALUES (p_game_id, g.turn_number, 'people_set', jsonb_build_object('count', v_i));

  RETURN jsonb_build_object('ok', true, 'count', v_i);
END $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Challenge-context: ook of een feit PLACEHOLDER is
-- ═════════════════════════════════════════════════════════════════════════════
-- Gelijk aan 0084, met is_placeholder per feit. De keuze "ingevuld gaat voor
-- placeholder" maakt de server (effectiveFacts in subjects.ts).

CREATE OR REPLACE FUNCTION familie_challenge_context(p_game_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object(
    'teams', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'slug', t.slug) ORDER BY t.slug)
                         FROM familie_teams t WHERE t.game_id = p_game_id), '[]'::jsonb),
    'people', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'team_id', p.team_id)
                                         ORDER BY p.sort_order, p.name)
                          FROM familie_people p WHERE p.game_id = p_game_id), '[]'::jsonb),
    'facts', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', f.id, 'person_id', f.person_id,
                                                           'kind', f.kind, 'value', f.value,
                                                           'is_placeholder', f.is_placeholder)
                                        ORDER BY f.created_at, f.id)
                         FROM familie_person_facts f JOIN familie_people p ON p.id = f.person_id
                        WHERE p.game_id = p_game_id), '[]'::jsonb),
    'runs', COALESCE((SELECT jsonb_agg(jsonb_build_object('team_id', r.team_id, 'kind', r.kind,
                                                          'turn_number', r.turn_number, 'items', r.items)
                                       ORDER BY r.turn_number)
                        FROM familie_challenge_runs r WHERE r.game_id = p_game_id), '[]'::jsonb)
  );
$$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Het formulier (alleen service_role; de server controleert het token)
-- ═════════════════════════════════════════════════════════════════════════════

-- Openen: wie ben ik, staat het formulier nog open, en MIJN antwoorden.
-- Onbekend token: NULL.
CREATE OR REPLACE FUNCTION familie_invite_open(p_token text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object(
    'name',        p.name,
    'game_name',   g.name,
    'open',        g.status = 'lobby',
    'ingevuld_op', i.ingevuld_op,
    'answers',     COALESCE((SELECT jsonb_object_agg(f.field, f.value)
                               FROM familie_person_facts f
                              WHERE f.person_id = p.id AND f.field IS NOT NULL), '{}'::jsonb)
  )
  FROM familie_invites i
  JOIN familie_people p ON p.id = i.person_id
  JOIN familie_games  g ON g.id = p.game_id
  WHERE p_token ~ '^[0-9a-f]{64}$' AND i.token = p_token;
$$;

-- Opslaan. p_answers: [{ "field", "kind": "photo"|"quote", "value" }].
-- p_required: de verplichte velden (uit het register in TypeScript), als
-- jsonb-lijst van veldnamen.
-- Geeft terug welke foto's zijn vervangen (replaced: { field: oude waarde }),
-- zodat de server die uit de bucket kan halen.
CREATE OR REPLACE FUNCTION familie_invite_save(p_token text, p_answers jsonb, p_required jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  inv       familie_invites;
  p         familie_people;
  g         familie_games;
  x         jsonb;
  v_prev    text;
  v_old     jsonb := '{}'::jsonb;
  v_missing int;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{64}$' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;
  SELECT * INTO inv FROM familie_invites WHERE token = p_token;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  SELECT * INTO p FROM familie_people WHERE id = inv.person_id;
  -- Gedeelde lock: familie_start_game (FOR UPDATE) wacht op ons en andersom.
  SELECT * INTO g FROM familie_games WHERE id = p.game_id FOR SHARE;
  IF g.status <> 'lobby' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'forms_closed');
  END IF;

  -- Eerst alles controleren, dan pas schrijven: niets half opslaan.
  IF jsonb_typeof(p_answers) IS DISTINCT FROM 'array'
     OR jsonb_typeof(p_required) IS DISTINCT FROM 'array' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;
  FOR x IN SELECT * FROM jsonb_array_elements(p_answers) LOOP
    IF jsonb_typeof(x) IS DISTINCT FROM 'object'
       OR COALESCE(x->>'field', '') !~ '^[a-z][a-z_]{1,40}$'
       OR COALESCE(x->>'kind', '') NOT IN ('photo', 'quote')
       OR length(COALESCE(x->>'value', '')) NOT BETWEEN 1 AND 4000
       OR (x->>'kind' = 'photo' AND x->>'value' !~ '^store:[0-9a-f]{32}\.jpg$') THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
    END IF;
  END LOOP;

  FOR x IN SELECT * FROM jsonb_array_elements(p_answers) LOOP
    SELECT value INTO v_prev FROM familie_person_facts
     WHERE person_id = p.id AND field = x->>'field';
    IF v_prev IS NOT NULL AND v_prev <> x->>'value' THEN
      v_old := v_old || jsonb_build_object(x->>'field', v_prev);
    END IF;
    INSERT INTO familie_person_facts (person_id, kind, value, is_placeholder, field)
      VALUES (p.id, x->>'kind', x->>'value', false, x->>'field')
      ON CONFLICT (person_id, field) WHERE field IS NOT NULL
      DO UPDATE SET kind = EXCLUDED.kind, value = EXCLUDED.value, created_at = now();
  END LOOP;

  SELECT count(*) INTO v_missing
    FROM jsonb_array_elements_text(p_required) AS r(field)
   WHERE NOT EXISTS (SELECT 1 FROM familie_person_facts f
                      WHERE f.person_id = p.id AND f.field = r.field);
  UPDATE familie_invites
     SET ingevuld_op = CASE WHEN v_missing = 0 THEN now() END
   WHERE person_id = p.id;

  RETURN jsonb_build_object('ok', true, 'complete', v_missing = 0, 'replaced', v_old);
END $$;

-- Spelleider: per persoon naam, team, link-token en ingevuld ja/nee.
-- NOOIT een antwoord (ook niet van de spelleider zelf).
CREATE OR REPLACE FUNCTION familie_form_overview(p_game_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'name',      p.name,
           'team_slug', t.slug,
           'token',     i.token,
           'ingevuld',  i.ingevuld_op IS NOT NULL
         ) ORDER BY p.sort_order, p.name), '[]'::jsonb)
  FROM familie_people p
  LEFT JOIN familie_teams   t ON t.id = p.team_id
  LEFT JOIN familie_invites i ON i.person_id = p.id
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
    'familie__new_token()',
    'familie_set_people(uuid, jsonb)',
    'familie_challenge_context(uuid)',
    'familie_invite_open(text)',
    'familie_invite_save(text, jsonb, jsonb)',
    'familie_form_overview(uuid)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;
