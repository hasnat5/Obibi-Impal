# Database Migration - Fix Upcoming Reminders View

## Masalah
Ketika user membuat jadwal reminder dengan waktu yang sangat dekat (misalnya 2 menit lagi), reminder langsung dianggap terlewat karena view `v_upcoming_reminders` hanya mengambil reminder dengan `reminder_time > CURRENT_TIME`.

**Contoh:**
- Jam 03:31 user membuat jadwal jam 03:33
- Proses pembuatan reminder + API call + loading memakan waktu beberapa detik
- View melihat reminder dengan waktu 03:33 sudah lewat
- Reminder tidak muncul di list upcoming reminders
- Notifikasi tidak ter-schedule

## Solusi
Menambahkan toleransi waktu **5 menit** di database view agar reminder yang baru saja lewat masih termasuk dalam upcoming reminders.

## Cara Menjalankan Migration

### Option 1: Via Supabase Dashboard (Recommended)
1. Buka Supabase Dashboard
2. Pilih project Anda
3. Buka **SQL Editor**
4. Copy paste isi file `supabase/migrations/fix_upcoming_reminders_view.sql`
5. Run query
6. Verify dengan query: `SELECT * FROM v_upcoming_reminders LIMIT 10;`

### Option 2: Via Supabase CLI
```bash
# Install Supabase CLI jika belum
npm install -g supabase

# Login ke Supabase
supabase login

# Link project
supabase link --project-ref <your-project-ref>

# Run migration
supabase db push

# Atau run file specific
psql <your-database-url> -f supabase/migrations/fix_upcoming_reminders_view.sql
```

### Option 3: Manual SQL
Jika tidak bisa akses CLI, jalankan SQL ini di Supabase SQL Editor:

```sql
-- Drop existing view
DROP VIEW IF EXISTS v_upcoming_reminders;

-- Recreate with tolerance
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
        (r.scheduled_date = CURRENT_DATE AND r.reminder_time > CURRENT_TIME - INTERVAL '5 minutes')
        OR (r.scheduled_date = CURRENT_DATE + INTERVAL '1 day' AND r.reminder_time < CURRENT_TIME)
        OR (r.scheduled_date > CURRENT_DATE AND r.scheduled_date <= CURRENT_DATE + INTERVAL '1 day')
    )
ORDER BY r.scheduled_date, r.reminder_time;
```

## Testing

Setelah migration:

1. **Test Case 1: Reminder Baru (Waktu Dekat)**
   - Buat reminder 2-3 menit dari sekarang
   - Cek: `SELECT * FROM v_upcoming_reminders WHERE medication_name = 'TestMed';`
   - Expected: Reminder muncul di list

2. **Test Case 2: Reminder Sudah Lewat 3 Menit**
   - Buat reminder dengan waktu 3 menit yang lalu (manual insert untuk testing)
   - Expected: Masih muncul di upcoming (dalam toleransi 5 menit)

3. **Test Case 3: Reminder Sudah Lewat 10 Menit**
   - Buat reminder dengan waktu 10 menit yang lalu
   - Expected: Tidak muncul di upcoming (lebih dari toleransi)

## Perubahan

### Sebelum:
```sql
WHERE r.reminder_time > CURRENT_TIME
```
❌ Reminder yang baru lewat langsung exclude

### Sesudah:
```sql
WHERE r.reminder_time > CURRENT_TIME - INTERVAL '5 minutes'
```
✅ Reminder dalam 5 menit terakhir masih included

## Impact

- ✅ Reminder yang dibuat dengan waktu dekat tidak langsung terlewat
- ✅ Notifikasi tetap bisa ter-schedule untuk reminder yang baru dibuat
- ✅ User experience lebih baik - tidak ada reminder yang "hilang"
- ⚠️ Reminder yang sudah lewat 3-5 menit masih bisa muncul (tapi ini acceptable)

## Rollback

Jika ada masalah, rollback dengan mengembalikan view ke kondisi semula:

```sql
DROP VIEW IF EXISTS v_upcoming_reminders;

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
    AND r.reminder_time > CURRENT_TIME
ORDER BY r.scheduled_date, r.reminder_time;
```

## Notes

- Migration ini **non-destructive** (hanya mengubah view, tidak mengubah data)
- Tidak ada downtime
- Bisa dijalankan kapan saja
- Tidak perlu restart aplikasi setelah migration
