import type { CreateMedicationInput } from "@/lib/types/database.types";
import { cekBilanganBulat, cekNamaObat, cekPilihan, cekTeksOpsional } from "@/lib/validation/aturan";

export const SATUAN_DOSIS = ["tablet", "kapsul", "ml", "sendok_makan", "sendok_teh", "tetes"] as const;
export const WARNA_OBAT = ["#FF6B6B", "#4ECDC4", "#95E1D3", "#FFE66D", "#C4B5FD", "#FCA5A5"] as const;
const POLA_DOSIS = /^\d+([.,]\d{1,2})?$/;

export interface KesalahanField {
  field: string;
  pesan: string;
}

/**
 * Entity (diagram kelas): Obat  ->  tabel medications
 * Memvalidasi isi form Tambah Obat sebelum disimpan.
 */
export class Obat {
  private constructor(private readonly data: Partial<Record<keyof CreateMedicationInput, unknown>>) {}

  public static dariForm(data: unknown): Obat {
    return new Obat(typeof data === "object" && data !== null ? data as Record<string, unknown> : {});
  }

  public validasi(): KesalahanField[] {
    const d = this.data;
    const aturan: [string, string | null][] = [
      ["name", cekNamaObat(d.name)],
      ["description", cekTeksOpsional(d.description, "Deskripsi", 500)],
      ["dosage", this.cekDosis(d.dosage)],
      ["dosage_unit", cekPilihan(d.dosage_unit, "Satuan dosis", SATUAN_DOSIS)],
      ["stock_quantity", cekBilanganBulat(d.stock_quantity, "Jumlah stok", 0, 9999)],
      ["stock_alert_threshold", cekBilanganBulat(d.stock_alert_threshold, "Batas stok rendah", 0, 9999)],
      ["instructions", cekTeksOpsional(d.instructions, "Instruksi", 500)],
      ["side_effects", cekTeksOpsional(d.side_effects, "Efek samping", 500)],
      ["color", d.color === undefined ? null : cekPilihan(d.color, "Warna", WARNA_OBAT)],
    ];
    return aturan.filter(([, pesan]) => pesan !== null).map(([field, pesan]) => ({ field, pesan: pesan as string }));
  }

  /** Data yang sudah lolos validasi, dirapikan untuk disimpan ke tabel medications. */
  public keInput(): CreateMedicationInput {
    const d = this.data as CreateMedicationInput;
    const teks = (nilai?: string) => (nilai?.trim() ? nilai.trim() : undefined);
    return {
      name: d.name.trim(),
      description: teks(d.description),
      dosage: d.dosage ? String(d.dosage).replace(",", ".") : undefined,
      dosage_unit: d.dosage_unit,
      stock_quantity: d.stock_quantity,
      stock_alert_threshold: d.stock_alert_threshold,
      instructions: teks(d.instructions),
      side_effects: teks(d.side_effects),
      color: d.color,
    };
  }

  private cekDosis(nilai: unknown): string | null {
    if (nilai === undefined || nilai === null || nilai === "") return null;
    if (typeof nilai !== "string" || !POLA_DOSIS.test(nilai.trim())) {
      return "Dosis harus berupa angka (contoh: 500 atau 2.5); satuan dipilih terpisah.";
    }
    const angka = Number(nilai.trim().replace(",", "."));
    if (angka <= 0 || angka > 10000) return "Dosis harus lebih dari 0 dan maksimal 10000.";
    return null;
  }
}
