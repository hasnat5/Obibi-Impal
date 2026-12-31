-- Migration: Fix get_user_medication_stats timezone issue
-- Problem: CURRENT_DATE menggunakan UTC, bukan timezone lokal (WIB)
-- Solution: Gunakan CURRENT_DATE di timezone Asia/Jakarta

CREATE OR REPLACE FUNCTION get_user_medication_stats(target_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
  result jsonb;
  local_date date;
BEGIN
  -- Get current date in Asia/Jakarta timezone
  local_date := (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date;
  
  SELECT jsonb_build_object(
    'total_medications', COUNT(DISTINCT m.id),
    'active_schedules', COUNT(DISTINCT ms.id),
    
    -- Today's stats (using local date)
    'today_reminders', COUNT(DISTINCT r.id) FILTER (WHERE r.scheduled_date = local_date),
    'taken_today', COUNT(DISTINCT r.id) FILTER (WHERE r.scheduled_date = local_date AND r.status = 'taken'),
    'skipped_today', COUNT(DISTINCT r.id) FILTER (WHERE r.scheduled_date = local_date AND r.status = 'skipped'),
    'missed_today', COUNT(DISTINCT r.id) FILTER (WHERE r.scheduled_date = local_date AND r.status = 'missed'),
    'pending_today', COUNT(DISTINCT r.id) FILTER (WHERE r.scheduled_date = local_date AND r.status = 'pending'),
    
    -- 7-day adherence rate (from local date)
    'adherence_rate_7days', 
      CASE 
        WHEN COUNT(r.id) FILTER (
          WHERE r.scheduled_date >= local_date - 7 
          AND r.status IN ('taken', 'missed', 'skipped')
        ) > 0
        THEN ROUND(
          COUNT(r.id) FILTER (
            WHERE r.scheduled_date >= local_date - 7 
            AND r.status = 'taken'
          )::numeric / 
          COUNT(r.id) FILTER (
            WHERE r.scheduled_date >= local_date - 7 
            AND r.status IN ('taken', 'missed', 'skipped')
          )::numeric * 100,
          2
        )
        ELSE 0
      END,
    
    -- 30-day adherence rate (from local date)
    'adherence_rate_30days',
      CASE 
        WHEN COUNT(r.id) FILTER (
          WHERE r.scheduled_date >= local_date - 30 
          AND r.status IN ('taken', 'missed', 'skipped')
        ) > 0
        THEN ROUND(
          COUNT(r.id) FILTER (
            WHERE r.scheduled_date >= local_date - 30 
            AND r.status = 'taken'
          )::numeric / 
          COUNT(r.id) FILTER (
            WHERE r.scheduled_date >= local_date - 30 
            AND r.status IN ('taken', 'missed', 'skipped')
          )::numeric * 100,
          2
        )
        ELSE 0
      END,
      
    -- Total stats for all time
    'total_taken', COUNT(r.id) FILTER (WHERE r.status = 'taken'),
    'total_skipped', COUNT(r.id) FILTER (WHERE r.status = 'skipped'),
    'total_missed', COUNT(r.id) FILTER (WHERE r.status = 'missed'),
    'total_reminders', COUNT(r.id) FILTER (WHERE r.status IN ('taken', 'missed', 'skipped'))
    
  ) INTO result
  FROM medications m
  LEFT JOIN medication_schedules ms ON ms.medication_id = m.id AND ms.is_active = true
  LEFT JOIN reminders r ON r.medication_id = m.id
  WHERE m.user_id = target_user_id;
  
  RETURN result;
END;
$$;

COMMENT ON FUNCTION get_user_medication_stats IS 
'Get user medication statistics with proper timezone handling (Asia/Jakarta).
Returns JSON with counts for today, adherence rates, and totals.';

-- Test query
-- SELECT get_user_medication_stats('your-user-id-here');
