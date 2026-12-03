-- ============================================================
-- 003: Database Triggers & Admin-Guarded Transactional RPCs
-- Run after 002_rls_and_storage.sql
-- ============================================================

-- 1. Max Players & Atomic Lucky Draw Number Trigger
CREATE OR REPLACE FUNCTION public.check_max_players_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_current_count INT;
  v_max_players INT;
  v_status TEXT;
  v_max_lucky INT;
BEGIN
  SELECT max_players, status
  INTO v_max_players, v_status
  FROM tournaments
  WHERE id = NEW.tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tournament not found';
  END IF;

  IF v_status != 'registering' THEN
    RAISE EXCEPTION 'ไม่สามารถเพิ่มผู้เล่นได้เนื่องจากการแข่งขันอยู่ในสถานะ %', v_status;
  END IF;

  SELECT COUNT(*), coalesce(MAX(lucky_draw_number), 0)
  INTO v_current_count, v_max_lucky
  FROM players
  WHERE tournament_id = NEW.tournament_id;

  IF v_current_count >= coalesce(v_max_players, 20) THEN
    RAISE EXCEPTION 'ไม่สามารถเพิ่มผู้เล่นได้: จำนวนผู้เล่นครบกำหนดสูงสุดแล้ว (% คน)', v_max_players;
  END IF;

  IF NEW.lucky_draw_number IS NULL
     OR NEW.lucky_draw_number <= 0
     OR EXISTS (
       SELECT 1 FROM players
       WHERE tournament_id = NEW.tournament_id
         AND lucky_draw_number = NEW.lucky_draw_number
     ) THEN
    NEW.lucky_draw_number := v_max_lucky + 1;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_max_players ON players;
CREATE TRIGGER trg_check_max_players
  BEFORE INSERT ON players
  FOR EACH ROW
  EXECUTE FUNCTION public.check_max_players_limit();

-- 2. Drop legacy insecure 2-arg timer RPC overload
DROP FUNCTION IF EXISTS public.start_tournament_timer(UUID, INT);

