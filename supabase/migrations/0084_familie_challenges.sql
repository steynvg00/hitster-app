-- 0084_familie_challenges.sql
--
-- Familie-editie · challenge-engine v1 ("Wie is dit?" en "Wie zei dit?").
-- Bouwt voort op 0083 en raakt geen M!XUP-tabel.
--
-- ── Wat hier staat ───────────────────────────────────────────────────────────
--   familie_people          de familieleden per spel; team_id NULL = los
--                           (Steyn: telt mee als lid van de kleinste teams,
--                           zie src/lib/familie/challenges/subjects.ts)
--   familie_person_facts    per persoon foto's en uitspraken (kind photo|quote)
--   familie_challenge_runs  één challenge per beurt: wat er gevraagd werd,
--                           de antwoorden van het team en de uitkomst
--
-- ── De antwoorden blijven op de server ───────────────────────────────────────
-- items in familie_challenge_runs bevat per vraag { display, key }. `key` is
-- de antwoordsleutel (wie het is). Daarom, net als in 0083:
--   * alle drie de tabellen: RLS aan, GEEN policy, tabelrechten ingetrokken
--     voor anon en authenticated;
--   * de TV leest een lopende challenge uitsluitend via familie_tv_challenge():
--     SECURITY DEFINER met een vaste, met de hand gekozen veldenlijst. Van elk
--     item gaan alleen display.kind en display.value mee; key nooit;
--   * de console krijgt van de server (TypeScript) alleen het publieke deel;
--   * het JUISTE antwoord per item ("Dit was …") staat pas in result.reveal
--     als de run is afgerond. result is NULL zolang de run loopt (CHECK
--     hieronder), dus console en TV kunnen het tijdens het spelen niet zien.
-- Beoordelen gebeurt in TypeScript op de server (judge()); de database bewaakt
-- volgorde, tijd en geld.
--
-- ── Volgorde, tijd, geld ─────────────────────────────────────────────────────
--   * starten = bijverdienen: zelfde poort als familie_earn (team aan de beurt,
--     verwachte turn_number, geclaimd, nog niet bijverdiend) en zet
--     turn_earned. UNIQUE (game_id, turn_number): één challenge per beurt;
--   * afronden onder rij-lock op spel én run. Een tweede afronding (dubbel
--     versturen, versturen tegelijk met de deadline) verandert niets en geeft
--     de bestaande uitkomst terug (already = true);
--   * 'submit' (het team verstuurt) mag tot deadline + marge; 'deadline'
--     (de server rondt af met het laatst opgeslagen concept) pas daarna. Zo
--     kan een run nooit op beide manieren worden afgerond;
--   * zolang er een challenge loopt kan de beurt niet worden afgerond
--     (familie_end_turn opnieuw gedefinieerd, reden 'challenge_running').
--
-- Herhaalbaar. Handmatig draaien in de Supabase SQL Editor, NA 0083.

-- ═════════════════════════════════════════════════════════════════════════════
-- Tabellen
-- ═════════════════════════════════════════════════════════════════════════════

-- Nodig voor de samengestelde verwijzing hieronder (team uit hetzelfde spel).
DO $$ BEGIN
  ALTER TABLE familie_teams ADD CONSTRAINT familie_teams_id_game_key UNIQUE (id, game_id);
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;

