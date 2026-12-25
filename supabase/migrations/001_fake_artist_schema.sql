-- ============================================================================
-- FAKE ARTIST — Complete Supabase PostgreSQL Schema, RLS & Authoritative RPCs
-- ============================================================================
-- Run this script in your Supabase SQL Editor (or via `supabase db push`).
-- All secret game state (secret word, Fake Artist identity, unrevealed votes,
-- player session tokens) is isolated in private tables with RLS enabled and
-- ALL privileges revoked from `anon` and `authenticated`. Clients interact
-- exclusively through validated SECURITY DEFINER RPC functions.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. PUBLIC TABLES (Readable via RLS; Writable ONLY via SECURITY DEFINER RPCs)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  host_player_id uuid,
  phase text NOT NULL DEFAULT 'lobby' CHECK (
    phase IN ('lobby', 'role_reveal', 'drawing', 'voting', 'fake_guess', 'results', 'game_over')
  ),
  max_players int NOT NULL DEFAULT 6 CHECK (max_players BETWEEN 3 AND 10),
  turn_duration_sec int NOT NULL DEFAULT 30 CHECK (turn_duration_sec BETWEEN 5 AND 120),
  voting_duration_sec int NOT NULL DEFAULT 45 CHECK (voting_duration_sec BETWEEN 5 AND 180),
  total_rounds int NOT NULL DEFAULT 3 CHECK (total_rounds BETWEEN 1 AND 10),
  category text NOT NULL DEFAULT 'Random' CHECK (
    category IN ('Animals', 'Food', 'Objects', 'Places', 'Movies', 'Sports', 'Random')
  ),
  active_category text,
  current_round int NOT NULL DEFAULT 0,
  turn_order uuid[] NOT NULL DEFAULT '{}',
  current_turn_index int NOT NULL DEFAULT 0,
  ready_for_draw_ids uuid[] NOT NULL DEFAULT '{}',
  voted_player_ids uuid[] NOT NULL DEFAULT '{}',
  phase_started_at timestamptz NOT NULL DEFAULT now(),
  phase_ends_at timestamptz,
  caught_fake_artist boolean,
  accused_player_id uuid,
  fake_artist_guess text,
  fake_artist_guessed_correctly boolean,
  revealed_fake_artist_id uuid,
  revealed_word text,
  round_votes_reveal jsonb,
  round_score_deltas jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  nickname text NOT NULL CHECK (char_length(trim(nickname)) BETWEEN 1 AND 20),
  avatar_id text NOT NULL,
  color text NOT NULL,
  score int NOT NULL DEFAULT 0,
  is_host boolean NOT NULL DEFAULT false,
  is_ready boolean NOT NULL DEFAULT false,
  is_connected boolean NOT NULL DEFAULT true,
  rounds_as_fake int NOT NULL DEFAULT 0,
  correct_votes int NOT NULL DEFAULT 0,
  escaped_count int NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_players_room_id ON public.players(room_id);

CREATE TABLE IF NOT EXISTS public.strokes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  round_number int NOT NULL,
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  turn_index int NOT NULL,
  tool text NOT NULL CHECK (tool IN ('pencil', 'eraser')),
  color text NOT NULL,
  size numeric NOT NULL CHECK (size BETWEEN 1 AND 50),
  points jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_strokes_room_round ON public.strokes(room_id, round_number);
CREATE INDEX IF NOT EXISTS idx_strokes_player_id ON public.strokes(player_id);

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  round_number int NOT NULL,
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  nickname text NOT NULL,
  text text NOT NULL CHECK (char_length(trim(text)) BETWEEN 1 AND 180),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_room_id ON public.chat_messages(room_id);
CREATE INDEX IF NOT EXISTS idx_chat_player_id ON public.chat_messages(player_id);

