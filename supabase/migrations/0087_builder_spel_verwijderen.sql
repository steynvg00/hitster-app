-- 0087_builder_spel_verwijderen.sql
-- Game builder: één spel verwijderen, met alleen zijn eigen gegevens.
--
-- builder_game_delete(p_game, p_host) haalt het gekozen spel van deze host weg.
-- Via ON DELETE CASCADE (0083–0085) gaan mee: teams, uitnodigingen, spelers,
-- pogingen, bouwsteen-standen, geschiedenis, uitslag (teams en spelers),
-- tv-signaal, raddraaien en intake-antwoorden en -status. Een host-link die
-- naar dit spel wees, blijft bestaan maar wijst nergens meer heen (SET NULL).
--
-- Blijft staan: de vriendenlijst en pasjes, alle andere spellen (ook van
-- dezelfde host) en alles van M!XTER (game_sets, teams, players, ...). Die
-- worden hier nergens genoemd.
--
-- Niet tijdens het spel: in fase 'bezig' of 'gepauzeerd' weigert hij
-- ('wrong_phase'). Eerst afsluiten, dan verwijderen.
--
-- Bestanden: de functie geeft de foto's ('store:<naam>') en audio
-- ('audio:<naam>') terug die ALLEEN dit spel gebruikte (uit intake-antwoorden,
-- setup, momentopname en bouwsteen-standen). Een bestand dat een ander spel
-- ook noemt, staat niet in die lijst. De server haalt ze daarna uit de
-- privé-buckets (src/lib/server/builder/kern.ts, deleteGame).
--
-- Alleen service_role mag hem aanroepen. Veilig om opnieuw te draaien.

CREATE OR REPLACE FUNCTION builder__media_refs(p_text text)
RETURNS SETOF text LANGUAGE sql IMMUTABLE AS $$
  SELECT DISTINCT m[1] FROM regexp_matches(COALESCE(p_text, ''),
    '(store:[0-9a-f]{32}\.jpg|audio:[0-9a-f]{32}\.(?:m4a|webm|ogg|mp3))', 'g') AS m;
$$;

CREATE OR REPLACE FUNCTION builder_game_delete(p_game uuid, p_host uuid)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  g      builder_games;
  mine   text[];
  others text[];
  files  text[];
BEGIN
  IF p_game IS NULL OR p_host IS NULL THEN RETURN builder__fail('bad_input'); END IF;
  g := builder__game(p_game, p_host);
  IF g.id IS NULL THEN RETURN builder__fail('not_found'); END IF;
  IF g.phase IN ('bezig', 'gepauzeerd') THEN RETURN builder__fail('wrong_phase'); END IF;

  -- Welke bestanden noemt dit spel?
  SELECT COALESCE(array_agg(DISTINCT r), '{}') INTO mine FROM (
    SELECT builder__media_refs(g.setup::text || ' ' || g.snapshot::text) AS r
    UNION ALL
    SELECT builder__media_refs(s.state::text) FROM builder_state s WHERE s.game_id = g.id
    UNION ALL
    SELECT builder__media_refs(a.answer::text)
      FROM builder_intake_answers a JOIN builder_invites i ON i.id = a.invite_id
     WHERE i.game_id = g.id
  ) x WHERE r IS NOT NULL;

  -- Welke daarvan noemt een ander spel ook? Die blijven staan.
  IF cardinality(mine) > 0 THEN
    SELECT COALESCE(array_agg(DISTINCT r), '{}') INTO others FROM (
      SELECT builder__media_refs(o.setup::text || ' ' || o.snapshot::text) AS r
        FROM builder_games o WHERE o.id <> g.id
      UNION ALL
      SELECT builder__media_refs(s.state::text) FROM builder_state s WHERE s.game_id <> g.id
      UNION ALL
      SELECT builder__media_refs(a.answer::text)
        FROM builder_intake_answers a JOIN builder_invites i ON i.id = a.invite_id
       WHERE i.game_id <> g.id
    ) x WHERE r = ANY (mine);
  END IF;
  files := ARRAY(SELECT unnest(mine) EXCEPT SELECT unnest(COALESCE(others, '{}')) ORDER BY 1);

  DELETE FROM builder_games WHERE id = g.id AND host_id = p_host;
  RETURN jsonb_build_object('ok', true, 'files', to_jsonb(files));
END $$;

DO $$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['builder__media_refs(text)', 'builder_game_delete(uuid, uuid)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;