CREATE TABLE IF NOT EXISTS familie_people (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id    uuid NOT NULL REFERENCES familie_games(id) ON DELETE CASCADE,
  name       text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 40),
  team_id    uuid, -- NULL = los (telt mee bij de kleinste teams)
  sort_order int  NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT familie_people_game_name_key UNIQUE (game_id, name),
  CONSTRAINT familie_people_team_fk FOREIGN KEY (team_id, game_id)
    REFERENCES familie_teams (id, game_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS familie_people_game_idx ON familie_people (game_id);

CREATE TABLE IF NOT EXISTS familie_person_facts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id      uuid NOT NULL REFERENCES familie_people(id) ON DELETE CASCADE,
  kind           text NOT NULL CHECK (kind IN ('photo', 'quote')),
  -- photo: een URL die NIETS over de persoon zegt (geen naam in het pad);
  -- quote: de zin zelf.
  value          text NOT NULL CHECK (length(value) BETWEEN 1 AND 4000),
  is_placeholder boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS familie_person_facts_person_idx ON familie_person_facts (person_id);

CREATE TABLE IF NOT EXISTS familie_challenge_runs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id         uuid NOT NULL REFERENCES familie_games(id) ON DELETE CASCADE,
  team_id         uuid NOT NULL REFERENCES familie_teams(id) ON DELETE CASCADE,
  turn_number     int  NOT NULL CHECK (turn_number >= 1),
  kind            text NOT NULL CHECK (kind ~ '^[a-z][a-z-]{1,40}$'),
  state           text NOT NULL DEFAULT 'running' CHECK (state IN ('running', 'judged')),
  started_at      timestamptz NOT NULL DEFAULT now(),
  deadline_at     timestamptz NOT NULL,
  -- [{ "display": { "kind": "photo"|"quote", "value": "…" }, "key": {…} }]
  -- key = antwoordsleutel. NOOIT publiek.
  items           jsonb NOT NULL CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) > 0),
  -- Antwoorden van het team, één per item (person-id of null). Tijdens het
  -- spelen het opgeslagen concept, na afloop de beoordeelde antwoorden.
  answers         jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(answers) = 'array'),
  -- { correct, total, per_item: [bool], reveal: [text] } — uit judge() op de
  -- server. reveal = het juiste antwoord per item; pas na afronden gevuld.
  result          jsonb,
  coins           int CHECK (coins >= 0),
  judged_via      text CHECK (judged_via IN ('submit', 'deadline')),
  judged_at       timestamptz,
  -- Het team heeft het resultaatscherm weggetikt.
  acknowledged_at timestamptz,
  CONSTRAINT familie_challenge_runs_turn_key UNIQUE (game_id, turn_number),
  CONSTRAINT familie_challenge_runs_judged_ck CHECK (
    (state = 'running' AND result IS NULL AND coins IS NULL AND judged_at IS NULL)
    OR (state = 'judged' AND result IS NOT NULL AND coins IS NOT NULL AND judged_at IS NOT NULL)
  )
);

-- ═════════════════════════════════════════════════════════════════════════════
-- RLS en rechten: niemand behalve service_role
-- ═════════════════════════════════════════════════════════════════════════════

ALTER TABLE familie_people         ENABLE ROW LEVEL SECURITY;
ALTER TABLE familie_person_facts   ENABLE ROW LEVEL SECURITY;
ALTER TABLE familie_challenge_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON familie_people, familie_person_facts, familie_challenge_runs FROM anon, authenticated;

-- Een challenge die start, een concept dat wordt opgeslagen of een uitkomst:
-- de TV moet het horen. Zelfde inhoudsloze teller als 0083.
DROP TRIGGER IF EXISTS familie_challenge_runs_signal ON familie_challenge_runs;
CREATE TRIGGER familie_challenge_runs_signal AFTER INSERT OR UPDATE ON familie_challenge_runs
  FOR EACH ROW EXECUTE FUNCTION familie__bump_signal();

-- ═════════════════════════════════════════════════════════════════════════════
-- Familie inladen (nu: de ontwikkel-seed; later het formulier)
-- ═════════════════════════════════════════════════════════════════════════════

-- p_people: [{ "name", "team_slug" (of null), "facts": [{ "kind", "value", "is_placeholder" }] }]
-- Vervangt de hele familie van dit spel. Kan niet meer zodra er een challenge
-- gespeeld is (de runs verwijzen naar deze personen).
CREATE OR REPLACE FUNCTION familie_set_people(p_game_id uuid, p_people jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  g        familie_games;
  x        jsonb;
  f        jsonb;
  v_team   uuid;
  v_person uuid;
  v_i      int := 0;
BEGIN
  SELECT * INTO g FROM familie_games WHERE id = p_game_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  IF jsonb_typeof(p_people) IS DISTINCT FROM 'array' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;
  IF EXISTS (SELECT 1 FROM familie_challenge_runs WHERE game_id = p_game_id) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'people_locked');
  END IF;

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

