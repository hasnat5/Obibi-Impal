// Uji class JadwalObat (entity, tabel medication_schedules): setiap method publik diuji dengan
// data VALID dan data yang membuatnya FAIL. Method private keBarisTabel() dan isTanggalValid()
// teruji lewat simpan() dan validasi().
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { JadwalObat, type DataFormJadwal } from "@/lib/models/jadwal-obat";

const ID_OBAT = "22222222-0000-0000-0000-000000000002";
const formSah = (ubah: Partial<Record<keyof DataFormJadwal, unknown>> = {}) =>
  ({ obatId: ID_OBAT, tipeFrekuensi: "daily", waktuMinum: ["08:00", "20:00"], tanggalMulai: "2026-12-23", ...ubah }) as DataFormJadwal;

let tersimpan: Record<string, unknown> | null; // fixture: baris terakhir yang diterima basis data tiruan
const dbTiruan = (galat?: string) => ({
  from: () => ({ insert: (baris: Record<string, unknown>) => ({ select: () => ({ single: async () => {
    if (galat) return { data: null, error: { message: galat } };
    tersimpan = baris;
    return { data: { id: "jadwal-1", ...baris }, error: null };
  } }) }) }),
}) as unknown as SupabaseClient;
beforeEach(() => { tersimpan = null; });

const hasil: { id: string; method: string; jenis: string; masukan: string; harapan: string; aktual: string; lulus: boolean }[] = [];
function uji(id: string, method: string, jenis: "VALID" | "FAIL", masukan: string, harapan: string, jalankan: () => string | Promise<string>) {
  test(`${id} ${method} [${jenis}] ${masukan}`, async () => {
    const aktual = await jalankan();
    hasil.push({ id, method, jenis, masukan, harapan, aktual, lulus: aktual === harapan });
    assert.equal(aktual, harapan);
  });
}
const pesan = (f: DataFormJadwal) => JadwalObat.dariForm(f).validasi().map((k) => k.pesan).join(" ") || "tidak ada kesalahan";

uji("C-01", "dariForm()", "VALID", 'waktuMinum = [" 08:00 "]', "08:00 (spasi dibuang)", () =>
  `${JadwalObat.dariForm(formSah({ waktuMinum: [" 08:00 "] })).getWaktuMinum().join()} (spasi dibuang)`);
uji("C-02", "dariForm()", "FAIL", 'waktuMinum = "08:00" (teks, bukan daftar)', "0 jam minum, tidak crash", () =>
  `${JadwalObat.dariForm(formSah({ waktuMinum: "08:00" })).getWaktuMinum().length} jam minum, tidak crash`);
uji("C-03", "validasi()", "VALID", "jadwal harian 08:00 dan 20:00", "tidak ada kesalahan", () => pesan(formSah()));
uji("C-04", "validasi()", "FAIL", 'waktuMinum = ["25:00"]', "Format waktu harus HH:MM 24 jam (salah: 25:00).", () => pesan(formSah({ waktuMinum: ["25:00"] })));
uji("C-05", "validasi()", "FAIL", 'tanggalMulai = "2026-02-30"', "Tanggal mulai wajib diisi dengan benar.", () => pesan(formSah({ tanggalMulai: "2026-02-30" })));
uji("C-06", "validasi()", "FAIL", 'tanggalSelesai = "2026-12-22" (sebelum mulai)', "Tanggal selesai tidak boleh sebelum tanggal mulai.", () => pesan(formSah({ tanggalSelesai: "2026-12-22" })));
uji("C-07", "simpan()", "VALID", "jadwal harian 08:00 dan 20:00", "times_per_day = 2, specific_times = 08:00,20:00", async () => {
  await JadwalObat.dariForm(formSah()).simpan(dbTiruan());
  return `times_per_day = ${tersimpan?.times_per_day}, specific_times = ${tersimpan?.specific_times}`;
});
uji("C-08", "simpan()", "FAIL", "basis data menolak (koneksi terputus)", "melempar Error: koneksi terputus", () =>
  JadwalObat.dariForm(formSah()).simpan(dbTiruan("koneksi terputus")).then(() => "tidak melempar", (e: Error) => `melempar Error: ${e.message}`));
uji("C-09", "getId()", "VALID", "setelah simpan() berhasil", "jadwal-1", async () => {
  const j = JadwalObat.dariForm(formSah()); await j.simpan(dbTiruan()); return String(j.getId());
});
uji("C-10", "getId()", "FAIL", "sebelum disimpan", "null", () => String(JadwalObat.dariForm(formSah()).getId()));
uji("C-11", "getObatId()", "VALID", `obatId = ${ID_OBAT}`, ID_OBAT, () => JadwalObat.dariForm(formSah()).getObatId());
uji("C-12", "getObatId()", "FAIL", "obatId tidak dikirim", "(kosong)", () => JadwalObat.dariForm(formSah({ obatId: undefined })).getObatId() || "(kosong)");
uji("C-13", "getWaktuMinum()", "VALID", "jadwal harian 08:00 dan 20:00", "08:00,20:00", () => JadwalObat.dariForm(formSah()).getWaktuMinum().join());
uji("C-14", "getWaktuMinum()", "FAIL", "hasil diubah dari luar kelas", "data asli tetap 2 jam", () => {
  const j = JadwalObat.dariForm(formSah()); j.getWaktuMinum().push("23:00"); return `data asli tetap ${j.getWaktuMinum().length} jam`;
});

after(() => { if (process.env.HASIL_CLASS) writeFileSync(process.env.HASIL_CLASS, JSON.stringify(hasil, null, 1)); });
