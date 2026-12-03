-- ============================================================
-- 001: Cardboard Tavern Tournament System - Base Schema & Realtime
-- Run in Supabase Dashboard -> SQL Editor (or Postgres CLI)
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Tournaments Table
CREATE TABLE IF NOT EXISTS tournaments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    format TEXT NOT NULL DEFAULT 'Standard TH',
    status TEXT NOT NULL DEFAULT 'registering' CHECK (status IN ('registering', 'ongoing', 'completed')),
    current_round INT NOT NULL DEFAULT 0,
    max_rounds INT NOT NULL DEFAULT 4 CHECK (max_rounds >= 1),
    round_duration_minutes INT NOT NULL DEFAULT 30 CHECK (round_duration_minutes >= 5),
    event_date TIMESTAMPTZ DEFAULT NOW(),
    entry_fee INT DEFAULT 70 CHECK (entry_fee >= 0),
    max_players INT DEFAULT 20 CHECK (max_players >= 2),
    store_name TEXT DEFAULT 'Cardboard Tavern',
    location TEXT DEFAULT 'Lotus หลักสี่ ชั้น 2 (BTS วัดพระศรี)',
    banner_url TEXT DEFAULT '/images/vanguard_banner_1.jpg',
    description TEXT,
    timer_ends_at TIMESTAMPTZ,
    timer_paused_remaining_seconds INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure columns exist on older deployments
ALTER TABLE tournaments
  ADD COLUMN IF NOT EXISTS event_date TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS entry_fee INT DEFAULT 70,
  ADD COLUMN IF NOT EXISTS max_players INT DEFAULT 20,
  ADD COLUMN IF NOT EXISTS store_name TEXT DEFAULT 'Cardboard Tavern',
  ADD COLUMN IF NOT EXISTS location TEXT DEFAULT 'Lotus หลักสี่ ชั้น 2 (BTS วัดพระศรี)',
  ADD COLUMN IF NOT EXISTS banner_url TEXT DEFAULT '/images/vanguard_banner_1.jpg',
  ADD COLUMN IF NOT EXISTS description TEXT;

-- 2. Nations Table
CREATE TABLE IF NOT EXISTS nations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name_en TEXT NOT NULL UNIQUE,
    name_th TEXT NOT NULL,
    color_code TEXT NOT NULL DEFAULT '#64748B',
    logo_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Bosses Table
CREATE TABLE IF NOT EXISTS bosses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nation_id UUID NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
    name_en TEXT NOT NULL,
    name_th TEXT,
    image_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Players Table
CREATE TABLE IF NOT EXISTS players (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    nation TEXT NOT NULL,
    deck_boss TEXT,
    nation_id UUID REFERENCES nations(id) ON DELETE SET NULL,
    boss_id UUID REFERENCES bosses(id) ON DELETE SET NULL,
    lucky_draw_number INT NOT NULL,
    is_dropped BOOLEAN NOT NULL DEFAULT FALSE,
    has_received_bye BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(tournament_id, lucky_draw_number)
);

-- 5. Matches Table
CREATE TABLE IF NOT EXISTS matches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    round_number INT NOT NULL,
    table_number INT NOT NULL,
    player1_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    player2_id UUID REFERENCES players(id) ON DELETE CASCADE, -- NULL if BYE
    winner_id UUID REFERENCES players(id) ON DELETE SET NULL,
    is_bye BOOLEAN NOT NULL DEFAULT FALSE,
    is_double_loss BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(tournament_id, round_number, table_number)
);

-- Ensure check constraints exist on older deployments
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tournaments_status') THEN
    ALTER TABLE tournaments ADD CONSTRAINT chk_tournaments_status CHECK (status IN ('registering', 'ongoing', 'completed'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tournaments_max_rounds') THEN
    ALTER TABLE tournaments ADD CONSTRAINT chk_tournaments_max_rounds CHECK (max_rounds >= 1);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tournaments_round_duration') THEN
    ALTER TABLE tournaments ADD CONSTRAINT chk_tournaments_round_duration CHECK (round_duration_minutes >= 5);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tournaments_entry_fee') THEN
    ALTER TABLE tournaments ADD CONSTRAINT chk_tournaments_entry_fee CHECK (entry_fee >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tournaments_max_players') THEN
    ALTER TABLE tournaments ADD CONSTRAINT chk_tournaments_max_players CHECK (max_players >= 2);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_matches_status') THEN
    ALTER TABLE matches ADD CONSTRAINT chk_matches_status CHECK (status IN ('pending', 'completed'));
  END IF;
END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_bosses_nation_id ON bosses(nation_id);
CREATE INDEX IF NOT EXISTS idx_players_tournament_id ON players(tournament_id);
CREATE INDEX IF NOT EXISTS idx_matches_tournament_round ON matches(tournament_id, round_number);

-- Enable Supabase Realtime
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'tournaments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE tournaments;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'players'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE players;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'matches'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE matches;
  END IF;
END $$;
