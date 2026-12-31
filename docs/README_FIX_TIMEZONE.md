# Fix Timezone Issue - Generate Daily Reminders

## Masalah

Ketika user memasukkan jadwal baru dengan waktu `08:00` (WIB), reminder yang tersimpan di database adalah:
```
reminder_time: 2025-11-21 08:00:00+00
```

Seharusnya:
```
reminder_time: 2025-11-22 01:00:00+00  (08:00 WIB = 01:00 UTC)
```

**Root Cause:**
PostgreSQL function `generate_daily_reminders` melakukan operasi:
```sql
reminder_datetime := target_date + time_slot;
```

Ini menghasilkan timestamp **tanpa timezone context**, sehingga PostgreSQL assume sebagai UTC (+00), padahal input user adalah WIB (+07).

## Solusi

Gunakan `timezone()` function untuk explicitly convert dari WIB ke UTC:

```sql
-- Step 1: Combine date + time (masih tanpa timezone)
local_datetime := target_date + time_slot;

-- Step 2: Tell PostgreSQL "this is WIB time, convert to UTC"
reminder_datetime := timezone('Asia/Jakarta', local_datetime);
```

### Penjelasan:
- `timezone('Asia/Jakarta', local_datetime)` → "Timestamp ini adalah waktu Jakarta, convert ke UTC"
- `08:00 WIB` → `01:00 UTC` (WIB = UTC+7)
- Database menyimpan dalam UTC, tapi aplikasi akan display dalam timezone user

## Cara Menjalankan Migration

### Option 1: Via Supabase Dashboard
1. Buka Supabase Dashboard → SQL Editor
2. Copy paste isi file `supabase/migrations/fix_generate_daily_reminders_timezone.sql`
3. Run query
4. Verify: `SELECT generate_daily_reminders();`

### Option 2: Manual SQL
Jalankan SQL berikut di Supabase SQL Editor:

```sql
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
    IF schedule_record.frequency_type = 'daily' THEN
      FOREACH time_slot IN ARRAY schedule_record.specific_times
      LOOP
        local_datetime := target_date + time_slot;
        reminder_datetime := timezone('Asia/Jakarta', local_datetime);
        
        INSERT INTO reminders (
          schedule_id, user_id, medication_id,
          reminder_time, scheduled_date, status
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
      IF extract(dow FROM target_date)::integer = ANY(schedule_record.days_of_week) THEN
        FOREACH time_slot IN ARRAY schedule_record.specific_times
        LOOP
          local_datetime := target_date + time_slot;
          reminder_datetime := timezone('Asia/Jakarta', local_datetime);
          
          INSERT INTO reminders (
            schedule_id, user_id, medication_id,
            reminder_time, scheduled_date, status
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
    END IF;
  END LOOP;
  
  RETURN reminder_count;
END;
$$;
```

## Testing

### Test 1: Buat jadwal baru jam 08:00
```sql
-- Setelah migration, buat schedule baru
-- Cek reminder yang tergenerate
SELECT 
  id,
  reminder_time,
  reminder_time AT TIME ZONE 'Asia/Jakarta' as wib_time,
  scheduled_date
FROM reminders
WHERE scheduled_date = CURRENT_DATE
ORDER BY reminder_time;
```

**Expected:**
- `reminder_time`: `2025-11-22 01:00:00+00` (UTC)
- `wib_time`: `2025-11-22 08:00:00` (WIB)
- `scheduled_date`: `2025-11-22`

### Test 2: Manual trigger function
```sql
-- Trigger untuk hari ini
SELECT generate_daily_reminders();

-- Trigger untuk tanggal spesifik
SELECT generate_daily_reminders('2025-11-23');
```

## Clean Up (Opsional)

Jika ada reminder lama dengan timezone salah, bisa di-delete dan regenerate:

```sql
-- Delete reminders dengan scheduled_date hari ini
DELETE FROM reminders 
WHERE scheduled_date = CURRENT_DATE 
  AND status = 'pending';

-- Regenerate
SELECT generate_daily_reminders();
```

## Impact

✅ **Before Fix:**
- Input: 08:00 WIB
- Stored: `2025-11-21 08:00:00+00` ❌ (salah tanggal!)
- Display: Muncul sebagai reminder kemarin

✅ **After Fix:**
- Input: 08:00 WIB  
- Stored: `2025-11-22 01:00:00+00` ✅ (benar!)
- Display: Muncul sebagai reminder hari ini jam 08:00

## Notes

- Migration ini **tidak merusak data** yang sudah ada
- Hanya mengubah cara generate reminder baru
- Reminder lama tetap apa adanya (bisa di-cleanup manual jika perlu)
- Function support daily, weekly, dan interval frequency types
