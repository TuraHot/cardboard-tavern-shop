-- ============================================================
-- 004: User Profiles, Player Self-Registration & Match Confirmation
-- Run after 003_triggers_and_rpcs.sql
-- ============================================================

-- 1. User Profiles Table (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower
  ON public.profiles (LOWER(username));

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users and admins read profiles" ON public.profiles;
CREATE POLICY "Users and admins read profiles" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users and admins insert profiles" ON public.profiles;
CREATE POLICY "Users and admins insert profiles" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users and admins update profiles" ON public.profiles;
CREATE POLICY "Users and admins update profiles" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "SuperAdmin delete profiles" ON public.profiles;
CREATE POLICY "SuperAdmin delete profiles" ON public.profiles
  FOR DELETE USING (public.is_super_admin());

-- Auto-create profile when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_base TEXT;
  v_candidate TEXT;
  v_suffix TEXT;
BEGIN
  v_base := NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'username'), '');
  IF v_base IS NULL THEN
    v_base := COALESCE(NULLIF(SPLIT_PART(NEW.email, '@', 1), ''), 'player');
  END IF;

  v_candidate := LEFT(v_base, 30);
  IF EXISTS (SELECT 1 FROM public.profiles WHERE LOWER(username) = LOWER(v_candidate)) THEN
    v_suffix := '_' || LEFT(REPLACE(NEW.id::TEXT, '-', ''), 4);
    v_candidate := LEFT(v_base, 25) || v_suffix;
  END IF;

  INSERT INTO public.profiles (id, username, phone)
  VALUES (
    NEW.id,
    v_candidate,
    NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'phone'), '')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Backfill profiles for any existing auth.users rows
INSERT INTO public.profiles (id, username)
SELECT
  u.id,
  CASE
    WHEN EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE LOWER(p.username) = LOWER(COALESCE(NULLIF(BTRIM(u.raw_user_meta_data ->> 'username'), ''), SPLIT_PART(u.email, '@', 1), 'user'))
    )
    THEN LEFT(COALESCE(NULLIF(BTRIM(u.raw_user_meta_data ->> 'username'), ''), SPLIT_PART(u.email, '@', 1), 'user'), 25) || '_' || LEFT(REPLACE(u.id::TEXT, '-', ''), 4)
    ELSE LEFT(COALESCE(NULLIF(BTRIM(u.raw_user_meta_data ->> 'username'), ''), SPLIT_PART(u.email, '@', 1), 'user'), 30)
  END
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
ON CONFLICT (id) DO NOTHING;

-- 2. Extend players table for member registration & admin approval
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS registration_status TEXT NOT NULL DEFAULT 'approved';

