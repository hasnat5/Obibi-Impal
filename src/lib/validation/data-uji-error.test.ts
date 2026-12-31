// Menjalankan seluruh data uji ERROR ke validator ketiga form.
// Jalankan: node --import tsx --test src/lib/validation/data-uji-error.test.ts
// Set HASIL_UJI_ERROR=<path.json> untuk menyimpan hasil aktual tiap kasus.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { Obat } from "@/lib/models/obat";
import { JadwalObat } from "@/lib/models/jadwal-obat";
import { validasiCekInteraksi } from "@/lib/models/permintaan-cek-interaksi";
import {
  CEK_SAH, JADWAL_SAH, OBAT_SAH, UJI_FORM_INTERAKSI, UJI_FORM_JADWAL, UJI_FORM_OBAT, type KasusUji,
} from "./data-uji-error";

type Kesalahan = { field: string; pesan: string }[];
const hasil: Record<string, { status: "Ditolak" | "Lolos"; pesan: string }> = {};

function ujiForm<T>(nama: string, daftar: KasusUji<T>[], validasi: (data: T) => Kesalahan, dataSah: T) {
  test(`${nama}: data sah (kontrol) lolos validasi`, () => {
    assert.deepEqual(validasi(dataSah), []);
  });
  for (const kasus of daftar) {
    test(`${kasus.id} ${kasus.field} - ${kasus.keterangan}`, () => {
      const kesalahan = validasi(kasus.data).filter((k) => k.field === kasus.ditolakPada);
      hasil[kasus.id] = kesalahan.length > 0
        ? { status: "Ditolak", pesan: kesalahan.map((k) => k.pesan).join(" ") }
        : { status: "Lolos", pesan: "-" };
      assert.ok(kesalahan.length > 0, `${kasus.id} seharusnya ditolak pada field ${kasus.ditolakPada}`);
    });
  }
}

ujiForm("Form Tambah Obat", UJI_FORM_OBAT, (d) => Obat.dariForm(d).validasi(), OBAT_SAH);
ujiForm("Form Tambah Jadwal", UJI_FORM_JADWAL, (d) => JadwalObat.dariForm(d).validasi(), JADWAL_SAH);
ujiForm("Form Cek Interaksi", UJI_FORM_INTERAKSI, (d) => validasiCekInteraksi(d.namaObat, d.obatSaatIni), CEK_SAH);

after(() => {
  if (process.env.HASIL_UJI_ERROR) writeFileSync(process.env.HASIL_UJI_ERROR, JSON.stringify(hasil, null, 2));
});