-- Aantal personen per spel (spelleider-overzicht).
CREATE OR REPLACE FUNCTION familie_people_counts(p_game_ids uuid[])
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT COALESCE(jsonb_object_agg(game_id, n), '{}'::jsonb)
  FROM (SELECT game_id, count(*) AS n FROM familie_people
         WHERE game_id = ANY (p_game_ids) GROUP BY game_id) c;
$$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Lezen (alleen service_role)
-- ═════════════════════════════════════════════════════════════════════════════

-- Alles wat generate() nodig heeft: teams, familie, feiten en eerdere runs
-- (om herhaling te spreiden).
CREATE OR REPLACE FUNCTION familie_challenge_context(p_game_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object(
    'teams', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'slug', t.slug) ORDER BY t.slug)
                         FROM familie_teams t WHERE t.game_id = p_game_id), '[]'::jsonb),
    'people', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'team_id', p.team_id)
                                         ORDER BY p.sort_order, p.name)
                          FROM familie_people p WHERE p.game_id = p_game_id), '[]'::jsonb),
    'facts', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', f.id, 'person_id', f.person_id,
                                                           'kind', f.kind, 'value', f.value)
                                        ORDER BY f.created_at, f.id)
                         FROM familie_person_facts f JOIN familie_people p ON p.id = f.person_id
                        WHERE p.game_id = p_game_id), '[]'::jsonb),
    'runs', COALESCE((SELECT jsonb_agg(jsonb_build_object('team_id', r.team_id, 'kind', r.kind,
                                                          'turn_number', r.turn_number, 'items', r.items)
                                       ORDER BY r.turn_number)
                        FROM familie_challenge_runs r WHERE r.game_id = p_game_id), '[]'::jsonb)
  );
$$;

-- Eén run, plus de klok van de database (de deadline is servertijd).
CREATE OR REPLACE FUNCTION familie_challenge_get(p_game_id uuid, p_run_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object('run', to_jsonb(r), 'server_now', now())
  FROM familie_challenge_runs r WHERE r.id = p_run_id AND r.game_id = p_game_id;
$$;

-- De run van de LOPENDE beurt (of null), plus de databaseklok.
CREATE OR REPLACE FUNCTION familie_challenge_current(p_game_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object('run', to_jsonb(r), 'server_now', now())
  FROM familie_games g
  JOIN familie_challenge_runs r ON r.game_id = g.id AND r.turn_number = g.turn_number
  WHERE g.id = p_game_id;
$$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Starten, concept opslaan, afronden, wegtikken
-- ═════════════════════════════════════════════════════════════════════════════

-- Bijverdienen = een challenge starten. De vragen zijn al door de server
-- gemaakt (generate()); hier: mag het nu, en de deadline op databasetijd.
CREATE OR REPLACE FUNCTION familie_challenge_start(
  p_game_id uuid, p_team_id uuid, p_expected_turn int,
  p_kind text, p_items jsonb, p_seconds int
) RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  g familie_games;
  v_reason text;
  v_run uuid;
  v_n int;
BEGIN
  SELECT * INTO g FROM familie_games WHERE id = p_game_id FOR UPDATE;
  v_reason := familie__turn_guard(g, p_team_id, p_expected_turn);
  IF v_reason IS NULL AND NOT g.turn_claimed THEN v_reason := 'not_claimed'; END IF;
  IF v_reason IS NULL AND g.turn_earned     THEN v_reason := 'already_earned'; END IF;
  IF v_reason IS NULL AND (p_seconds IS NULL OR p_seconds <= 0
                           OR jsonb_typeof(p_items) IS DISTINCT FROM 'array'
                           OR jsonb_array_length(p_items) = 0) THEN
    v_reason := 'bad_input';
  END IF;
  IF v_reason IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', v_reason);
  END IF;

  v_n := jsonb_array_length(p_items);
  INSERT INTO familie_challenge_runs
      (game_id, team_id, turn_number, kind, items, answers, deadline_at)
    VALUES (p_game_id, p_team_id, g.turn_number, p_kind, p_items,
            (SELECT jsonb_agg('null'::jsonb) FROM generate_series(1, v_n)),
            now() + make_interval(secs => p_seconds))
    RETURNING id INTO v_run;
  UPDATE familie_games SET turn_earned = true WHERE id = p_game_id;
  INSERT INTO familie_log (game_id, turn_number, team_id, type, payload)
    VALUES (p_game_id, g.turn_number, p_team_id, 'challenge_started',
            jsonb_build_object('run_id', v_run, 'kind', p_kind, 'items', v_n,
                               'seconds', p_seconds));

  RETURN jsonb_build_object('ok', true, 'run_id', v_run);
END $$;

-- Concept opslaan terwijl het team kiest. Bij afloop rondt de server af met
-- het laatst opgeslagen concept, ook als de iPad zelf niets meer verstuurt.
CREATE OR REPLACE FUNCTION familie_challenge_save_answers(
  p_game_id uuid, p_run_id uuid, p_answers jsonb, p_grace_seconds int
) RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  r familie_challenge_runs;
BEGIN
  SELECT * INTO r FROM familie_challenge_runs
    WHERE id = p_run_id AND game_id = p_game_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  IF r.state <> 'running' THEN RETURN jsonb_build_object('ok', false, 'reason', 'already_judged'); END IF;
  IF now() > r.deadline_at + make_interval(secs => p_grace_seconds) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'expired');
  END IF;
  IF jsonb_typeof(p_answers) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_answers) <> jsonb_array_length(r.items) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;
  -- Alleen schrijven als er iets verandert (scheelt TV-verversingen).
  IF r.answers IS DISTINCT FROM p_answers THEN
    UPDATE familie_challenge_runs SET answers = p_answers WHERE id = p_run_id;
  END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

