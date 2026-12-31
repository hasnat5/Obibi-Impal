// Uji JadwalObatController untuk normal flow dan tiga alternative flow use case Input Jadwal Minum Obat.
// Jalankan: node --import tsx --test src/lib/controllers/jadwal-obat.controller.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { JadwalObatController } from "./jadwal-obat.controller";
import type { DataFormJadwal } from "@/lib/models/jadwal-obat";

// Tiruan Supabase client: mencatat setiap panggilan dan bisa dibuat gagal
function buatDbTiruan(opsi: { gagalSimpan?: string; gagalReminder?: string } = {}) {
  const panggilan: { aksi: string; tabel?: string; data: unknown }[] = [];
  const db = {
    from(tabel: string) {
      return {
        insert(baris: Record<string, unknown>) {
          panggilan.push({ aksi: "insert", tabel, data: baris });
          return {
            select: () => ({
              single: async () => opsi.gagalSimpan
                ? { data: null, error: { message: opsi.gagalSimpan } }
                : { data: { id: "jadwal-uji-1", ...baris }, error: null },
            }),
          };
        },
      };
    },
    async rpc(fungsi: string, argumen: unknown) {
      panggilan.push({ aksi: `rpc:${fungsi}`, data: argumen });
      return opsi.gagalReminder
        ? { data: null, error: { message: opsi.gagalReminder } }
        : { data: 2, error: null };
    },
  };
  return { db: db as unknown as SupabaseClient, panggilan };
}

const formValid: DataFormJadwal = {
  obatId: "22222222-0000-0000-0000-000000000002",
  tipeFrekuensi: "daily",
  waktuMinum: ["07:00", "19:00"],
  tanggalMulai: "2026-11-02",
};
const hariIni = () => "2026-11-02";

test("normal flow: jadwal valid disimpan lalu reminder dibentuk", async () => {
  const { db, panggilan } = buatDbTiruan();
  const hasil = await new JadwalObatController(db, hariIni).tambahJadwal(formValid);

  assert.equal(hasil.status, "berhasil");
  assert.equal(panggilan[0].aksi, "insert");
  assert.equal(panggilan[0].tabel, "medication_schedules");
  assert.deepEqual(panggilan[0].data, {
    medication_id: formValid.obatId,
    frequency_type: "daily",
    times_per_day: 2,
    specific_times: ["07:00", "19:00"],
    days_of_week: null,
    interval_hours: null,
    start_date: "2026-11-02",
    end_date: null,
  });
  assert.deepEqual(panggilan[1], { aksi: "rpc:generate_daily_reminders", data: { target_date: "2026-11-02" } });
});

test("alternative flow 1: format waktu salah ditolak dan tidak disimpan", async () => {
  const { db, panggilan } = buatDbTiruan();
  const hasil = await new JadwalObatController(db, hariIni).tambahJadwal({ ...formValid, waktuMinum: ["25:00"] });

  assert.equal(hasil.status, "tidak_valid");
  assert.equal(hasil.status === "tidak_valid" && hasil.kesalahan[0].field, "waktuMinum");
  assert.equal(panggilan.length, 0);
});

test("alternative flow 1: tanggal selesai sebelum tanggal mulai ditolak", async () => {
  const { db, panggilan } = buatDbTiruan();
  const hasil = await new JadwalObatController(db, hariIni)
    .tambahJadwal({ ...formValid, tanggalSelesai: "2026-11-01" });

  assert.equal(hasil.status, "tidak_valid");
  assert.equal(hasil.status === "tidak_valid" && hasil.kesalahan[0].field, "tanggalSelesai");
  assert.equal(panggilan.length, 0);
});

test("alternative flow 1: jadwal mingguan tanpa hari dan waktu ganda ditolak", async () => {
  const { db } = buatDbTiruan();
  const hasil = await new JadwalObatController(db, hariIni)
    .tambahJadwal({ ...formValid, tipeFrekuensi: "weekly", waktuMinum: ["08:00", "08:00"], hariDalamMinggu: [] });

  assert.equal(hasil.status, "tidak_valid");
  const field = hasil.status === "tidak_valid" ? hasil.kesalahan.map((k) => k.field) : [];
  assert.deepEqual(field, ["waktuMinum", "hariDalamMinggu"]);
});

test("alternative flow 1: interval di luar 1-24 jam ditolak", async () => {
  const { db } = buatDbTiruan();
  const hasil = await new JadwalObatController(db, hariIni)
    .tambahJadwal({ ...formValid, tipeFrekuensi: "interval", intervalJam: 0 });

  assert.equal(hasil.status, "tidak_valid");
});

test("alternative flow 2: penyimpanan gagal, reminder tidak dibentuk", async () => {
  const { db, panggilan } = buatDbTiruan({ gagalSimpan: "koneksi terputus" });
  const hasil = await new JadwalObatController(db, hariIni).tambahJadwal(formValid);

  assert.equal(hasil.status, "gagal_simpan");
  assert.equal(panggilan.filter((p) => p.aksi.startsWith("rpc")).length, 0);
});

test("alternative flow 3: jadwal tersimpan walau reminder gagal dibentuk", async () => {
  const { db } = buatDbTiruan({ gagalReminder: "fungsi tidak tersedia" });
  const hasil = await new JadwalObatController(db, hariIni).tambahJadwal(formValid);

  assert.equal(hasil.status, "berhasil_tanpa_reminder");
  assert.equal(hasil.status === "berhasil_tanpa_reminder" && hasil.jadwal.id, "jadwal-uji-1");
});

test("jadwal 'saat diperlukan' disimpan tanpa jam minum", async () => {
  const { db, panggilan } = buatDbTiruan();
  const hasil = await new JadwalObatController(db, hariIni)
    .tambahJadwal({ ...formValid, tipeFrekuensi: "as_needed" });

  assert.equal(hasil.status, "berhasil");
  assert.equal((panggilan[0].data as { specific_times: unknown }).specific_times, null);
});