-- 3. Server-Side Timer RPCs (Admin-guarded)
CREATE OR REPLACE FUNCTION public.start_tournament_timer(
  p_tournament_id UUID,
  p_seconds INT,
  p_is_prep BOOLEAN DEFAULT FALSE
)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ends_at TIMESTAMPTZ;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin role required';
  END IF;

  v_ends_at := NOW() + make_interval(secs => GREATEST(0, p_seconds));

  UPDATE tournaments
  SET timer_ends_at = v_ends_at,
      timer_paused_remaining_seconds = CASE WHEN p_is_prep THEN -1 ELSE NULL END
  WHERE id = p_tournament_id;

  RETURN v_ends_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.pause_tournament_timer(
  p_tournament_id UUID
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ends_at TIMESTAMPTZ;
  v_paused_marker INT;
  v_remaining INT;
  v_stored INT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin role required';
  END IF;

  SELECT timer_ends_at, timer_paused_remaining_seconds
  INTO v_ends_at, v_paused_marker
  FROM tournaments
  WHERE id = p_tournament_id
  FOR UPDATE;

  IF v_ends_at IS NULL THEN
    RETURN coalesce(abs(v_paused_marker), 0);
  END IF;

  v_remaining := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (v_ends_at - NOW())))::INT);
  v_stored := CASE
    WHEN v_paused_marker IS NOT NULL AND v_paused_marker < 0 THEN -v_remaining
    ELSE v_remaining
  END;

  UPDATE tournaments
  SET timer_ends_at = NULL,
      timer_paused_remaining_seconds = v_stored
  WHERE id = p_tournament_id;

  RETURN v_remaining;
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_tournament_timer(
  p_tournament_id UUID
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

  UPDATE tournaments
  SET timer_ends_at = NULL,
      timer_paused_remaining_seconds = round_duration_minutes * 60
  WHERE id = p_tournament_id;
END;
$$;

-- 4. Atomic Start Next Round RPC
CREATE OR REPLACE FUNCTION public.start_next_round(
  p_tournament_id UUID,
  p_round_number INT,
  p_matches JSONB,
  p_bye_player_id UUID DEFAULT NULL,
  p_prep_seconds INT DEFAULT 300
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status TEXT;
  v_current_round INT;
  v_max_rounds INT;
  v_existing_count INT;
  v_ends_at TIMESTAMPTZ;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin role required';
  END IF;

  SELECT status, current_round, max_rounds
  INTO v_status, v_current_round, v_max_rounds
  FROM tournaments
  WHERE id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tournament not found';
  END IF;

  IF v_status = 'completed' THEN
    RAISE EXCEPTION 'ไม่สามารถจับคู่รอบใหม่ได้เนื่องจากการแข่งขันจบลงแล้ว';
  END IF;

  IF p_round_number != v_current_round + 1 THEN
    RAISE EXCEPTION 'หมายเลขรอบไม่ถูกต้อง (รอบปัจจุบันคือ %, ร้องขอรอบ %)', v_current_round, p_round_number;
  END IF;

  IF p_round_number > v_max_rounds THEN
    RAISE EXCEPTION 'ทัวร์นาเมนต์นี้กำหนดไว้สูงสุด % รอบแล้ว', v_max_rounds;
  END IF;

  SELECT COUNT(*)
  INTO v_existing_count
  FROM matches
  WHERE tournament_id = p_tournament_id
    AND round_number = p_round_number;

  IF v_existing_count > 0 THEN
    RAISE EXCEPTION 'มีคู่แข่งขันรอบที่ % อยู่ในระบบแล้ว', p_round_number;
  END IF;

  INSERT INTO matches (
    tournament_id,
    round_number,
    table_number,
    player1_id,
    player2_id,
    winner_id,
    is_bye,
    is_double_loss,
    status
  )
  SELECT
    p_tournament_id,
    p_round_number,
    (m->>'table_number')::INT,
    (m->>'player1_id')::UUID,
    NULLIF(m->>'player2_id', '')::UUID,
    NULLIF(m->>'winner_id', '')::UUID,
    coalesce((m->>'is_bye')::BOOLEAN, FALSE),
    coalesce((m->>'is_double_loss')::BOOLEAN, FALSE),
    coalesce(m->>'status', 'pending')
  FROM jsonb_array_elements(p_matches) AS m;

  IF p_bye_player_id IS NOT NULL THEN
    UPDATE players
    SET has_received_bye = TRUE
    WHERE id = p_bye_player_id
      AND tournament_id = p_tournament_id;
  END IF;

  v_ends_at := NOW() + make_interval(secs => GREATEST(0, p_prep_seconds));

  UPDATE tournaments
  SET status = 'ongoing',
      current_round = p_round_number,
      timer_ends_at = v_ends_at,
      timer_paused_remaining_seconds = -1
  WHERE id = p_tournament_id;
END;
$$;

-- 5. Atomic Edit Past Round & Rollback RPC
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
  FROM tournaments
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
  FROM matches
  WHERE id = p_match_id
    AND tournament_id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found in this tournament';
  END IF;

  UPDATE matches
  SET winner_id = p_winner_id,
      is_double_loss = coalesce(p_is_double_loss, FALSE),
      status = 'completed'
  WHERE id = p_match_id
    AND tournament_id = p_tournament_id;

  DELETE FROM matches
  WHERE tournament_id = p_tournament_id
    AND round_number > v_edited_round;

  UPDATE players p
  SET has_received_bye = EXISTS (
    SELECT 1
    FROM matches m
    WHERE m.tournament_id = p_tournament_id
      AND m.player1_id = p.id
      AND (m.is_bye = TRUE OR m.player2_id IS NULL)
  )
  WHERE p.tournament_id = p_tournament_id;

  UPDATE tournaments
  SET status = 'ongoing',
      current_round = v_edited_round,
      timer_ends_at = NULL,
      timer_paused_remaining_seconds = v_round_duration * 60
  WHERE id = p_tournament_id;

  RETURN v_edited_round;
END;
$$;

-- 6. Atomic Reset Round 1 Back to Registration RPC
CREATE OR REPLACE FUNCTION public.reset_round_one(
  p_tournament_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin role required';
  END IF;

  SELECT status
  INTO v_status
  FROM tournaments
  WHERE id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tournament not found';
  END IF;

  IF v_status = 'completed' THEN
    RAISE EXCEPTION 'ไม่สามารถย้อนกลับการจับคู่ได้เนื่องจากการแข่งขันจบลงแล้ว';
  END IF;

  DELETE FROM matches
  WHERE tournament_id = p_tournament_id;

  UPDATE players
  SET has_received_bye = FALSE
  WHERE tournament_id = p_tournament_id;

  UPDATE tournaments
  SET status = 'registering',
      current_round = 0,
      timer_ends_at = NULL,
      timer_paused_remaining_seconds = NULL
  WHERE id = p_tournament_id;
END;
$$;

-- Restrict execution to authenticated users & service_role (blocked for anon/public)
REVOKE ALL ON FUNCTION public.start_tournament_timer(UUID, INT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_tournament_timer(UUID, INT, BOOLEAN) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.pause_tournament_timer(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pause_tournament_timer(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.reset_tournament_timer(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_tournament_timer(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.start_next_round(UUID, INT, JSONB, UUID, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_next_round(UUID, INT, JSONB, UUID, INT) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.edit_past_round_and_rollback(UUID, UUID, UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edit_past_round_and_rollback(UUID, UUID, UUID, BOOLEAN) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.reset_round_one(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_round_one(UUID) TO authenticated, service_role;

-- 7. Match Result Audit Log Table & Trigger
CREATE TABLE IF NOT EXISTS public.match_audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  match_id UUID NOT NULL,
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  round_number INT NOT NULL,
  table_number INT NOT NULL,
  old_winner_id UUID,
  new_winner_id UUID,
  old_is_double_loss BOOLEAN,
  new_is_double_loss BOOLEAN,
  old_status TEXT,
  new_status TEXT,
  changed_by UUID,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_match_audit_logs_tournament_id
  ON public.match_audit_logs(tournament_id, changed_at DESC);

ALTER TABLE public.match_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin read match_audit_logs" ON public.match_audit_logs;
CREATE POLICY "Admin read match_audit_logs" ON public.match_audit_logs
  FOR SELECT USING (public.is_admin());

CREATE OR REPLACE FUNCTION public.log_match_result_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (OLD.winner_id IS DISTINCT FROM NEW.winner_id)
     OR (OLD.is_double_loss IS DISTINCT FROM NEW.is_double_loss)
     OR (OLD.status IS DISTINCT FROM NEW.status) THEN
    INSERT INTO public.match_audit_logs (
      match_id,
      tournament_id,
      round_number,
      table_number,
      old_winner_id,
      new_winner_id,
      old_is_double_loss,
      new_is_double_loss,
      old_status,
      new_status,
      changed_by
    )
    VALUES (
      NEW.id,
      NEW.tournament_id,
      NEW.round_number,
      NEW.table_number,
      OLD.winner_id,
      NEW.winner_id,
      OLD.is_double_loss,
      NEW.is_double_loss,
      OLD.status,
      NEW.status,
      auth.uid()
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_match_result ON matches;
CREATE TRIGGER trg_audit_match_result
  AFTER UPDATE ON matches
  FOR EACH ROW
  EXECUTE FUNCTION public.log_match_result_change();

-- 8. Server Time RPC for client clock-drift compensation
CREATE OR REPLACE FUNCTION public.get_server_time()
RETURNS TIMESTAMPTZ
LANGUAGE sql
STABLE
AS $$
  SELECT NOW();
$$;

GRANT EXECUTE ON FUNCTION public.get_server_time() TO anon, authenticated, service_role;
