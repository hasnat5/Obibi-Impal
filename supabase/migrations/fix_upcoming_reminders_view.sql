-- Migration: Fix v_upcoming_reminders view to include reminders within tolerance window
-- Problem: Reminders yang baru dibuat dengan waktu sangat dekat langsung dianggap terlewat
-- Solution: Tambahkan toleransi waktu 5 menit untuk reminder yang baru saja lewat

-- Drop existing view
DROP VIEW IF EXISTS v_upcoming_reminders;

-- Recreate view with tolerance
CREATE OR REPLACE VIEW v_upcoming_reminders AS
SELECT 
    r.id,
    r.medication_id,
    r.reminder_time,
    r.status,
    r.taken_at,
    r.notes,
    m.name as medication_name,
    m.dosage,
    m.dosage_unit,
    m.instructions,
    m.color,
    NULL::text as user_name
FROM reminders r
JOIN medications m ON r.medication_id = m.id
WHERE 
    r.status = 'pending'
    AND (
        -- Kombinasi scheduled_date + reminder_time harus > sekarang dengan toleransi 5 menit
        (r.scheduled_date::timestamp + r.reminder_time::time) >= (CURRENT_TIMESTAMP - INTERVAL '5 minutes')
        AND (r.scheduled_date::timestamp + r.reminder_time::time) <= (CURRENT_TIMESTAMP + INTERVAL '24 hours')
    )
ORDER BY r.scheduled_date, r.reminder_time;

-- Explanation:
-- 1. Gabungkan scheduled_date + reminder_time untuk mendapatkan timestamp lengkap
-- 2. Bandingkan dengan CURRENT_TIMESTAMP - 5 menit untuk toleransi reminder yang baru saja dibuat
-- 3. Filter hanya reminder dalam 24 jam ke depan
-- 4. Ini mencegah reminder yang dibuat 2-3 menit sebelum waktu eksekusi langsung dianggap terlewat
-- 5. Status 'pending' memastikan hanya reminder yang belum diambil/dilewatkan

COMMENT ON VIEW v_upcoming_reminders IS 
'View untuk upcoming reminders dengan toleransi 5 menit untuk reminder yang baru saja lewat. 
Digunakan oleh notification system untuk schedule notifications.';