-- Afronden. Het oordeel (p_result, p_coins) komt van judge() op de server.
--   p_via 'submit'    het team verstuurt: tot deadline + marge
--   p_via 'deadline'  de server rondt af met het concept: pas NA deadline + marge
-- Al afgerond: niets veranderen, de bestaande uitkomst teruggeven.
CREATE OR REPLACE FUNCTION familie_challenge_finish(
  p_game_id uuid, p_run_id uuid, p_answers jsonb, p_result jsonb, p_coins int,
  p_via text, p_grace_seconds int
) RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  g familie_games;
  r familie_challenge_runs;
  v_late boolean;
  v_after int;
BEGIN
  -- Zelfde lockvolgorde als de beurtacties: eerst het spel.
  SELECT * INTO g FROM familie_games WHERE id = p_game_id FOR UPDATE;
  SELECT * INTO r FROM familie_challenge_runs
    WHERE id = p_run_id AND game_id = p_game_id FOR UPDATE;
  IF r.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;

  IF r.state = 'judged' THEN
    RETURN jsonb_build_object('ok', true, 'already', true, 'run', to_jsonb(r));
  END IF;

  v_late := now() > r.deadline_at + make_interval(secs => p_grace_seconds);
  IF p_via = 'submit' AND v_late THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'expired');
  ELSIF p_via = 'deadline' AND NOT v_late THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'too_early');
  ELSIF p_via NOT IN ('submit', 'deadline') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;
  IF p_coins IS NULL OR p_coins < 0 OR p_result IS NULL
     OR jsonb_typeof(p_answers) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_answers) <> jsonb_array_length(r.items)
     OR jsonb_typeof(p_result->'per_item') IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_result->'per_item') <> jsonb_array_length(r.items)
     OR jsonb_typeof(p_result->'reveal') IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_result->'reveal') <> jsonb_array_length(r.items) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'bad_input');
  END IF;

  UPDATE familie_challenge_runs
     SET state = 'judged', answers = p_answers, result = p_result, coins = p_coins,
         judged_via = p_via, judged_at = now()
   WHERE id = p_run_id
   RETURNING * INTO r;
  UPDATE familie_teams SET coins = coins + p_coins
   WHERE id = r.team_id AND game_id = p_game_id
   RETURNING coins INTO v_after;
  INSERT INTO familie_log (game_id, turn_number, team_id, type, payload)
    VALUES (p_game_id, r.turn_number, r.team_id, 'earn',
            jsonb_build_object('amount', p_coins, 'source', 'challenge', 'run_id', r.id,
                               'kind', r.kind, 'correct', p_result->'correct',
                               'total', p_result->'total', 'via', p_via,
                               'coins_after', v_after));

  RETURN jsonb_build_object('ok', true, 'already', false, 'run', to_jsonb(r));
END $$;

