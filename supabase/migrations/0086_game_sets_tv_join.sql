-- 0086_game_sets_tv_join.sql
-- Twee instellingen voor de console (Play) op game_sets.
--
--   tv_scherm  NULL = de tv volgt het spel vanzelf; anders de naam van het
--              scherm dat de host koos.
--   join_via   hoe spelers binnenkomen: 'qr' (standaard) of 'nfc'.
--
-- Rechten: game_sets staat al in supabase_realtime en heeft de leespolicy
-- public_select_game_sets; de nieuwe kolommen vallen daar vanzelf onder.
-- Schrijven gaat zoals altijd via de admin-client. Veilig om opnieuw te draaien.

ALTER TABLE game_sets ADD COLUMN IF NOT EXISTS tv_scherm text;
ALTER TABLE game_sets ADD COLUMN IF NOT EXISTS join_via text NOT NULL DEFAULT 'qr';

DO $$ BEGIN
  ALTER TABLE game_sets
    ADD CONSTRAINT game_sets_tv_scherm_check
    CHECK (tv_scherm IS NULL OR length(trim(tv_scherm)) BETWEEN 1 AND 60);
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE game_sets
    ADD CONSTRAINT game_sets_join_via_check
    CHECK (join_via IN ('qr', 'nfc'));
EXCEPTION WHEN duplicate_object THEN null;
END $$;
