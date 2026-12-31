-- PERHATIAN: skrip ini menghapus lalu membuat ulang tabel (DROP TABLE).
-- Jalankan hanya di basis data latihan, jangan di project Supabase yang dipakai aplikasi.

-- =====================================================================
-- OBIBI - Aplikasi Pengingat Obat Berbasis AI
-- Implementasi Basis Data (Tugas Week 5 - IMPAL, Kelompok 3)
-- DBMS : PostgreSQL 15+ (Supabase) dengan ekstensi pgvector
-- =====================================================================

-- Hapus tabel lama agar skrip bisa dijalankan ulang (urutan: anak -> induk)
DROP TABLE IF EXISTS reminder_logs, reminders, medication_schedules,
  medications, embeddings, resources, push_subscriptions,
  user_profiles, users CASCADE;

CREATE EXTENSION IF NOT EXISTS vector;

-- =====================================================================
-- BAGIAN 1. CREATE TABLE
-- =====================================================================

-- 1. USERS : akun pengguna (di Supabase dikelola oleh auth.users)
CREATE TABLE users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       VARCHAR(100) NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 2. USER_PROFILES : data diri & preferensi pengguna (relasi 1:1 dengan users)
CREATE TABLE user_profiles (
  id                   UUID PRIMARY KEY
                       REFERENCES users(id) ON DELETE CASCADE,
  full_name            VARCHAR(100) NOT NULL,
  phone_number         VARCHAR(20),
  timezone             VARCHAR(50)  NOT NULL DEFAULT 'Asia/Jakarta',
  notification_enabled BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 3. MEDICATIONS : obat milik pengguna beserta stoknya
CREATE TABLE medications (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL
                        REFERENCES users(id) ON DELETE CASCADE,
  name                  VARCHAR(100) NOT NULL,
  description           TEXT,
  dosage                VARCHAR(20),
  dosage_unit           VARCHAR(20),
  stock_quantity        INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  stock_alert_threshold INTEGER NOT NULL DEFAULT 5 CHECK (stock_alert_threshold >= 0),
  instructions          TEXT,
  side_effects          TEXT,
  color                 VARCHAR(20),
  icon                  VARCHAR(30),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. MEDICATION_SCHEDULES : aturan jadwal minum untuk setiap obat
CREATE TABLE medication_schedules (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_id           UUID NOT NULL
                          REFERENCES medications(id) ON DELETE CASCADE,
  frequency_type          VARCHAR(20) NOT NULL CHECK (frequency_type IN
                          ('daily','weekly','specific_days','interval','as_needed')),
  times_per_day           INTEGER NOT NULL DEFAULT 1 CHECK (times_per_day > 0),
  specific_times          TIME[],
  days_of_week            INTEGER[],          -- 0 = Minggu ... 6 = Sabtu
  interval_hours          INTEGER CHECK (interval_hours > 0),
  start_date              DATE    NOT NULL DEFAULT CURRENT_DATE,
  end_date                DATE,
  is_active               BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_minutes_before INTEGER NOT NULL DEFAULT 0,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR end_date >= start_date)
);

-- 5. REMINDERS : setiap kejadian pengingat yang dihasilkan dari jadwal
CREATE TABLE reminders (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id    UUID NOT NULL
                 REFERENCES medication_schedules(id) ON DELETE CASCADE,
  user_id        UUID NOT NULL
                 REFERENCES users(id) ON DELETE CASCADE,
  medication_id  UUID NOT NULL
                 REFERENCES medications(id) ON DELETE CASCADE,
  reminder_time  TIMESTAMPTZ NOT NULL,
  scheduled_date DATE        NOT NULL,
  status         VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN
                 ('pending','sent','taken','skipped','missed')),
  taken_at       TIMESTAMPTZ,
  taken_quantity INTEGER CHECK (taken_quantity > 0),
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. REMINDER_LOGS : jejak audit setiap aksi pada pengingat
CREATE TABLE reminder_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reminder_id UUID NOT NULL
              REFERENCES reminders(id) ON DELETE CASCADE,
  action      VARCHAR(10) NOT NULL CHECK (action IN
              ('created','sent','opened','taken','skipped','missed','snoozed')),
  "timestamp" TIMESTAMPTZ NOT NULL DEFAULT now(),
  device_info JSONB,
  metadata    JSONB
);

