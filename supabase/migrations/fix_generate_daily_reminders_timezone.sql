-- Migration: Fix generate_daily_reminders timezone issue
-- Problem: reminder_time disimpan sebagai UTC padahal input time adalah WIB
-- Solution: Convert time dari WIB ke UTC sebelum menyimpan

-- Drop all existing versions of the function
DROP FUNCTION IF EXISTS generate_daily_reminders();
DROP FUNCTION IF EXISTS generate_daily_reminders(date);
DROP FUNCTION IF EXISTS generate_daily_reminders(text);
DROP FUNCTION IF EXISTS generate_daily_reminders(uuid, date);

-- Function untuk generate reminders (yang benar)
CREATE OR REPLACE FUNCTION generate_daily_reminders(target_date date DEFAULT CURRENT_DATE)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
  reminder_count integer := 0;
  schedule_record RECORD;
  time_slot time;
  local_datetime timestamp;
  reminder_datetime timestamptz;
BEGIN
  -- Loop through active schedules
  FOR schedule_record IN
    SELECT 
      ms.*,
      m.user_id,
      m.id as medication_id
    FROM medication_schedules ms
    JOIN medications m ON m.id = ms.medication_id
    WHERE ms.is_active = true
      AND target_date >= ms.start_date
      AND (ms.end_date IS NULL OR target_date <= ms.end_date)
  LOOP
    -- Check frequency type and generate accordingly
    IF schedule_record.frequency_type = 'daily' THEN
      -- Generate for each time slot
      FOREACH time_slot IN ARRAY schedule_record.specific_times
      LOOP
        -- Combine date + time in WIB timezone, then convert to UTC for storage
        -- Build timestamp as text first, then convert to timestamptz with timezone
        local_datetime := (target_date || ' ' || time_slot)::timestamp;
        reminder_datetime := (local_datetime AT TIME ZONE 'Asia/Jakarta');
        
        -- Insert if not exists
        INSERT INTO reminders (
          schedule_id,
          user_id,
          medication_id,
          reminder_time,
          scheduled_date,
          status
        )
        SELECT
          schedule_record.id,
          schedule_record.user_id,
          schedule_record.medication_id,
          reminder_datetime,
          target_date,
          'pending'
        WHERE NOT EXISTS (
          SELECT 1 FROM reminders
          WHERE schedule_id = schedule_record.id
            AND scheduled_date = target_date
            AND reminder_time = reminder_datetime
        );
        
        reminder_count := reminder_count + 1;
      END LOOP;
      
    ELSIF schedule_record.frequency_type = 'weekly' THEN
      -- Check if today is in days_of_week
      IF extract(dow FROM target_date)::integer = ANY(schedule_record.days_of_week) THEN
        FOREACH time_slot IN ARRAY schedule_record.specific_times
        LOOP
          -- Combine date + time in WIB timezone, then convert to UTC for storage
          local_datetime := (target_date || ' ' || time_slot)::timestamp;
          reminder_datetime := (local_datetime AT TIME ZONE 'Asia/Jakarta');
          
          INSERT INTO reminders (
            schedule_id,
            user_id,
            medication_id,
            reminder_time,
            scheduled_date,
            status
          )
          SELECT
            schedule_record.id,
            schedule_record.user_id,
            schedule_record.medication_id,
            reminder_datetime,
            target_date,
            'pending'
          WHERE NOT EXISTS (
            SELECT 1 FROM reminders
            WHERE schedule_id = schedule_record.id
              AND scheduled_date = target_date
              AND reminder_time = reminder_datetime
          );
          
          reminder_count := reminder_count + 1;
        END LOOP;
      END IF;
      
    ELSIF schedule_record.frequency_type = 'interval' THEN
      -- For interval-based schedules, generate based on interval_hours
      -- Start from first time of the day
      local_datetime := target_date + time '00:00:00';
      
      WHILE local_datetime::date = target_date LOOP
        reminder_datetime := local_datetime;
        
        INSERT INTO reminders (
          schedule_id,
          user_id,
          medication_id,
          reminder_time,
          scheduled_date,
          status
        )
        SELECT
          schedule_record.id,
          schedule_record.user_id,
          schedule_record.medication_id,
          reminder_datetime,
          target_date,
          'pending'
        WHERE NOT EXISTS (
          SELECT 1 FROM reminders
          WHERE schedule_id = schedule_record.id
            AND scheduled_date = target_date
            AND reminder_time = reminder_datetime
        );
        
        reminder_count := reminder_count + 1;
        
        -- Add interval hours
        local_datetime := local_datetime + (schedule_record.interval_hours || ' hours')::interval;
      END LOOP;
    END IF;
  END LOOP;
  
  RETURN reminder_count;
END;
$$;

-- Add comment
COMMENT ON FUNCTION generate_daily_reminders IS 
'Generate daily reminders for active medication schedules.
Converts local time (Asia/Jakarta) to UTC for proper storage.
Returns count of reminders generated.';

-- Example usage:
-- SELECT generate_daily_reminders(); -- for today
-- SELECT generate_daily_reminders('2025-11-22'); -- for specific date