ALTER TABLE public.players
  ALTER COLUMN lucky_draw_number DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_players_registration_status') THEN
    ALTER TABLE public.players
      ADD CONSTRAINT chk_players_registration_status
      CHECK (registration_status IN ('pending', 'approved'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_players_unique_tournament_user
  ON public.players (tournament_id, user_id)
  WHERE user_id IS NOT NULL;

-- Update max_players trigger: count approved players only, keep pending lucky_draw_number NULL
CREATE OR REPLACE FUNCTION public.check_max_players_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_approved_count INT;
  v_max_players INT;
  v_status TEXT;
  v_max_lucky INT;
BEGIN
  SELECT max_players, status
  INTO v_max_players, v_status
  FROM public.tournaments
  WHERE id = NEW.tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tournament not found';
  END IF;

  IF v_status != 'registering' THEN
    RAISE EXCEPTION 'ไม่สามารถเพิ่มผู้เล่นได้เนื่องจากการแข่งขันอยู่ในสถานะ %', v_status;
  END IF;

  SELECT COUNT(*), coalesce(MAX(lucky_draw_number), 0)
  INTO v_approved_count, v_max_lucky
  FROM public.players
  WHERE tournament_id = NEW.tournament_id
    AND registration_status = 'approved';

  IF v_approved_count >= coalesce(v_max_players, 20) THEN
    RAISE EXCEPTION 'ไม่สามารถเพิ่มผู้เล่นได้: จำนวนผู้เล่นครบกำหนดสูงสุดแล้ว (% คน)', v_max_players;
  END IF;

  IF COALESCE(NEW.registration_status, 'approved') = 'pending' THEN
    NEW.registration_status := 'pending';
    NEW.lucky_draw_number := NULL;
    RETURN NEW;
  END IF;

  NEW.registration_status := 'approved';
  IF NEW.lucky_draw_number IS NULL
     OR NEW.lucky_draw_number <= 0
     OR EXISTS (
       SELECT 1 FROM public.players
       WHERE tournament_id = NEW.tournament_id
         AND lucky_draw_number = NEW.lucky_draw_number
     ) THEN
    NEW.lucky_draw_number := v_max_lucky + 1;
  END IF;

  RETURN NEW;
END;
$$;

-- 3. Extend matches table for winner-reports / loser-confirms workflow
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS reported_winner_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reported_is_double_loss BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS reported_by UUID,
  ADD COLUMN IF NOT EXISTS reported_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS confirmation_status TEXT NOT NULL DEFAULT 'none';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_matches_confirmation_status') THEN
    ALTER TABLE public.matches
      ADD CONSTRAINT chk_matches_confirmation_status
      CHECK (confirmation_status IN ('none', 'pending_confirmation', 'confirmed', 'disputed', 'auto_confirmed'));
  END IF;
END $$;

-- Ensure admin past-round edits also reset confirmation state cleanly
CREATE OR REPLACE FUNCTION public.edit_past_round_and_rollback(
  p_tournament_id UUID,
  p_match_id UUID,
  p_winner_id UUID,
  p_is_double_loss BOOLEAN
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status TEXT;
  v_round_duration INT;
  v_edited_round INT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin role required';
  END IF;

  SELECT status, round_duration_minutes
  INTO v_status, v_round_duration
  FROM public.tournaments
  WHERE id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tournament not found';
  END IF;

  IF v_status = 'completed' THEN
    RAISE EXCEPTION 'ไม่สามารถแก้ไขผลการแข่งขันได้เนื่องจากการแข่งขันจบลงแล้ว';
  END IF;

  SELECT round_number
  INTO v_edited_round
  FROM public.matches
  WHERE id = p_match_id
    AND tournament_id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found in this tournament';
  END IF;

  UPDATE public.matches
  SET winner_id = p_winner_id,
      is_double_loss = coalesce(p_is_double_loss, FALSE),
      status = 'completed',
      confirmation_status = 'confirmed',
      reported_winner_id = p_winner_id,
      reported_is_double_loss = coalesce(p_is_double_loss, FALSE)
  WHERE id = p_match_id
    AND tournament_id = p_tournament_id;

  DELETE FROM public.matches
  WHERE tournament_id = p_tournament_id
    AND round_number > v_edited_round;

  UPDATE public.players p
  SET has_received_bye = EXISTS (
    SELECT 1
    FROM public.matches m
    WHERE m.tournament_id = p_tournament_id
      AND m.player1_id = p.id
      AND (m.is_bye = TRUE OR m.player2_id IS NULL)
  )
  WHERE p.tournament_id = p_tournament_id;

  UPDATE public.tournaments
  SET status = 'ongoing',
      current_round = v_edited_round,
      timer_ends_at = NULL,
      timer_paused_remaining_seconds = v_round_duration * 60
  WHERE id = p_tournament_id;

  RETURN v_edited_round;
END;
$$;

-- 4. Player Self-Registration & Admin Approval RPCs
CREATE OR REPLACE FUNCTION public.register_for_tournament(
  p_tournament_id UUID,
  p_name TEXT,
  p_nation TEXT,
  p_deck_boss TEXT DEFAULT NULL,
  p_nation_id UUID DEFAULT NULL,
  p_boss_id UUID DEFAULT NULL
)
RETURNS public.players
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_email_confirmed TIMESTAMPTZ;
  v_status TEXT;
  v_max_players INT;
  v_approved_count INT;
  v_clean_name TEXT;
  v_inserted public.players;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบก่อนสมัครแข่งขัน';
  END IF;

  SELECT email_confirmed_at
  INTO v_email_confirmed
  FROM auth.users
  WHERE id = v_user_id;

  IF v_email_confirmed IS NULL THEN
    RAISE EXCEPTION 'กรุณายืนยันอีเมลก่อนสมัครเข้าแข่งขัน';
  END IF;

  v_clean_name := BTRIM(COALESCE(p_name, ''));
  IF v_clean_name = '' THEN
    RAISE EXCEPTION 'กรุณาระบุชื่อที่ใช้แข่งขัน';
  END IF;

  SELECT status, max_players
  INTO v_status, v_max_players
  FROM public.tournaments
  WHERE id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบรายการแข่งขัน';
  END IF;

  IF v_status != 'registering' THEN
    RAISE EXCEPTION 'รายการนี้ปิดรับสมัครแล้ว';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.players
    WHERE tournament_id = p_tournament_id
      AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'คุณได้สมัครเข้าร่วมรายการนี้แล้ว';
  END IF;

  SELECT COUNT(*)
  INTO v_approved_count
  FROM public.players
  WHERE tournament_id = p_tournament_id
    AND registration_status = 'approved';

  IF v_approved_count >= coalesce(v_max_players, 20) THEN
    RAISE EXCEPTION 'ผู้เล่นเต็มจำนวนที่รับแล้ว (% คน)', v_max_players;
  END IF;

  INSERT INTO public.players (
    tournament_id,
    user_id,
    name,
    nation,
    deck_boss,
    nation_id,
    boss_id,
    lucky_draw_number,
    registration_status,
    is_dropped,
    has_received_bye
  )
  VALUES (
    p_tournament_id,
    v_user_id,
    v_clean_name,
    COALESCE(p_nation, ''),
    NULLIF(BTRIM(COALESCE(p_deck_boss, '')), ''),
    p_nation_id,
    p_boss_id,
    NULL,
    'pending',
    FALSE,
    FALSE
  )
  RETURNING * INTO v_inserted;

  RETURN v_inserted;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_my_registration(
  p_tournament_id UUID,
  p_name TEXT,
  p_nation TEXT,
  p_deck_boss TEXT DEFAULT NULL,
  p_nation_id UUID DEFAULT NULL,
  p_boss_id UUID DEFAULT NULL
)
RETURNS public.players
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_status TEXT;
  v_reg_status TEXT;
  v_clean_name TEXT;
  v_updated public.players;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบก่อนแก้ไขข้อมูล';
  END IF;

  v_clean_name := BTRIM(COALESCE(p_name, ''));
  IF v_clean_name = '' THEN
    RAISE EXCEPTION 'กรุณาระบุชื่อที่ใช้แข่งขัน';
  END IF;

  SELECT status
  INTO v_status
  FROM public.tournaments
  WHERE id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบรายการแข่งขัน';
  END IF;

  IF v_status != 'registering' THEN
    RAISE EXCEPTION 'ไม่สามารถแก้ไขข้อมูลหลังเริ่มการแข่งขันได้';
  END IF;

  SELECT registration_status
  INTO v_reg_status
  FROM public.players
  WHERE tournament_id = p_tournament_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบข้อมูลการสมัครของคุณในรายการนี้';
  END IF;

  IF v_reg_status != 'pending' THEN
    RAISE EXCEPTION 'แอดมินอนุมัติการสมัครของคุณแล้ว ไม่สามารถแก้ไขชื่อ ประเทศ หรือแวนการ์ดหลักเองได้ กรุณาแจ้งแอดมิน';
  END IF;

  UPDATE public.players
  SET name = v_clean_name,
      nation = COALESCE(p_nation, ''),
      deck_boss = NULLIF(BTRIM(COALESCE(p_deck_boss, '')), ''),
      nation_id = p_nation_id,
      boss_id = p_boss_id
  WHERE tournament_id = p_tournament_id
    AND user_id = v_user_id
    AND registration_status = 'pending'
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.withdraw_from_tournament(
  p_tournament_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_status TEXT;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบ';
  END IF;

  SELECT status
  INTO v_status
  FROM public.tournaments
  WHERE id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบรายการแข่งขัน';
  END IF;

  IF v_status != 'registering' THEN
    RAISE EXCEPTION 'ไม่สามารถถอนตัวหลังเริ่มการแข่งขันได้ กรุณาแจ้งแอดมินเพื่อ Drop';
  END IF;

  DELETE FROM public.players
  WHERE tournament_id = p_tournament_id
    AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบข้อมูลการสมัครของคุณ';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_player_registration(
  p_player_id UUID
)
RETURNS public.players
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_player public.players;
  v_status TEXT;
  v_max_players INT;
  v_approved_count INT;
  v_max_lucky INT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin role required';
  END IF;

  SELECT *
  INTO v_player
  FROM public.players
  WHERE id = p_player_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบข้อมูลผู้สมัคร';
  END IF;

  IF v_player.registration_status = 'approved' THEN
    RETURN v_player;
  END IF;

  SELECT status, max_players
  INTO v_status, v_max_players
  FROM public.tournaments
  WHERE id = v_player.tournament_id
  FOR UPDATE;

  IF v_status != 'registering' THEN
    RAISE EXCEPTION 'สามารถอนุมัติผู้เล่นได้เฉพาะช่วงเปิดรับสมัครเท่านั้น';
  END IF;

  SELECT COUNT(*), coalesce(MAX(lucky_draw_number), 0)
  INTO v_approved_count, v_max_lucky
  FROM public.players
  WHERE tournament_id = v_player.tournament_id
    AND registration_status = 'approved';

  IF v_approved_count >= coalesce(v_max_players, 20) THEN
    RAISE EXCEPTION 'ผู้เล่นที่อนุมัติเต็มจำนวนสูงสุดแล้ว (% คน)', v_max_players;
  END IF;

  UPDATE public.players
  SET registration_status = 'approved',
      lucky_draw_number = v_max_lucky + 1
  WHERE id = p_player_id
  RETURNING * INTO v_player;

  RETURN v_player;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_player_registration(
  p_player_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin role required';
  END IF;

  DELETE FROM public.players
  WHERE id = p_player_id
    AND registration_status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบคำขอสมัครที่รออนุมัติ';
  END IF;
END;
$$;

-- 5. Player Match Result Reporting & Confirmation RPCs
CREATE OR REPLACE FUNCTION public.report_match_result(
  p_match_id UUID,
  p_is_double_loss BOOLEAN DEFAULT FALSE
)
RETURNS public.matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_email_confirmed TIMESTAMPTZ;
  v_match public.matches;
  v_tournament_status TEXT;
  v_current_round INT;
  v_p1_user UUID;
  v_p2_user UUID;
  v_caller_player_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบก่อนส่งผลการแข่งขัน';
  END IF;

  SELECT email_confirmed_at
  INTO v_email_confirmed
  FROM auth.users
  WHERE id = v_user_id;

  IF v_email_confirmed IS NULL THEN
    RAISE EXCEPTION 'กรุณายืนยันอีเมลก่อนส่งผลการแข่งขัน';
  END IF;

  SELECT *
  INTO v_match
  FROM public.matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบข้อมูลแมตช์';
  END IF;

  SELECT status, current_round
  INTO v_tournament_status, v_current_round
  FROM public.tournaments
  WHERE id = v_match.tournament_id
  FOR UPDATE;

  IF v_tournament_status != 'ongoing' OR v_match.round_number != v_current_round THEN
    RAISE EXCEPTION 'สามารถส่งผลได้เฉพาะรอบที่กำลังแข่งขันอยู่เท่านั้น';
  END IF;

  IF v_match.is_bye OR v_match.player2_id IS NULL THEN
    RAISE EXCEPTION 'แมตช์ BYE ไม่ต้องส่งผล';
  END IF;

  IF v_match.status != 'pending' THEN
    RAISE EXCEPTION 'โต๊ะนี้บันทึกผลการแข่งขันเสร็จสิ้นแล้ว';
  END IF;

  IF v_match.confirmation_status != 'none' THEN
    RAISE EXCEPTION 'โต๊ะนี้มีการส่งผลการแข่งขันแล้ว กรุณารอการยืนยันหรือติดต่อแอดมิน';
  END IF;

  SELECT user_id INTO v_p1_user FROM public.players WHERE id = v_match.player1_id;
  SELECT user_id INTO v_p2_user FROM public.players WHERE id = v_match.player2_id;

  IF v_user_id = v_p1_user THEN
    v_caller_player_id := v_match.player1_id;
  ELSIF v_user_id = v_p2_user THEN
    v_caller_player_id := v_match.player2_id;
  ELSE
    RAISE EXCEPTION 'คุณไม่ได้เป็นผู้เล่นในโต๊ะนี้';
  END IF;

  UPDATE public.matches
  SET reported_winner_id = CASE WHEN coalesce(p_is_double_loss, FALSE) THEN NULL ELSE v_caller_player_id END,
      reported_is_double_loss = coalesce(p_is_double_loss, FALSE),
      reported_by = v_user_id,
      reported_at = NOW(),
      confirmation_status = 'pending_confirmation'
  WHERE id = p_match_id
  RETURNING * INTO v_match;

  RETURN v_match;
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_match_result(
  p_match_id UUID
)
RETURNS public.matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_match public.matches;
  v_tournament_status TEXT;
  v_current_round INT;
  v_p1_user UUID;
  v_p2_user UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบ';
  END IF;

  SELECT *
  INTO v_match
  FROM public.matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบข้อมูลแมตช์';
  END IF;

  SELECT status, current_round
  INTO v_tournament_status, v_current_round
  FROM public.tournaments
  WHERE id = v_match.tournament_id
  FOR UPDATE;

  IF v_tournament_status != 'ongoing' OR v_match.round_number != v_current_round THEN
    RAISE EXCEPTION 'สามารถยืนยันผลได้เฉพาะรอบปัจจุบันเท่านั้น';
  END IF;

  IF v_match.status != 'pending' OR v_match.confirmation_status != 'pending_confirmation' THEN
    RAISE EXCEPTION 'โต๊ะนี้ไม่ได้อยู่ในสถานะรอยืนยันผล';
  END IF;

  SELECT user_id INTO v_p1_user FROM public.players WHERE id = v_match.player1_id;
  SELECT user_id INTO v_p2_user FROM public.players WHERE id = v_match.player2_id;

  IF v_user_id IS DISTINCT FROM v_p1_user AND v_user_id IS DISTINCT FROM v_p2_user THEN
    RAISE EXCEPTION 'คุณไม่ได้เป็นผู้เล่นในโต๊ะนี้';
  END IF;

  IF v_user_id = v_match.reported_by THEN
    RAISE EXCEPTION 'ต้องให้อีกฝ่ายเป็นผู้กดยืนยันผล';
  END IF;

  UPDATE public.matches
  SET winner_id = v_match.reported_winner_id,
      is_double_loss = coalesce(v_match.reported_is_double_loss, FALSE),
      status = 'completed',
      confirmation_status = 'confirmed'
  WHERE id = p_match_id
  RETURNING * INTO v_match;

  RETURN v_match;
END;
$$;

CREATE OR REPLACE FUNCTION public.dispute_match_result(
  p_match_id UUID
)
RETURNS public.matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_match public.matches;
  v_tournament_status TEXT;
  v_current_round INT;
  v_p1_user UUID;
  v_p2_user UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบ';
  END IF;

  SELECT *
  INTO v_match
  FROM public.matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบข้อมูลแมตช์';
  END IF;

  SELECT status, current_round
  INTO v_tournament_status, v_current_round
  FROM public.tournaments
  WHERE id = v_match.tournament_id
  FOR UPDATE;

  IF v_tournament_status != 'ongoing' OR v_match.round_number != v_current_round THEN
    RAISE EXCEPTION 'สามารถโต้แย้งผลได้เฉพาะรอบปัจจุบันเท่านั้น';
  END IF;

  IF v_match.status != 'pending' OR v_match.confirmation_status != 'pending_confirmation' THEN
    RAISE EXCEPTION 'โต๊ะนี้ไม่ได้อยู่ในสถานะรอยืนยันผล';
  END IF;

  SELECT user_id INTO v_p1_user FROM public.players WHERE id = v_match.player1_id;
  SELECT user_id INTO v_p2_user FROM public.players WHERE id = v_match.player2_id;

  IF v_user_id IS DISTINCT FROM v_p1_user AND v_user_id IS DISTINCT FROM v_p2_user THEN
    RAISE EXCEPTION 'คุณไม่ได้เป็นผู้เล่นในโต๊ะนี้';
  END IF;

  IF v_user_id = v_match.reported_by THEN
    RAISE EXCEPTION 'ผู้ส่งผลไม่สามารถโต้แย้งผลของตัวเองได้ กรุณาแจ้งแอดมินหากส่งผิด';
  END IF;

  UPDATE public.matches
  SET confirmation_status = 'disputed'
  WHERE id = p_match_id
  RETURNING * INTO v_match;

  RETURN v_match;
END;
$$;

CREATE OR REPLACE FUNCTION public.auto_confirm_pending_matches(
  p_tournament_id UUID
)
RETURNS SETOF public.matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_round INT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin role required';
  END IF;

  SELECT current_round
  INTO v_current_round
  FROM public.tournaments
  WHERE id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tournament not found';
  END IF;

  RETURN QUERY
  UPDATE public.matches
  SET winner_id = reported_winner_id,
      is_double_loss = coalesce(reported_is_double_loss, FALSE),
      status = 'completed',
      confirmation_status = 'auto_confirmed'
  WHERE tournament_id = p_tournament_id
    AND round_number = v_current_round
    AND status = 'pending'
    AND confirmation_status = 'pending_confirmation'
  RETURNING *;
END;
$$;

-- Restrict RPC execution to authenticated users & service_role
REVOKE ALL ON FUNCTION public.register_for_tournament(UUID, TEXT, TEXT, TEXT, UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_for_tournament(UUID, TEXT, TEXT, TEXT, UUID, UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.update_my_registration(UUID, TEXT, TEXT, TEXT, UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_my_registration(UUID, TEXT, TEXT, TEXT, UUID, UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.withdraw_from_tournament(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.withdraw_from_tournament(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.approve_player_registration(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_player_registration(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.reject_player_registration(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_player_registration(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.report_match_result(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_match_result(UUID, BOOLEAN) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.confirm_match_result(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_match_result(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.dispute_match_result(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dispute_match_result(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.auto_confirm_pending_matches(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auto_confirm_pending_matches(UUID) TO authenticated, service_role;