-- 7. RESOURCES : basis pengetahuan untuk MediBot (RAG)
--    user_id NULL = pengetahuan umum (mis. data interaksi obat)
CREATE TABLE resources (
  id         VARCHAR(100) PRIMARY KEY,
  user_id    UUID REFERENCES users(id) ON DELETE CASCADE,
  content    TEXT  NOT NULL,
  metadata   JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. EMBEDDINGS : vektor embedding dari isi resources untuk pencarian semantik
CREATE TABLE embeddings (
  id          VARCHAR(100) PRIMARY KEY,
  resource_id VARCHAR(100) NOT NULL
              REFERENCES resources(id) ON DELETE CASCADE,
  content     TEXT NOT NULL,
  embedding   VECTOR(1536) NOT NULL
);

-- 9. PUSH_SUBSCRIPTIONS : langganan notifikasi push per perangkat/browser
CREATE TABLE push_subscriptions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL
               REFERENCES users(id) ON DELETE CASCADE,
  endpoint     TEXT  NOT NULL,
  subscription JSONB NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, endpoint)
);

-- =====================================================================
-- BAGIAN 2. INSERT (5 data untuk setiap tabel)
-- Pola UUID dibuat mudah dibaca: 1111.. = users, 2222.. = medications,
-- 3333.. = schedules, 4444.. = reminders, 5555.. = logs, 6666.. = push
-- =====================================================================

-- 1. USERS
INSERT INTO users (id, email, created_at) VALUES
('11111111-0000-0000-0000-000000000001', 'siti.aminah@example.com',  '2026-10-01 08:00:00+07'),
('11111111-0000-0000-0000-000000000002', 'budi.santoso@example.com', '2026-10-02 09:15:00+07'),
('11111111-0000-0000-0000-000000000003', 'sri.wahyuni@example.com',  '2026-10-03 10:30:00+07'),
('11111111-0000-0000-0000-000000000004', 'agus.salim@example.com',   '2026-10-04 13:45:00+07'),
('11111111-0000-0000-0000-000000000005', 'dewi.lestari@example.com', '2026-10-05 19:20:00+07');

-- 2. USER_PROFILES
INSERT INTO user_profiles (id, full_name, phone_number, timezone, notification_enabled) VALUES
('11111111-0000-0000-0000-000000000001', 'Siti Aminah',  '081234567801', 'Asia/Jakarta',  TRUE),
('11111111-0000-0000-0000-000000000002', 'Budi Santoso', '081234567802', 'Asia/Jakarta',  TRUE),
('11111111-0000-0000-0000-000000000003', 'Sri Wahyuni',  '081234567803', 'Asia/Makassar', TRUE),
('11111111-0000-0000-0000-000000000004', 'Agus Salim',   '081234567804', 'Asia/Jayapura', FALSE),
('11111111-0000-0000-0000-000000000005', 'Dewi Lestari', '081234567805', 'Asia/Jakarta',  TRUE);

-- 3. MEDICATIONS
INSERT INTO medications (id, user_id, name, description, dosage, dosage_unit,
  stock_quantity, stock_alert_threshold, instructions, side_effects, color, icon) VALUES
('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001',
  'Amlodipine', 'Obat darah tinggi', '5', 'mg', 30, 5,
  'Diminum pagi hari setelah sarapan', 'Pusing, kaki bengkak', 'blue', 'pill'),
('22222222-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000002',
  'Metformin', 'Obat diabetes tipe 2', '500', 'mg', 60, 10,
  'Diminum bersama makan', 'Mual, diare', 'green', 'tablet'),
('22222222-0000-0000-0000-000000000003', '11111111-0000-0000-0000-000000000003',
  'Simvastatin', 'Penurun kolesterol', '20', 'mg', 4, 5,
  'Diminum malam sebelum tidur', 'Nyeri otot', 'orange', 'pill'),
('22222222-0000-0000-0000-000000000004', '11111111-0000-0000-0000-000000000004',
  'Paracetamol', 'Pereda nyeri dan demam', '500', 'mg', 20, 5,
  'Diminum bila demam, maksimal 4x sehari', 'Jarang terjadi', 'red', 'capsule'),
('22222222-0000-0000-0000-000000000005', '11111111-0000-0000-0000-000000000005',
  'Omeprazole', 'Obat asam lambung', '20', 'mg', 14, 3,
  'Diminum 30 menit sebelum makan', 'Sakit kepala', 'purple', 'capsule');