-- ----------------------------------------------------------------------------
-- 2. PRIVATE SERVER-ONLY TABLES (Zero Client Access!)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.player_credentials (
  player_id uuid PRIMARY KEY REFERENCES public.players(id) ON DELETE CASCADE,
  player_token uuid NOT NULL DEFAULT gen_random_uuid(),
  auth_uid uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.room_internal_state (
  room_id uuid PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
  last_fake_artist_id uuid,
  used_words text[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS public.round_secrets (
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  round_number int NOT NULL,
  category text NOT NULL,
  secret_word text NOT NULL,
  fake_artist_player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  points_awarded boolean NOT NULL DEFAULT false,
  PRIMARY KEY (room_id, round_number)
);

CREATE TABLE IF NOT EXISTS public.round_votes (
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  round_number int NOT NULL,
  voter_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  accused_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, round_number, voter_id),
  CONSTRAINT no_self_vote CHECK (voter_id <> accused_id)
);

CREATE TABLE IF NOT EXISTS public.word_bank (
  id serial PRIMARY KEY,
  category text NOT NULL,
  word text NOT NULL,
  UNIQUE (category, word)
);

CREATE INDEX IF NOT EXISTS idx_round_secrets_fake_id ON public.round_secrets(fake_artist_player_id);
CREATE INDEX IF NOT EXISTS idx_round_votes_voter_id ON public.round_votes(voter_id);
CREATE INDEX IF NOT EXISTS idx_round_votes_accused_id ON public.round_votes(accused_id);

-- ----------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY & PRIVILEGE HARDENING
-- ----------------------------------------------------------------------------

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strokes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.player_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_internal_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.round_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.round_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.word_bank ENABLE ROW LEVEL SECURITY;

-- Public read-only policies for non-sensitive synchronized tables
DROP POLICY IF EXISTS "rooms_select_public" ON public.rooms;
CREATE POLICY "rooms_select_public" ON public.rooms FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "players_select_public" ON public.players;
CREATE POLICY "players_select_public" ON public.players FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "strokes_select_public" ON public.strokes;
CREATE POLICY "strokes_select_public" ON public.strokes FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "chat_select_public" ON public.chat_messages;
CREATE POLICY "chat_select_public" ON public.chat_messages FOR SELECT TO anon, authenticated USING (true);

-- Revoke all direct DML on public tables except SELECT
REVOKE ALL ON public.rooms FROM anon, authenticated;
REVOKE ALL ON public.players FROM anon, authenticated;
REVOKE ALL ON public.strokes FROM anon, authenticated;
REVOKE ALL ON public.chat_messages FROM anon, authenticated;

GRANT SELECT ON public.rooms TO anon, authenticated;
GRANT SELECT ON public.players TO anon, authenticated;
GRANT SELECT ON public.strokes TO anon, authenticated;
GRANT SELECT ON public.chat_messages TO anon, authenticated;

-- Completely lock down private tables from client access
REVOKE ALL ON public.player_credentials FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.room_internal_state FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.round_secrets FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.round_votes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.word_bank FROM PUBLIC, anon, authenticated;

-- Enable full replica identity for Realtime DELETE/UPDATE diffs
ALTER TABLE public.rooms REPLICA IDENTITY FULL;
ALTER TABLE public.players REPLICA IDENTITY FULL;
ALTER TABLE public.strokes REPLICA IDENTITY FULL;
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;

DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.players;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.strokes;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

-- ----------------------------------------------------------------------------
-- 4. BUILT-IN WORD BANK SEED (240 Words Across 6 Categories)
-- ----------------------------------------------------------------------------

INSERT INTO public.word_bank (category, word) VALUES
  -- Animals (40)
  ('Animals', 'Octopus'), ('Animals', 'Flamingo'), ('Animals', 'Chameleon'), ('Animals', 'Penguin'),
  ('Animals', 'Giraffe'), ('Animals', 'Kangaroo'), ('Animals', 'Hedgehog'), ('Animals', 'Peacock'),
  ('Animals', 'Platypus'), ('Animals', 'Jellyfish'), ('Animals', 'Narwhal'), ('Animals', 'Sloth'),
  ('Animals', 'Koala'), ('Animals', 'Raccoon'), ('Animals', 'Seahorse'), ('Animals', 'Toucan'),
  ('Animals', 'Armadillo'), ('Animals', 'Lobster'), ('Animals', 'Porcupine'), ('Animals', 'Walrus'),
  ('Animals', 'Scorpion'), ('Animals', 'Pelican'), ('Animals', 'Cheetah'), ('Animals', 'Dolphin'),
  ('Animals', 'Panda'), ('Animals', 'Owl'), ('Animals', 'Crocodile'), ('Animals', 'Bat'),
  ('Animals', 'Squirrel'), ('Animals', 'Camel'), ('Animals', 'Meerkat'), ('Animals', 'Stingray'),
  ('Animals', 'Dragonfly'), ('Animals', 'Llama'), ('Animals', 'Beaver'), ('Animals', 'Tortoise'),
  ('Animals', 'Swan'), ('Animals', 'Hammerhead Shark'), ('Animals', 'Polar Bear'), ('Animals', 'Bumblebee'),
  -- Food (40)
  ('Food', 'Croissant'), ('Food', 'Sushi'), ('Food', 'Pineapple'), ('Food', 'Taco'),
  ('Food', 'Pancakes'), ('Food', 'Ramen'), ('Food', 'Watermelon'), ('Food', 'Pretzel'),
  ('Food', 'Avocado'), ('Food', 'Cupcake'), ('Food', 'Popcorn'), ('Food', 'Pizza'),
  ('Food', 'Waffle'), ('Food', 'Ice Cream Cone'), ('Food', 'Burrito'), ('Food', 'Donut'),
  ('Food', 'Spaghetti'), ('Food', 'Hamburger'), ('Food', 'Banana Split'), ('Food', 'Dumplings'),
  ('Food', 'Cheese Wheel'), ('Food', 'Hot Dog'), ('Food', 'Cinnamon Roll'), ('Food', 'Lobster Roll'),
  ('Food', 'Strawberry'), ('Food', 'Coconut'), ('Food', 'French Fries'), ('Food', 'Fried Egg'),
  ('Food', 'Cotton Candy'), ('Food', 'Gingerbread Man'), ('Food', 'Nachos'), ('Food', 'Popsicle'),
  ('Food', 'Apple Pie'), ('Food', 'Boba Tea'), ('Food', 'Corn on the Cob'), ('Food', 'Cherry'),
  ('Food', 'Broccoli'), ('Food', 'Macaron'), ('Food', 'Kebabs'), ('Food', 'S''mores'),
  -- Objects (40)
  ('Objects', 'Telescope'), ('Objects', 'Hourglass'), ('Objects', 'Compass'), ('Objects', 'Umbrella'),
  ('Objects', 'Lightbulb'), ('Objects', 'Headphones'), ('Objects', 'Gramophone'), ('Objects', 'Skateboard'),
  ('Objects', 'Lantern'), ('Objects', 'Microscope'), ('Objects', 'Typewriter'), ('Objects', 'Parachute'),
  ('Objects', 'Anchor'), ('Objects', 'Crown'), ('Objects', 'Pocket Watch'), ('Objects', 'Boomerang'),
  ('Objects', 'Scissors'), ('Objects', 'Magnifying Glass'), ('Objects', 'Guitar'), ('Objects', 'Camera'),
  ('Objects', 'Backpack'), ('Objects', 'Keyhole'), ('Objects', 'Chandelier'), ('Objects', 'Windmill'),
  ('Objects', 'Sunglasses'), ('Objects', 'Treasure Chest'), ('Objects', 'ferris Wheel'), ('Objects', 'Snow Globe'),
  ('Objects', 'Hot Air Balloon'), ('Objects', 'Chess Knight'), ('Objects', 'Candlestick'), ('Objects', 'Bicycle'),
  ('Objects', 'Submarine'), ('Objects', 'Paint Palette'), ('Objects', 'Trophy'), ('Objects', 'Stopwatch'),
  ('Objects', 'Lock and Key'), ('Objects', 'Megaphone'), ('Objects', 'Paper Airplane'), ('Objects', 'Sailboat'),
  -- Places (40)
  ('Places', 'Lighthouse'), ('Places', 'Pyramid'), ('Places', 'Eiffel Tower'), ('Places', 'Volcano'),
  ('Places', 'Igloo'), ('Places', 'Treehouse'), ('Places', 'Castle'), ('Places', 'Waterfall'),
  ('Places', 'Desert Oasis'), ('Places', 'Space Station'), ('Places', 'Colosseum'), ('Places', 'Windmill Farm'),
  ('Places', 'Carnival'), ('Places', 'Haunted House'), ('Places', 'Island'), ('Places', 'Skyscraper'),
  ('Places', 'Aquarium'), ('Places', 'Suspension Bridge'), ('Places', 'Campfire Site'), ('Places', 'Observatory'),
  ('Places', 'Train Station'), ('Places', 'Library'), ('Places', 'Pirate Ship'), ('Places', 'Coral Reef'),
  ('Places', 'Ski Resort'), ('Places', 'Greenhouse'), ('Places', 'Bowling Alley'), ('Places', 'Movie Theater'),
  ('Places', 'Roller Coaster'), ('Places', 'Pagoda'), ('Places', 'Stonehenge'), ('Places', 'Subway'),
  ('Places', 'Cave'), ('Places', 'Harbor'), ('Places', 'Clock Tower'), ('Places', 'Stadium'),
  ('Places', 'Secret Lab'), ('Places', 'Bakery'), ('Places', 'Rooftop Garden'), ('Places', 'Museum'),
  -- Movies (40)
  ('Movies', 'Jurassic Park'), ('Movies', 'Titanic'), ('Movies', 'The Lion King'), ('Movies', 'Jaws'),
  ('Movies', 'Ghostbusters'), ('Movies', 'Aladdin'), ('Movies', 'The Matrix'), ('Movies', 'Toy Story'),
  ('Movies', 'Finding Nemo'), ('Movies', 'Up'), ('Movies', 'Harry Potter'), ('Movies', 'Star Wars'),
  ('Movies', 'Spider-Man'), ('Movies', 'Frozen'), ('Movies', 'Back to the Future'), ('Movies', 'Indiana Jones'),
  ('Movies', 'WALL-E'), ('Movies', 'King Kong'), ('Movies', 'Pirates of the Caribbean'), ('Movies', 'Shrek'),
  ('Movies', 'Ratatouille'), ('Movies', 'E.T.'), ('Movies', 'Batman'), ('Movies', 'Moana'),
  ('Movies', 'Inception'), ('Movies', 'Godzilla'), ('Movies', 'The Wizard of Oz'), ('Movies', 'Kung Fu Panda'),
  ('Movies', 'Alien'), ('Movies', 'Monsters Inc'), ('Movies', 'Coco'), ('Movies', 'Avatar'),
  ('Movies', 'Rocky'), ('Movies', 'The Little Mermaid'), ('Movies', 'Cars'), ('Movies', 'Interstellar'),
  ('Movies', 'Home Alone'), ('Movies', 'Pinocchio'), ('Movies', 'Zootopia'), ('Movies', 'Gladiator'),
  -- Sports (40)
  ('Sports', 'Archery'), ('Sports', 'Surfing'), ('Sports', 'Fencing'), ('Sports', 'Basketball'),
  ('Sports', 'Ice Skating'), ('Sports', 'Bowling'), ('Sports', 'Skateboarding'), ('Sports', 'Badminton'),
  ('Sports', 'Rock Climbing'), ('Sports', 'Snowboarding'), ('Sports', 'Table Tennis'), ('Sports', 'Golf'),
  ('Sports', 'Boxing'), ('Sports', 'Kayaking'), ('Sports', 'Volleyball'), ('Sports', 'Baseball'),
  ('Sports', 'Gymnastics'), ('Sports', 'Weightlifting'), ('Sports', 'Soccer'), ('Sports', 'Ski Jumping'),
  ('Sports', 'Cycling'), ('Sports', 'Hockey'), ('Sports', 'Diving'), ('Sports', 'Polo'),
  ('Sports', 'Tennis'), ('Sports', 'Rowing'), ('Sports', 'Hurdles'), ('Sports', 'Curling'),
  ('Sports', 'Karate'), ('Sports', 'Billiards'), ('Sports', 'Bobsled'), ('Sports', 'Paragliding'),
  ('Sports', 'Sumo Wrestling'), ('Sports', 'Lacrosse'), ('Sports', 'Darts'), ('Sports', 'Cricket'),
  ('Sports', 'Water Polo'), ('Sports', 'High Jump'), ('Sports', 'Rugby'), ('Sports', 'Pole Vault')
ON CONFLICT (category, word) DO NOTHING;

-- Fix capitalization typo if present
UPDATE public.word_bank SET word = 'Ferris Wheel' WHERE word = 'ferris Wheel';

-- ----------------------------------------------------------------------------
-- 5. INTERNAL HELPER FUNCTIONS (Not Exposed to Public)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.fa_verify_player(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid
) RETURNS public.players
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_player public.players;
BEGIN
  SELECT p.* INTO v_player
  FROM public.players p
  JOIN public.player_credentials pc ON pc.player_id = p.id
  WHERE p.id = p_player_id
    AND p.room_id = p_room_id
    AND pc.player_token = p_player_token;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Invalid player session credentials.';
  END IF;

  UPDATE public.players SET last_seen_at = now() WHERE id = p_player_id;
  RETURN v_player;
END;
$$;

REVOKE ALL ON FUNCTION public.fa_verify_player(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fa_normalize_word(p_input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT lower(regexp_replace(trim(coalesce(p_input, '')), '[^a-zA-Z0-9]+', ' ', 'g'));
$$;

CREATE OR REPLACE FUNCTION public.fa_internal_start_round(
  p_room_id uuid,
  p_round_number int
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
  v_internal public.room_internal_state;
  v_connected_ids uuid[];
  v_connected_count int;
  v_fake_id uuid;
  v_chosen_category text;
  v_chosen_word text;
  v_turn_order uuid[];
BEGIN
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  SELECT * INTO v_internal FROM public.room_internal_state WHERE room_id = p_room_id FOR UPDATE;

  SELECT array_agg(id ORDER BY random()) INTO v_turn_order
  FROM public.players
  WHERE room_id = p_room_id AND is_connected = true;

  v_connected_count := coalesce(array_length(v_turn_order, 1), 0);
  IF v_connected_count < 3 THEN
    RAISE EXCEPTION 'NEED_PLAYERS: At least 3 connected players are required.';
  END IF;

  -- Choose Fake Artist avoiding immediate repeat and balancing rounds_as_fake
  SELECT p.id INTO v_fake_id
  FROM public.players p
  WHERE p.room_id = p_room_id
    AND p.is_connected = true
    AND (v_internal.last_fake_artist_id IS NULL OR p.id <> v_internal.last_fake_artist_id OR v_connected_count < 2)
  ORDER BY p.rounds_as_fake ASC, random()
  LIMIT 1;

  -- Choose category and unused secret word
  IF v_room.category = 'Random' THEN
    SELECT wb.category, wb.word INTO v_chosen_category, v_chosen_word
    FROM public.word_bank wb
    WHERE NOT (wb.word = ANY(v_internal.used_words))
    ORDER BY random()
    LIMIT 1;
  ELSE
    SELECT wb.category, wb.word INTO v_chosen_category, v_chosen_word
    FROM public.word_bank wb
    WHERE wb.category = v_room.category
      AND NOT (wb.word = ANY(v_internal.used_words))
    ORDER BY random()
    LIMIT 1;
  END IF;

  -- Fallback if word bank exhausted
  IF v_chosen_word IS NULL THEN
    IF v_room.category = 'Random' THEN
      SELECT wb.category, wb.word INTO v_chosen_category, v_chosen_word
      FROM public.word_bank wb ORDER BY random() LIMIT 1;
    ELSE
      SELECT wb.category, wb.word INTO v_chosen_category, v_chosen_word
      FROM public.word_bank wb WHERE wb.category = v_room.category ORDER BY random() LIMIT 1;
    END IF;
  END IF;

  INSERT INTO public.round_secrets (room_id, round_number, category, secret_word, fake_artist_player_id, points_awarded)
  VALUES (p_room_id, p_round_number, v_chosen_category, v_chosen_word, v_fake_id, false)
  ON CONFLICT (room_id, round_number) DO UPDATE
    SET category = EXCLUDED.category,
        secret_word = EXCLUDED.secret_word,
        fake_artist_player_id = EXCLUDED.fake_artist_player_id,
        points_awarded = false;

  UPDATE public.room_internal_state
  SET used_words = array_append(used_words, v_chosen_word)
  WHERE room_id = p_room_id;

  DELETE FROM public.round_votes WHERE room_id = p_room_id AND round_number = p_round_number;

  UPDATE public.rooms
  SET phase = 'role_reveal',
      current_round = p_round_number,
      active_category = v_chosen_category,
      turn_order = v_turn_order,
      current_turn_index = 0,
      ready_for_draw_ids = '{}',
      voted_player_ids = '{}',
      phase_started_at = now(),
      phase_ends_at = now() + interval '8 seconds',
      caught_fake_artist = NULL,
      accused_player_id = NULL,
      fake_artist_guess = NULL,
      fake_artist_guessed_correctly = NULL,
      revealed_fake_artist_id = NULL,
      revealed_word = NULL,
      round_votes_reveal = NULL,
      round_score_deltas = NULL,
      updated_at = now()
  WHERE id = p_room_id;
END;
$$;

REVOKE ALL ON FUNCTION public.fa_internal_start_round(uuid, int) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fa_internal_finalize_round(
  p_room_id uuid,
  p_fake_guess text,
  p_guessed_correctly boolean
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
  v_secret public.round_secrets;
  v_deltas jsonb := '{}'::jsonb;
  v_voter record;
  v_votes_on_fake int := 0;
  v_fake_pts int := 0;
  v_fake_reason text := '';
BEGIN
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  SELECT * INTO v_secret FROM public.round_secrets
  WHERE room_id = p_room_id AND round_number = v_room.current_round FOR UPDATE;

  IF NOT FOUND OR v_secret.points_awarded THEN
    RETURN;
  END IF;

  UPDATE public.round_secrets
  SET points_awarded = true
  WHERE room_id = p_room_id AND round_number = v_room.current_round;

  -- Increment rounds_as_fake ONLY upon round reveal so no side-channel exists during the round!
  UPDATE public.players
  SET rounds_as_fake = rounds_as_fake + 1
  WHERE id = v_secret.fake_artist_player_id;

  UPDATE public.room_internal_state
  SET last_fake_artist_id = v_secret.fake_artist_player_id
  WHERE room_id = p_room_id;

  -- Award +2 points to every player who voted for the Fake Artist
  FOR v_voter IN
    SELECT voter_id
    FROM public.round_votes
    WHERE room_id = p_room_id
      AND round_number = v_room.current_round
      AND accused_id = v_secret.fake_artist_player_id
  LOOP
    v_votes_on_fake := v_votes_on_fake + 1;
    UPDATE public.players
    SET score = score + 2,
        correct_votes = correct_votes + 1
    WHERE id = v_voter.voter_id;

    v_deltas := jsonb_set(
      v_deltas,
      ARRAY[v_voter.voter_id::text],
      jsonb_build_object('points', 2, 'reason', 'Identified the Fake Artist (+2)')
    );
  END LOOP;

  -- Award Fake Artist points
  IF coalesce(v_room.caught_fake_artist, false) THEN
    IF coalesce(p_guessed_correctly, false) THEN
      v_fake_pts := 3;
      v_fake_reason := 'Guessed the secret word (+3)';
    ELSE
      v_fake_pts := 0;
      v_fake_reason := 'Caught! Wrong word guess (+0)';
    END IF;
  ELSE
    UPDATE public.players
    SET escaped_count = escaped_count + 1
    WHERE id = v_secret.fake_artist_player_id;

    IF v_votes_on_fake = 0 THEN
      v_fake_pts := 5;
      v_fake_reason := 'Escaped completely undetected (+5)';
    ELSE
      v_fake_pts := 3;
      v_fake_reason := 'Survived wrong accusation (+3)';
    END IF;
  END IF;

  IF v_fake_pts > 0 THEN
    UPDATE public.players
    SET score = score + v_fake_pts
    WHERE id = v_secret.fake_artist_player_id;
  END IF;

  v_deltas := jsonb_set(
    v_deltas,
    ARRAY[v_secret.fake_artist_player_id::text],
    jsonb_build_object('points', v_fake_pts, 'reason', v_fake_reason)
  );

  UPDATE public.rooms
  SET phase = 'results',
      fake_artist_guess = p_fake_guess,
      fake_artist_guessed_correctly = p_guessed_correctly,
      revealed_fake_artist_id = v_secret.fake_artist_player_id,
      revealed_word = v_secret.secret_word,
      round_score_deltas = v_deltas,
      phase_started_at = now(),
      phase_ends_at = NULL,
      updated_at = now()
  WHERE id = p_room_id;
END;
$$;

REVOKE ALL ON FUNCTION public.fa_internal_finalize_round(uuid, text, boolean) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fa_internal_resolve_votes(p_room_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
  v_secret public.round_secrets;
  v_votes_json jsonb;
  v_max_votes int := 0;
  v_leader_count int := 0;
  v_top_accused uuid := NULL;
  v_caught boolean := false;
BEGIN
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF v_room.phase <> 'voting' THEN
    RETURN;
  END IF;

  SELECT * INTO v_secret FROM public.round_secrets
  WHERE room_id = p_room_id AND round_number = v_room.current_round;

  SELECT coalesce(
    jsonb_agg(jsonb_build_object('voterId', voter_id, 'accusedId', accused_id)),
    '[]'::jsonb
  ) INTO v_votes_json
  FROM public.round_votes
  WHERE room_id = p_room_id AND round_number = v_room.current_round;

  WITH tallies AS (
    SELECT accused_id, count(*)::int AS cnt
    FROM public.round_votes
    WHERE room_id = p_room_id AND round_number = v_room.current_round
    GROUP BY accused_id
  ),
  max_t AS (
    SELECT coalesce(max(cnt), 0) AS m FROM tallies
  )
  SELECT
    (SELECT m FROM max_t),
    count(*)::int,
    max(accused_id::text)::uuid
  INTO v_max_votes, v_leader_count, v_top_accused
  FROM tallies
  WHERE cnt = (SELECT m FROM max_t) AND cnt > 0;

  IF v_max_votes > 0 AND v_leader_count = 1 THEN
    v_caught := (v_top_accused = v_secret.fake_artist_player_id);
  ELSE
    v_top_accused := NULL;
    v_caught := false;
  END IF;

  IF v_caught THEN
    UPDATE public.rooms
    SET phase = 'fake_guess',
        caught_fake_artist = true,
        accused_player_id = v_top_accused,
        revealed_fake_artist_id = v_secret.fake_artist_player_id,
        round_votes_reveal = v_votes_json,
        phase_started_at = now(),
        phase_ends_at = now() + interval '25 seconds',
        updated_at = now()
    WHERE id = p_room_id;
  ELSE
    UPDATE public.rooms
    SET caught_fake_artist = false,
        accused_player_id = v_top_accused,
        round_votes_reveal = v_votes_json,
        updated_at = now()
    WHERE id = p_room_id;

    PERFORM public.fa_internal_finalize_round(p_room_id, NULL, false);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.fa_internal_resolve_votes(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fa_internal_advance_turn(p_room_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
  v_total_turns int;
  v_next_idx int;
  v_candidate uuid;
  v_is_conn boolean;
BEGIN
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF v_room.phase <> 'drawing' THEN
    RETURN;
  END IF;

  v_total_turns := coalesce(array_length(v_room.turn_order, 1), 0);
  v_next_idx := v_room.current_turn_index + 1;

  WHILE v_next_idx < v_total_turns LOOP
    v_candidate := v_room.turn_order[v_next_idx + 1];
    SELECT is_connected INTO v_is_conn FROM public.players WHERE id = v_candidate;
    IF coalesce(v_is_conn, false) THEN
      UPDATE public.rooms
      SET current_turn_index = v_next_idx,
          phase_started_at = now(),
          phase_ends_at = now() + make_interval(secs => v_room.turn_duration_sec),
          updated_at = now()
      WHERE id = p_room_id;
      RETURN;
    END IF;
    v_next_idx := v_next_idx + 1;
  END LOOP;

  -- All players have drawn -> transition to discussion & voting
  UPDATE public.rooms
  SET phase = 'voting',
      voted_player_ids = '{}',
      phase_started_at = now(),
      phase_ends_at = now() + make_interval(secs => v_room.voting_duration_sec),
      updated_at = now()
  WHERE id = p_room_id;
END;
$$;

REVOKE ALL ON FUNCTION public.fa_internal_advance_turn(uuid) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. PUBLIC AUTHORITATIVE RPC FUNCTIONS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.fa_create_room(
  p_nickname text,
  p_avatar_id text,
  p_max_players int DEFAULT 6,
  p_turn_duration int DEFAULT 30,
  p_voting_duration int DEFAULT 45,
  p_total_rounds int DEFAULT 3,
  p_category text DEFAULT 'Random'
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_name text := left(trim(regexp_replace(coalesce(p_nickname, ''), '[<>]', '', 'g')), 18);
  v_chars text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text := '';
  v_room_id uuid;
  v_player_id uuid;
  v_token uuid;
  i int;
BEGIN
  IF char_length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'INVALID_NAME: Nickname must be between 2 and 18 characters.';
  END IF;

  LOOP
    v_code := '';
    FOR i IN 1..6 LOOP
      v_code := v_code || substr(v_chars, floor(random() * length(v_chars) + 1)::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.rooms WHERE code = v_code);
  END LOOP;

  INSERT INTO public.rooms (
    code, max_players, turn_duration_sec, voting_duration_sec, total_rounds, category
  ) VALUES (
    v_code,
    least(greatest(coalesce(p_max_players, 6), 3), 10),
    least(greatest(coalesce(p_turn_duration, 30), 5), 120),
    least(greatest(coalesce(p_voting_duration, 45), 5), 180),
    least(greatest(coalesce(p_total_rounds, 3), 1), 10),
    CASE WHEN p_category IN ('Animals', 'Food', 'Objects', 'Places', 'Movies', 'Sports', 'Random')
         THEN p_category ELSE 'Random' END
  ) RETURNING id INTO v_room_id;

  INSERT INTO public.room_internal_state (room_id) VALUES (v_room_id);

  INSERT INTO public.players (
    room_id, nickname, avatar_id, color, is_host, is_ready, is_connected
  ) VALUES (
    v_room_id, v_clean_name, coalesce(nullif(trim(p_avatar_id), ''), 'beret'), '#8B5CF6', true, true, true
  ) RETURNING id INTO v_player_id;

  UPDATE public.rooms SET host_player_id = v_player_id WHERE id = v_room_id;

  INSERT INTO public.player_credentials (player_id, auth_uid)
  VALUES (v_player_id, auth.uid())
  RETURNING player_token INTO v_token;

  RETURN jsonb_build_object(
    'roomId', v_room_id,
    'roomCode', v_code,
    'playerId', v_player_id,
    'playerToken', v_token,
    'serverNow', now()
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_join_room(
  p_room_code text,
  p_nickname text,
  p_avatar_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_code text := upper(trim(coalesce(p_room_code, '')));
  v_clean_name text := left(trim(regexp_replace(coalesce(p_nickname, ''), '[<>]', '', 'g')), 18);
  v_room public.rooms;
  v_count int;
  v_colors text[] := ARRAY[
    '#8B5CF6', '#EC4899', '#06B6D4', '#10B981', '#F59E0B',
    '#F43F5E', '#3B82F6', '#A855F7', '#14B8A6', '#FB923C'
  ];
  v_color text;
  v_player_id uuid;
  v_token uuid;
BEGIN
  IF char_length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'INVALID_NAME: Nickname must be between 2 and 18 characters.';
  END IF;

  SELECT * INTO v_room FROM public.rooms WHERE code = v_clean_code FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ROOM_NOT_FOUND: No room exists with code %.', v_clean_code;
  END IF;

  IF v_room.phase <> 'lobby' THEN
    RAISE EXCEPTION 'GAME_IN_PROGRESS: This room is currently in the middle of a game.';
  END IF;

  SELECT count(*)::int INTO v_count FROM public.players WHERE room_id = v_room.id;
  IF v_count >= v_room.max_players THEN
    RAISE EXCEPTION 'ROOM_FULL: This room is full (%/% players).', v_count, v_room.max_players;
  END IF;

  v_color := v_colors[(v_count % array_length(v_colors, 1)) + 1];

  INSERT INTO public.players (
    room_id, nickname, avatar_id, color, is_host, is_ready, is_connected
  ) VALUES (
    v_room.id, v_clean_name, coalesce(nullif(trim(p_avatar_id), ''), 'mask'), v_color, false, false, true
  ) RETURNING id INTO v_player_id;

  INSERT INTO public.player_credentials (player_id, auth_uid)
  VALUES (v_player_id, auth.uid())
  RETURNING player_token INTO v_token;

  UPDATE public.rooms SET updated_at = now() WHERE id = v_room.id;

  RETURN jsonb_build_object(
    'roomId', v_room.id,
    'roomCode', v_room.code,
    'playerId', v_player_id,
    'playerToken', v_token,
    'serverNow', now()
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_reconnect_player(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
BEGIN
  PERFORM public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;

  UPDATE public.players
  SET is_connected = true, last_seen_at = now()
  WHERE id = p_player_id;

  -- Restore host if room currently has no connected host
  IF NOT EXISTS (
    SELECT 1 FROM public.players WHERE room_id = p_room_id AND is_host = true AND is_connected = true
  ) THEN
    UPDATE public.players SET is_host = false WHERE room_id = p_room_id;
    UPDATE public.players SET is_host = true, is_ready = true WHERE id = p_player_id;
    UPDATE public.rooms SET host_player_id = p_player_id, updated_at = now() WHERE id = p_room_id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'serverNow', now());
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_update_settings(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid,
  p_max_players int,
  p_turn_duration int,
  p_voting_duration int,
  p_total_rounds int,
  p_category text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor public.players;
  v_room public.rooms;
  v_player_count int;
BEGIN
  v_actor := public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  IF NOT v_actor.is_host THEN
    RAISE EXCEPTION 'FORBIDDEN: Only the host can update room settings.';
  END IF;

  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF v_room.phase <> 'lobby' THEN
    RAISE EXCEPTION 'INVALID_PHASE: Settings can only be changed in the lobby.';
  END IF;

  SELECT count(*)::int INTO v_player_count FROM public.players WHERE room_id = p_room_id;

  UPDATE public.rooms
  SET max_players = least(greatest(p_max_players, greatest(3, v_player_count)), 10),
      turn_duration_sec = least(greatest(p_turn_duration, 5), 120),
      voting_duration_sec = least(greatest(p_voting_duration, 5), 180),
      total_rounds = least(greatest(p_total_rounds, 1), 10),
      category = CASE WHEN p_category IN ('Animals', 'Food', 'Objects', 'Places', 'Movies', 'Sports', 'Random')
                      THEN p_category ELSE v_room.category END,
      updated_at = now()
  WHERE id = p_room_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_toggle_ready(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_player public.players;
BEGIN
  v_player := public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  UPDATE public.players
  SET is_ready = CASE WHEN is_host THEN true ELSE NOT is_ready END
  WHERE id = v_player.id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_handle_disconnect_or_leave(
  p_room_id uuid,
  p_target_id uuid,
  p_delete_row boolean
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
  v_new_host uuid;
  v_remaining_connected int;
  v_voted_connected int;
BEGIN
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF p_delete_row THEN
    DELETE FROM public.players WHERE id = p_target_id AND room_id = p_room_id;
  ELSE
    UPDATE public.players SET is_connected = false, last_seen_at = now()
    WHERE id = p_target_id AND room_id = p_room_id;
  END IF;

  SELECT count(*)::int INTO v_remaining_connected
  FROM public.players WHERE room_id = p_room_id AND is_connected = true;

  IF v_remaining_connected = 0 THEN
    IF p_delete_row THEN
      DELETE FROM public.rooms WHERE id = p_room_id;
    END IF;
    RETURN;
  END IF;

  -- Reassign host if current host left or disconnected
  IF NOT EXISTS (
    SELECT 1 FROM public.players
    WHERE room_id = p_room_id AND id = v_room.host_player_id AND is_connected = true
  ) THEN
    SELECT id INTO v_new_host
    FROM public.players
    WHERE room_id = p_room_id AND is_connected = true
    ORDER BY joined_at ASC
    LIMIT 1;

    IF v_new_host IS NOT NULL THEN
      UPDATE public.players SET is_host = false WHERE room_id = p_room_id;
      UPDATE public.players SET is_host = true, is_ready = true WHERE id = v_new_host;
      UPDATE public.rooms SET host_player_id = v_new_host, updated_at = now() WHERE id = p_room_id;
    END IF;
  END IF;

  -- If active game drops below 2 connected players, reset safely to lobby
  IF v_room.phase NOT IN ('lobby', 'results', 'game_over') AND v_remaining_connected < 2 THEN
    UPDATE public.rooms
    SET phase = 'lobby',
        phase_ends_at = NULL,
        updated_at = now()
    WHERE id = p_room_id;
    RETURN;
  END IF;

  -- If disconnected player was currently drawing, advance turn automatically
  IF v_room.phase = 'drawing'
     AND coalesce(array_length(v_room.turn_order, 1), 0) > v_room.current_turn_index
     AND v_room.turn_order[v_room.current_turn_index + 1] = p_target_id THEN
    PERFORM public.fa_internal_advance_turn(p_room_id);
  ELSIF v_room.phase = 'voting' THEN
    SELECT count(*)::int INTO v_voted_connected
    FROM public.players
    WHERE room_id = p_room_id AND is_connected = true AND id = ANY(v_room.voted_player_ids);

    IF v_voted_connected >= v_remaining_connected THEN
      PERFORM public.fa_internal_resolve_votes(p_room_id);
    END IF;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.fa_handle_disconnect_or_leave(uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fa_remove_player(
  p_room_id uuid,
  p_actor_id uuid,
  p_actor_token uuid,
  p_target_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor public.players;
BEGIN
  v_actor := public.fa_verify_player(p_room_id, p_actor_id, p_actor_token);
  IF p_actor_id <> p_target_id AND NOT v_actor.is_host THEN
    RAISE EXCEPTION 'FORBIDDEN: Only the host can remove another player.';
  END IF;

  PERFORM public.fa_handle_disconnect_or_leave(p_room_id, p_target_id, true);
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_report_peer_disconnect(
  p_room_id uuid,
  p_reporter_id uuid,
  p_reporter_token uuid,
  p_disconnected_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.fa_verify_player(p_room_id, p_reporter_id, p_reporter_token);
  PERFORM public.fa_handle_disconnect_or_leave(p_room_id, p_disconnected_id, false);
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_start_game(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor public.players;
  v_room public.rooms;
  v_connected int;
BEGIN
  v_actor := public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  IF NOT v_actor.is_host THEN
    RAISE EXCEPTION 'FORBIDDEN: Only the host can start the game.';
  END IF;

  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF v_room.phase <> 'lobby' THEN
    RAISE EXCEPTION 'INVALID_PHASE: Game has already started.';
  END IF;

  SELECT count(*)::int INTO v_connected FROM public.players WHERE room_id = p_room_id AND is_connected = true;
  IF v_connected < 3 THEN
    RAISE EXCEPTION 'NEED_PLAYERS: At least 3 players are needed to start FAKE ARTIST.';
  END IF;

  -- Reset match stats and old strokes/messages
  UPDATE public.players
  SET score = 0, rounds_as_fake = 0, correct_votes = 0, escaped_count = 0
  WHERE room_id = p_room_id;

  DELETE FROM public.strokes WHERE room_id = p_room_id;
  DELETE FROM public.chat_messages WHERE room_id = p_room_id;
  DELETE FROM public.round_secrets WHERE room_id = p_room_id;
  DELETE FROM public.round_votes WHERE room_id = p_room_id;
  UPDATE public.room_internal_state SET last_fake_artist_id = NULL, used_words = '{}' WHERE room_id = p_room_id;

  PERFORM public.fa_internal_start_round(p_room_id, 1);
  RETURN jsonb_build_object('ok', true, 'serverNow', now());
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_get_my_role(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
  v_secret public.round_secrets;
  v_is_fake boolean;
BEGIN
  PERFORM public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id;
  SELECT * INTO v_secret FROM public.round_secrets
  WHERE room_id = p_room_id AND round_number = v_room.current_round;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'roundNumber', v_room.current_round,
      'category', v_room.active_category,
      'isFakeArtist', false,
      'secretWord', NULL
    );
  END IF;

  v_is_fake := (v_secret.fake_artist_player_id = p_player_id);

  RETURN jsonb_build_object(
    'roundNumber', v_secret.round_number,
    'category', v_secret.category,
    'isFakeArtist', v_is_fake,
    'secretWord', CASE WHEN v_is_fake THEN NULL ELSE v_secret.secret_word END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_ack_role_reveal(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
  v_ready uuid[];
  v_expected int;
BEGIN
  PERFORM public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF v_room.phase <> 'role_reveal' THEN
    RETURN jsonb_build_object('ok', true);
  END IF;

  IF NOT (p_player_id = ANY(v_room.ready_for_draw_ids)) THEN
    v_ready := array_append(v_room.ready_for_draw_ids, p_player_id);
  ELSE
    v_ready := v_room.ready_for_draw_ids;
  END IF;

  SELECT count(*)::int INTO v_expected
  FROM public.players
  WHERE room_id = p_room_id AND is_connected = true AND id = ANY(v_room.turn_order);

  IF coalesce(array_length(v_ready, 1), 0) >= v_expected THEN
    UPDATE public.rooms
    SET phase = 'drawing',
        ready_for_draw_ids = v_ready,
        current_turn_index = 0,
        phase_started_at = now(),
        phase_ends_at = now() + make_interval(secs => v_room.turn_duration_sec),
        updated_at = now()
    WHERE id = p_room_id;
  ELSE
    UPDATE public.rooms
    SET ready_for_draw_ids = v_ready,
        updated_at = now()
    WHERE id = p_room_id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'serverNow', now());
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_submit_stroke(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid,
  p_tool text,
  p_color text,
  p_size numeric,
  p_points jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
  v_stroke_id uuid;
BEGIN
  PERFORM public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id;

  IF v_room.phase <> 'drawing' THEN
    RAISE EXCEPTION 'NOT_DRAWING_PHASE: Drawing is currently locked.';
  END IF;

  IF coalesce(array_length(v_room.turn_order, 1), 0) <= v_room.current_turn_index
     OR v_room.turn_order[v_room.current_turn_index + 1] <> p_player_id THEN
    RAISE EXCEPTION 'OUT_OF_TURN: You can only draw during your own turn.';
  END IF;

  IF jsonb_typeof(p_points) <> 'array' OR jsonb_array_length(p_points) = 0 THEN
    RAISE EXCEPTION 'INVALID_STROKE: Stroke must contain at least one point.';
  END IF;

  INSERT INTO public.strokes (
    room_id, round_number, player_id, turn_index, tool, color, size, points
  ) VALUES (
    p_room_id,
    v_room.current_round,
    p_player_id,
    v_room.current_turn_index,
    CASE WHEN p_tool = 'eraser' THEN 'eraser' ELSE 'pencil' END,
    left(coalesce(p_color, '#FFFFFF'), 24),
    least(greatest(coalesce(p_size, 6), 1), 48),
    p_points
  ) RETURNING id INTO v_stroke_id;

  RETURN jsonb_build_object('strokeId', v_stroke_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_undo_stroke(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
  v_last_id uuid;
BEGIN
  PERFORM public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id;

  IF v_room.phase <> 'drawing' OR v_room.turn_order[v_room.current_turn_index + 1] <> p_player_id THEN
    RAISE EXCEPTION 'OUT_OF_TURN: You can only undo during your own turn.';
  END IF;

  SELECT id INTO v_last_id
  FROM public.strokes
  WHERE room_id = p_room_id
    AND round_number = v_room.current_round
    AND player_id = p_player_id
    AND turn_index = v_room.current_turn_index
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_last_id IS NOT NULL THEN
    DELETE FROM public.strokes WHERE id = v_last_id;
  END IF;

  RETURN jsonb_build_object('deletedId', v_last_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_clear_turn_strokes(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
BEGIN
  PERFORM public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id;

  IF v_room.phase <> 'drawing' OR v_room.turn_order[v_room.current_turn_index + 1] <> p_player_id THEN
    RAISE EXCEPTION 'OUT_OF_TURN: You can only clear your own current turn strokes.';
  END IF;

  DELETE FROM public.strokes
  WHERE room_id = p_room_id
    AND round_number = v_room.current_round
    AND player_id = p_player_id
    AND turn_index = v_room.current_turn_index;

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_finish_turn(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
BEGIN
  PERFORM public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;

  IF v_room.phase = 'drawing'
     AND coalesce(array_length(v_room.turn_order, 1), 0) > v_room.current_turn_index
     AND v_room.turn_order[v_room.current_turn_index + 1] = p_player_id THEN
    PERFORM public.fa_internal_advance_turn(p_room_id);
  END IF;

  RETURN jsonb_build_object('ok', true, 'serverNow', now());
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_send_chat(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid,
  p_text text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_player public.players;
  v_room public.rooms;
  v_clean text := left(trim(regexp_replace(coalesce(p_text, ''), '[<>]', '', 'g')), 180);
BEGIN
  v_player := public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  IF char_length(v_clean) = 0 THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id;

  INSERT INTO public.chat_messages (room_id, round_number, player_id, nickname, text)
  VALUES (p_room_id, v_room.current_round, v_player.id, v_player.nickname, v_clean);

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_cast_vote(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid,
  p_accused_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
  v_new_voted uuid[];
  v_connected_count int;
  v_voted_connected int;
BEGIN
  PERFORM public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;

  IF v_room.phase <> 'voting' THEN
    RAISE EXCEPTION 'NOT_VOTING_PHASE: Voting is currently closed.';
  END IF;

  IF p_player_id = p_accused_id THEN
    RAISE EXCEPTION 'SELF_VOTE_FORBIDDEN: You cannot vote for yourself.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.players WHERE id = p_accused_id AND room_id = p_room_id) THEN
    RAISE EXCEPTION 'INVALID_TARGET: Selected player is not in this room.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.round_votes
    WHERE room_id = p_room_id AND round_number = v_room.current_round AND voter_id = p_player_id
  ) THEN
    RAISE EXCEPTION 'ALREADY_VOTED: Your vote is already locked in.';
  END IF;

  INSERT INTO public.round_votes (room_id, round_number, voter_id, accused_id)
  VALUES (p_room_id, v_room.current_round, p_player_id, p_accused_id);

  v_new_voted := array_append(v_room.voted_player_ids, p_player_id);

  UPDATE public.rooms
  SET voted_player_ids = v_new_voted,
      updated_at = now()
  WHERE id = p_room_id;

  SELECT count(*)::int INTO v_connected_count
  FROM public.players WHERE room_id = p_room_id AND is_connected = true;

  SELECT count(*)::int INTO v_voted_connected
  FROM public.players WHERE room_id = p_room_id AND is_connected = true AND id = ANY(v_new_voted);

  IF v_voted_connected >= v_connected_count THEN
    PERFORM public.fa_internal_resolve_votes(p_room_id);
  END IF;

  RETURN jsonb_build_object('ok', true, 'serverNow', now());
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_submit_fake_guess(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid,
  p_guess text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
  v_secret public.round_secrets;
  v_clean_guess text := left(trim(coalesce(p_guess, '')), 60);
  v_correct boolean;
BEGIN
  PERFORM public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;

  IF v_room.phase <> 'fake_guess' THEN
    RAISE EXCEPTION 'INVALID_PHASE: Final guess is not active.';
  END IF;

  SELECT * INTO v_secret FROM public.round_secrets
  WHERE room_id = p_room_id AND round_number = v_room.current_round;

  IF v_secret.fake_artist_player_id <> p_player_id THEN
    RAISE EXCEPTION 'FORBIDDEN: Only the caught Fake Artist may guess the secret word.';
  END IF;

  v_correct := (
    char_length(public.fa_normalize_word(v_clean_guess)) > 0
    AND public.fa_normalize_word(v_clean_guess) = public.fa_normalize_word(v_secret.secret_word)
  );

  PERFORM public.fa_internal_finalize_round(p_room_id, v_clean_guess, v_correct);
  RETURN jsonb_build_object('ok', true, 'correct', v_correct);
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_sync_timer(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.rooms;
BEGIN
  PERFORM public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;

  IF v_room.phase_ends_at IS NULL OR now() < (v_room.phase_ends_at - interval '250 milliseconds') THEN
    RETURN jsonb_build_object('advanced', false, 'serverNow', now());
  END IF;

  IF v_room.phase = 'role_reveal' THEN
    UPDATE public.rooms
    SET phase = 'drawing',
        current_turn_index = 0,
        phase_started_at = now(),
        phase_ends_at = now() + make_interval(secs => v_room.turn_duration_sec),
        updated_at = now()
    WHERE id = p_room_id;
  ELSIF v_room.phase = 'drawing' THEN
    PERFORM public.fa_internal_advance_turn(p_room_id);
  ELSIF v_room.phase = 'voting' THEN
    PERFORM public.fa_internal_resolve_votes(p_room_id);
  ELSIF v_room.phase = 'fake_guess' THEN
    PERFORM public.fa_internal_finalize_round(p_room_id, NULL, false);
  END IF;

  RETURN jsonb_build_object('advanced', true, 'serverNow', now());
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_next_round(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor public.players;
  v_room public.rooms;
BEGIN
  v_actor := public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  IF NOT v_actor.is_host THEN
    RAISE EXCEPTION 'FORBIDDEN: Only the host can advance to the next round.';
  END IF;

  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF v_room.phase <> 'results' THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  IF v_room.current_round >= v_room.total_rounds THEN
    UPDATE public.rooms
    SET phase = 'game_over',
        phase_started_at = now(),
        phase_ends_at = NULL,
        updated_at = now()
    WHERE id = p_room_id;
  ELSE
    PERFORM public.fa_internal_start_round(p_room_id, v_room.current_round + 1);
  END IF;

  RETURN jsonb_build_object('ok', true, 'serverNow', now());
END;
$$;

CREATE OR REPLACE FUNCTION public.fa_return_to_lobby(
  p_room_id uuid,
  p_player_id uuid,
  p_player_token uuid,
  p_play_again boolean DEFAULT false
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor public.players;
  v_connected int;
BEGIN
  v_actor := public.fa_verify_player(p_room_id, p_player_id, p_player_token);
  IF NOT v_actor.is_host THEN
    RAISE EXCEPTION 'FORBIDDEN: Only the host can restart or return to lobby.';
  END IF;

  SELECT count(*)::int INTO v_connected FROM public.players WHERE room_id = p_room_id AND is_connected = true;

  UPDATE public.players
  SET score = 0,
      rounds_as_fake = 0,
      correct_votes = 0,
      escaped_count = 0,
      is_ready = CASE WHEN is_host THEN true ELSE true END
  WHERE room_id = p_room_id;

  DELETE FROM public.strokes WHERE room_id = p_room_id;
  DELETE FROM public.chat_messages WHERE room_id = p_room_id;
  DELETE FROM public.round_secrets WHERE room_id = p_room_id;
  DELETE FROM public.round_votes WHERE room_id = p_room_id;
  UPDATE public.room_internal_state SET last_fake_artist_id = NULL, used_words = '{}' WHERE room_id = p_room_id;

  IF p_play_again AND v_connected >= 3 THEN
    PERFORM public.fa_internal_start_round(p_room_id, 1);
  ELSE
    UPDATE public.rooms
    SET phase = 'lobby',
        current_round = 0,
        active_category = NULL,
        turn_order = '{}',
        current_turn_index = 0,
        ready_for_draw_ids = '{}',
        voted_player_ids = '{}',
        phase_ends_at = NULL,
        caught_fake_artist = NULL,
        accused_player_id = NULL,
        fake_artist_guess = NULL,
        fake_artist_guessed_correctly = NULL,
        revealed_fake_artist_id = NULL,
        revealed_word = NULL,
        round_votes_reveal = NULL,
        round_score_deltas = NULL,
        updated_at = now()
    WHERE id = p_room_id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'serverNow', now());
END;
$$;

-- Grant execute permissions on public RPC endpoints
GRANT EXECUTE ON FUNCTION public.fa_create_room(text, text, int, int, int, int, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_join_room(text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_reconnect_player(uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_update_settings(uuid, uuid, uuid, int, int, int, int, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_toggle_ready(uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_remove_player(uuid, uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_report_peer_disconnect(uuid, uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_start_game(uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_get_my_role(uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_ack_role_reveal(uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_submit_stroke(uuid, uuid, uuid, text, text, numeric, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_undo_stroke(uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_clear_turn_strokes(uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_finish_turn(uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_send_chat(uuid, uuid, uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_cast_vote(uuid, uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_submit_fake_guess(uuid, uuid, uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_sync_timer(uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_next_round(uuid, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fa_return_to_lobby(uuid, uuid, uuid, boolean) TO anon, authenticated;
