-- Skema basis data untuk lingkungan uji DUPL Obibi.
-- Definisi tabel mengikuti DATABASE_SCHEMA.md di repositori. Setelah file ini, backend tiruan
-- menjalankan migrasi ASLI dari supabase/migrations tanpa perubahan.
--
-- Tidak ada di repositori sehingga ditulis ulang khusus untuk pengujian (lihat bagian akhir):
--   mark_missed_reminders()  dan  v_medication_adherence

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated;

CREATE TABLE auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  raw_user_meta_data jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT (nullif(current_setting('request.jwt.claims', true), '')::json->>'sub')::uuid $$;

CREATE FUNCTION uuid_generate_v4() RETURNS uuid LANGUAGE sql AS $$ SELECT gen_random_uuid() $$;

CREATE TABLE user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id),
  full_name text,
  phone_number text,
  timezone text DEFAULT 'Asia/Jakarta',
  notification_enabled boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE medications (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  name text NOT NULL,
  description text,
  dosage text,
  dosage_unit text,
  stock_quantity integer DEFAULT 0,
  stock_alert_threshold integer DEFAULT 5,
  instructions text,
  side_effects text,
  color text,
  icon text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ON DELETE CASCADE tidak tertulis di DATABASE_SCHEMA.md; ditambahkan karena rancangan basis data
-- kelompok (Laporan Week 5) memakainya dan tombol hapus obat bergantung padanya.
CREATE TABLE medication_schedules (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  medication_id uuid NOT NULL REFERENCES medications(id) ON DELETE CASCADE,
  frequency_type text NOT NULL CHECK (frequency_type IN ('daily','weekly','specific_days','interval','as_needed')),
  times_per_day integer DEFAULT 1,
  specific_times time[],
  days_of_week integer[],
  interval_hours integer,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  is_active boolean DEFAULT true,
  reminder_minutes_before integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE reminders (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  schedule_id uuid NOT NULL REFERENCES medication_schedules(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  medication_id uuid NOT NULL REFERENCES medications(id) ON DELETE CASCADE,
  reminder_time timestamptz NOT NULL,
  scheduled_date date NOT NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending','sent','taken','skipped','missed')),
  taken_at timestamptz,
  taken_quantity integer,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE reminder_logs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  reminder_id uuid NOT NULL REFERENCES reminders(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('created','sent','opened','taken','skipped','missed','snoozed')),
  timestamp timestamptz DEFAULT now(),
  device_info jsonb,
  metadata jsonb
);

-- Row Level Security sesuai pola "users can only access their own data" pada DATABASE_SCHEMA.md
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE medication_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminder_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON user_profiles USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY own ON medications USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY own ON medication_schedules
  USING (EXISTS (SELECT 1 FROM medications m WHERE m.id = medication_id AND m.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM medications m WHERE m.id = medication_id AND m.user_id = auth.uid()));
CREATE POLICY own ON reminders USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY own ON reminder_logs
  USING (EXISTS (SELECT 1 FROM reminders r WHERE r.id = reminder_id AND r.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM reminders r WHERE r.id = reminder_id AND r.user_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- Pengganti objek yang dipanggil aplikasi tetapi definisinya tidak ada di repositori
-- ---------------------------------------------------------------------------
CREATE FUNCTION mark_missed_reminders() RETURNS integer LANGUAGE plpgsql AS $$
DECLARE n integer;
BEGIN
  UPDATE reminders SET status = 'missed'
  WHERE status = 'pending' AND reminder_time < now() - interval '5 minutes';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE VIEW v_medication_adherence WITH (security_invoker = true) AS
SELECT m.user_id, m.id AS medication_id, m.name AS medication_name,
  count(*) FILTER (WHERE r.status = 'taken')::int   AS times_taken,
  count(*) FILTER (WHERE r.status = 'missed')::int  AS times_missed,
  count(*) FILTER (WHERE r.status = 'skipped')::int AS times_skipped,
  count(*)::int AS total_scheduled,
  round(100.0 * count(*) FILTER (WHERE r.status = 'taken') / count(*), 2)::float AS adherence_percentage
FROM medications m JOIN reminders r ON r.medication_id = m.id
WHERE r.status IN ('taken','missed','skipped') AND r.scheduled_date >= CURRENT_DATE - 30
GROUP BY m.user_id, m.id, m.name;