-- Resultaatscherm weggetikt. Idempotent.
CREATE OR REPLACE FUNCTION familie_challenge_ack(p_game_id uuid, p_run_id uuid)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE familie_challenge_runs SET acknowledged_at = now()
   WHERE id = p_run_id AND game_id = p_game_id AND state = 'judged' AND acknowledged_at IS NULL;
  RETURN jsonb_build_object('ok', true);
END $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Beurt afronden: niet zolang er een challenge loopt
-- ═════════════════════════════════════════════════════════════════════════════
-- Gelijk aan 0083, met één extra poort (challenge_running).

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
  IF v_reason IS NULL AND EXISTS (
    SELECT 1 FROM familie_challenge_runs
     WHERE game_id = p_game_id AND turn_number = g.turn_number AND state = 'running'
  ) THEN
    v_reason := 'challenge_running';
  END IF;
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
-- TV: de lopende challenge, ZONDER antwoorden
-- ═════════════════════════════════════════════════════════════════════════════
-- Vaste veldenlijst. Van elk item alleen display.kind en display.value (de foto
-- of de zin: iedereen mag meekijken). Geen key, geen antwoorden van het team
-- (alleen hoeveel er ingevuld zijn), geen person-ids. Pas als de run is
-- afgerond: aantal goed, munten, per item goed/fout en het juiste antwoord
-- (result.reveal, namen), tot het team het resultaat wegtikt.
CREATE OR REPLACE FUNCTION familie_tv_challenge(p_game_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  g familie_games;
  r familie_challenge_runs;
  t familie_teams;
BEGIN
  -- Zelfde spelkeuze als familie_tv_state().
  IF p_game_id IS NULL THEN
    SELECT * INTO g FROM familie_games
      ORDER BY (status = 'running') DESC, created_at DESC LIMIT 1;
  ELSE
    SELECT * INTO g FROM familie_games WHERE id = p_game_id;
  END IF;
  IF g.id IS NULL THEN RETURN NULL; END IF;

  SELECT * INTO r FROM familie_challenge_runs
   WHERE game_id = g.id AND turn_number = g.turn_number
     AND (state = 'running' OR acknowledged_at IS NULL);
  IF r.id IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO t FROM familie_teams WHERE id = r.team_id;

  RETURN jsonb_build_object(
    'game_id',     g.id,
    'turn_number', r.turn_number,
    'team_slug',   t.slug,
    'team_name',   t.name,
    'kind',        r.kind,
    'state',       r.state,
    'started_at',  r.started_at,
    'deadline_at', r.deadline_at,
    'server_now',  now(),
    'total',       jsonb_array_length(r.items),
    'answered',    (SELECT count(*) FROM jsonb_array_elements(r.answers) a
                     WHERE jsonb_typeof(a) = 'string'),
    'items',       (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                                       'kind',  e.x->'display'->>'kind',
                                       'value', e.x->'display'->>'value') ORDER BY e.i), '[]'::jsonb)
                      FROM jsonb_array_elements(r.items) WITH ORDINALITY AS e(x, i)),
    'correct',     CASE WHEN r.state = 'judged' THEN (r.result->>'correct')::int END,
    'coins',       CASE WHEN r.state = 'judged' THEN r.coins END,
    -- Alleen uit de AFGERONDE run; tijdens het spelen NULL.
    'per_item',    CASE WHEN r.state = 'judged' THEN r.result->'per_item' END,
    'reveal',      CASE WHEN r.state = 'judged' THEN r.result->'reveal' END
  );
END $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- Functierechten
-- ═════════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'familie_set_people(uuid, jsonb)',
    'familie_people_counts(uuid[])',
    'familie_challenge_context(uuid)',
    'familie_challenge_get(uuid, uuid)',
    'familie_challenge_current(uuid)',
    'familie_challenge_start(uuid, uuid, int, text, jsonb, int)',
    'familie_challenge_save_answers(uuid, uuid, jsonb, int)',
    'familie_challenge_finish(uuid, uuid, jsonb, jsonb, int, text, int)',
    'familie_challenge_ack(uuid, uuid)',
    'familie_end_turn(uuid, uuid, int)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION familie_tv_challenge(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION familie_tv_challenge(uuid) TO anon, authenticated, service_role;
