// Aturan validasi bersama untuk form Obibi (defensive coding).
// Setiap fungsi mengembalikan pesan kesalahan, atau null bila nilai sah.

/** Huruf, angka, spasi, dan tanda baca yang lazim pada nama obat: - . , ( ) / + & */
const POLA_NAMA_OBAT = /^[\p{L}\p{N} .,()\/+&-]+$/u;
const POLA_TANGGAL = /^(\d{4})-(\d{2})-(\d{2})$/;
const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function cekNamaObat(nilai: unknown, label = "Nama obat"): string | null {
  if (nilai === undefined || nilai === null || (typeof nilai === "string" && nilai.trim() === "")) return `${label} wajib diisi.`;
  if (typeof nilai !== "string") return `${label} harus berupa teks.`;
  const nama = nilai.trim();
  if (nama.length < 2) return `${label} minimal 2 karakter.`;
  if (nama.length > 100) return `${label} maksimal 100 karakter.`;
  if (!POLA_NAMA_OBAT.test(nama)) return `${label} hanya boleh berisi huruf, angka, spasi, dan tanda - . , ( ) / + &.`;
  if (!/\p{L}/u.test(nama)) return `${label} harus mengandung huruf.`;
  return null;
}

export function cekTeksOpsional(nilai: unknown, label: string, maks: number): string | null {
  if (nilai === undefined || nilai === null || nilai === "") return null;
  if (typeof nilai !== "string") return `${label} harus berupa teks.`;
  if (nilai.length > maks) return `${label} maksimal ${maks} karakter.`;
  if (/[<>]/.test(nilai)) return `${label} tidak boleh mengandung tanda < atau >.`;
  return null;
}

export function cekBilanganBulat(nilai: unknown, label: string, min: number, maks: number): string | null {
  if (typeof nilai !== "number" || Number.isNaN(nilai)) return `${label} harus berupa angka.`;
  if (!Number.isInteger(nilai)) return `${label} harus bilangan bulat.`;
  if (nilai < min || nilai > maks) return `${label} harus antara ${min} dan ${maks}.`;
  return null;
}

export function cekPilihan<T extends string>(nilai: unknown, label: string, pilihan: readonly T[]): string | null {
  return typeof nilai === "string" && (pilihan as readonly string[]).includes(nilai) ? null : `${label} tidak valid.`;
}

export function isUuid(nilai: unknown): boolean {
  return typeof nilai === "string" && POLA_UUID.test(nilai);
}

/**
 * Tanggal YYYY-MM-DD yang benar-benar ada di kalender.
 * Date.parse("2026-02-30") tidak menolak, tetapi menggesernya ke 2 Maret,
 * sehingga tanggal dibentuk ulang lalu dibandingkan dengan masukan.
 */
export function isTanggalKalender(nilai: unknown): boolean {
  if (typeof nilai !== "string") return false;
  const cocok = POLA_TANGGAL.exec(nilai);
  if (!cocok) return false;
  const [tahun, bulan, hari] = cocok.slice(1).map(Number);
  const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari));
  return tanggal.getUTCFullYear() === tahun && tanggal.getUTCMonth() === bulan - 1 && tanggal.getUTCDate() === hari;
}