-- 4. MEDICATION_SCHEDULES
INSERT INTO medication_schedules (id, medication_id, frequency_type, times_per_day,
  specific_times, days_of_week, interval_hours, start_date, end_date, is_active,
  reminder_minutes_before) VALUES
('33333333-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001',
  'daily', 1, ARRAY['08:00']::TIME[], NULL, NULL, '2026-10-01', NULL, TRUE, 15),
('33333333-0000-0000-0000-000000000002', '22222222-0000-0000-0000-000000000002',
  'daily', 2, ARRAY['07:00','19:00']::TIME[], NULL, NULL, '2026-10-02', NULL, TRUE, 10),
('33333333-0000-0000-0000-000000000003', '22222222-0000-0000-0000-000000000003',
  'weekly', 1, ARRAY['21:00']::TIME[], ARRAY[1,3,5], NULL, '2026-10-03', '2026-12-31', TRUE, 0),
('33333333-0000-0000-0000-000000000004', '22222222-0000-0000-0000-000000000004',
  'as_needed', 1, NULL, NULL, NULL, '2026-10-04', '2026-10-31', FALSE, 0),
('33333333-0000-0000-0000-000000000005', '22222222-0000-0000-0000-000000000005',
  'interval', 2, ARRAY['06:30','18:30']::TIME[], NULL, 12, '2026-10-05', NULL, TRUE, 30);

-- 5. REMINDERS
INSERT INTO reminders (id, schedule_id, user_id, medication_id, reminder_time,
  scheduled_date, status, taken_at, taken_quantity, notes) VALUES
('44444444-0000-0000-0000-000000000001', '33333333-0000-0000-0000-000000000001',
  '11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001',
  '2026-10-21 08:00:00+07', '2026-10-21', 'taken', '2026-10-21 08:05:00+07', 1, 'Setelah sarapan'),
('44444444-0000-0000-0000-000000000002', '33333333-0000-0000-0000-000000000002',
  '11111111-0000-0000-0000-000000000002', '22222222-0000-0000-0000-000000000002',
  '2026-10-21 19:00:00+07', '2026-10-21', 'taken', '2026-10-21 19:20:00+07', 1, NULL),
('44444444-0000-0000-0000-000000000003', '33333333-0000-0000-0000-000000000003',
  '11111111-0000-0000-0000-000000000003', '22222222-0000-0000-0000-000000000003',
  '2026-10-21 21:00:00+08', '2026-10-21', 'missed', NULL, NULL, 'Tertidur lebih awal'),
('44444444-0000-0000-0000-000000000004', '33333333-0000-0000-0000-000000000005',
  '11111111-0000-0000-0000-000000000005', '22222222-0000-0000-0000-000000000005',
  '2026-10-22 06:30:00+07', '2026-10-22', 'skipped', NULL, NULL, 'Sedang puasa'),
('44444444-0000-0000-0000-000000000005', '33333333-0000-0000-0000-000000000005',
  '11111111-0000-0000-0000-000000000005', '22222222-0000-0000-0000-000000000005',
  '2026-10-22 18:30:00+07', '2026-10-22', 'pending', NULL, NULL, NULL);

-- 6. REMINDER_LOGS
INSERT INTO reminder_logs (id, reminder_id, action, "timestamp", device_info, metadata) VALUES
('55555555-0000-0000-0000-000000000001', '44444444-0000-0000-0000-000000000001',
  'sent',    '2026-10-21 07:45:00+07', '{"browser":"Chrome","os":"Android"}', '{"channel":"push"}'),
('55555555-0000-0000-0000-000000000002', '44444444-0000-0000-0000-000000000001',
  'taken',   '2026-10-21 08:05:00+07', '{"browser":"Chrome","os":"Android"}', '{"response_time_seconds":300}'),
('55555555-0000-0000-0000-000000000003', '44444444-0000-0000-0000-000000000002',
  'snoozed', '2026-10-21 19:05:00+07', '{"browser":"Safari","os":"iOS"}',     '{"snooze_minutes":15}'),
('55555555-0000-0000-0000-000000000004', '44444444-0000-0000-0000-000000000003',
  'missed',  '2026-10-21 23:00:00+08', NULL,                                  '{"reason":"no_response"}'),
('55555555-0000-0000-0000-000000000005', '44444444-0000-0000-0000-000000000004',
  'skipped', '2026-10-22 06:31:00+07', '{"browser":"Edge","os":"Windows"}',   '{"reason":"puasa"}');

-- 7. RESOURCES
INSERT INTO resources (id, user_id, content, metadata) VALUES
('res_allergy_siti_01', '11111111-0000-0000-0000-000000000001',
  'Pengguna alergi terhadap antibiotik golongan penisilin.',
  '{"type":"allergy","severity":"high"}'),
('res_condition_budi_01', '11111111-0000-0000-0000-000000000002',
  'Pengguna memiliki riwayat diabetes tipe 2 sejak 2020.',
  '{"type":"condition"}'),
('res_interaction_001', NULL,
  'Simvastatin dan Amlodipine: dosis Simvastatin sebaiknya tidak melebihi 20 mg per hari.',
  '{"type":"drug_interaction","severity":"moderate"}'),
('res_interaction_002', NULL,
  'Metformin dan alkohol: meningkatkan risiko asidosis laktat.',
  '{"type":"drug_interaction","severity":"major"}'),
('res_interaction_003', NULL,
  'Omeprazole dan Clopidogrel: Omeprazole dapat menurunkan efektivitas Clopidogrel.',
  '{"type":"drug_interaction","severity":"major"}');

-- 8. EMBEDDINGS
--    Vektor asli berukuran 1536 dimensi (hasil model embedding OpenAI).
--    Untuk data contoh, vektor diisi nilai konstan memakai array_fill().
INSERT INTO embeddings (id, resource_id, content, embedding) VALUES
('emb_allergy_siti_01',   'res_allergy_siti_01',
  'Pengguna alergi terhadap antibiotik golongan penisilin.',
  array_fill(0.011, ARRAY[1536])::VECTOR),
('emb_condition_budi_01', 'res_condition_budi_01',
  'Pengguna memiliki riwayat diabetes tipe 2 sejak 2020.',
  array_fill(0.022, ARRAY[1536])::VECTOR),
('emb_interaction_001',   'res_interaction_001',
  'Simvastatin dan Amlodipine: dosis Simvastatin sebaiknya tidak melebihi 20 mg per hari.',
  array_fill(0.033, ARRAY[1536])::VECTOR),
('emb_interaction_002',   'res_interaction_002',
  'Metformin dan alkohol: meningkatkan risiko asidosis laktat.',
  array_fill(0.044, ARRAY[1536])::VECTOR),
('emb_interaction_003',   'res_interaction_003',
  'Omeprazole dan Clopidogrel: Omeprazole dapat menurunkan efektivitas Clopidogrel.',
  array_fill(0.055, ARRAY[1536])::VECTOR);

-- 9. PUSH_SUBSCRIPTIONS
INSERT INTO push_subscriptions (id, user_id, endpoint, subscription) VALUES
('66666666-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001',
  'https://fcm.googleapis.com/fcm/send/obibi-001',
  '{"endpoint":"https://fcm.googleapis.com/fcm/send/obibi-001","keys":{"p256dh":"BNa1","auth":"Ab01"}}'),
('66666666-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000002',
  'https://web.push.apple.com/obibi-002',
  '{"endpoint":"https://web.push.apple.com/obibi-002","keys":{"p256dh":"BNa2","auth":"Ab02"}}'),
('66666666-0000-0000-0000-000000000003', '11111111-0000-0000-0000-000000000003',
  'https://fcm.googleapis.com/fcm/send/obibi-003',
  '{"endpoint":"https://fcm.googleapis.com/fcm/send/obibi-003","keys":{"p256dh":"BNa3","auth":"Ab03"}}'),
('66666666-0000-0000-0000-000000000004', '11111111-0000-0000-0000-000000000004',
  'https://wns2-sg2p.notify.windows.com/obibi-004',
  '{"endpoint":"https://wns2-sg2p.notify.windows.com/obibi-004","keys":{"p256dh":"BNa4","auth":"Ab04"}}'),
('66666666-0000-0000-0000-000000000005', '11111111-0000-0000-0000-000000000005',
  'https://fcm.googleapis.com/fcm/send/obibi-005',
  '{"endpoint":"https://fcm.googleapis.com/fcm/send/obibi-005","keys":{"p256dh":"BNa5","auth":"Ab05"}}');
