import type { SupabaseClient } from "@supabase/supabase-js";
import type { FrequencyType, MedicationSchedule } from "@/lib/types/database.types";
import { isTanggalKalender, isUuid } from "@/lib/validation/aturan";

/** Data mentah dari form TambahJadwalDialog (UI-02 pada DPPL). */
export interface DataFormJadwal {
  obatId: string;
  tipeFrekuensi: FrequencyType;
  waktuMinum?: string[];
  hariDalamMinggu?: number[];
  intervalJam?: number;
  tanggalMulai: string;   // YYYY-MM-DD
  tanggalSelesai?: string; // YYYY-MM-DD, opsional
}

export interface KesalahanValidasi {
  field: keyof DataFormJadwal;
  pesan: string;
}

const TIPE_VALID: FrequencyType[] = ["daily", "weekly", "specific_days", "interval", "as_needed"];
const POLA_WAKTU = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAKS_WAKTU = 12;

/**
 * Entity (diagram kelas): JadwalObat  ->  tabel medication_schedules
 * Menyimpan aturan jadwal minum satu obat, memvalidasi dirinya sendiri, lalu menyimpan diri ke basis data.
 */
export class JadwalObat {
  private id: string | null = null;

  private constructor(
    private readonly obatId: string,
    private readonly tipeFrekuensi: FrequencyType,
    private readonly waktuMinum: string[],
    private readonly hariDalamMinggu: number[],
    private readonly intervalJam: number | null,
    private readonly tanggalMulai: string,
    private readonly tanggalSelesai: string | null,
  ) {}

  public static dariForm(data: DataFormJadwal): JadwalObat {
    // Data datang dari JSON request, jadi tipe tiap field tidak dijamin sesuai interface
    const pakaiWaktu = data.tipeFrekuensi === "daily" || data.tipeFrekuensi === "weekly";
    const daftar = <T,>(nilai: unknown): T[] => (Array.isArray(nilai) ? nilai : []);
    const teks = (nilai: unknown) => (typeof nilai === "string" ? nilai.trim() : "");
    return new JadwalObat(
      teks(data.obatId),
      data.tipeFrekuensi,
      pakaiWaktu ? daftar<unknown>(data.waktuMinum).map(teks) : [],
      data.tipeFrekuensi === "weekly" ? [...daftar<number>(data.hariDalamMinggu)].sort() : [],
      data.tipeFrekuensi === "interval" ? data.intervalJam ?? null : null,
      teks(data.tanggalMulai),
      teks(data.tanggalSelesai) || null,
    );
  }

  public getId(): string | null { return this.id; }
  public getObatId(): string { return this.obatId; }
  public getWaktuMinum(): string[] { return [...this.waktuMinum]; }

  public validasi(): KesalahanValidasi[] {
    const kesalahan: KesalahanValidasi[] = [];

    if (!this.obatId) {
      kesalahan.push({ field: "obatId", pesan: "Obat belum dipilih." });
    } else if (!isUuid(this.obatId)) {
      kesalahan.push({ field: "obatId", pesan: "ID obat tidak valid." });
    }
    if (!TIPE_VALID.includes(this.tipeFrekuensi)) {
      kesalahan.push({ field: "tipeFrekuensi", pesan: "Tipe jadwal tidak dikenali." });
    }

    if (this.tipeFrekuensi === "daily" || this.tipeFrekuensi === "weekly") {
      if (this.waktuMinum.length === 0) {
        kesalahan.push({ field: "waktuMinum", pesan: "Isi minimal satu waktu minum." });
      } else if (this.waktuMinum.length > MAKS_WAKTU) {
        kesalahan.push({ field: "waktuMinum", pesan: `Waktu minum maksimal ${MAKS_WAKTU} per hari.` });
      }
      const formatSalah = this.waktuMinum.filter((w) => !POLA_WAKTU.test(w));
      if (formatSalah.length > 0) {
        kesalahan.push({ field: "waktuMinum", pesan: `Format waktu harus HH:MM 24 jam (salah: ${formatSalah.join(", ")}).` });
      }
      if (new Set(this.waktuMinum).size !== this.waktuMinum.length) {
        kesalahan.push({ field: "waktuMinum", pesan: "Ada waktu minum yang sama lebih dari sekali." });
      }
    }

    if (this.tipeFrekuensi === "weekly" &&
        (this.hariDalamMinggu.length === 0 || this.hariDalamMinggu.some((h) => !Number.isInteger(h) || h < 0 || h > 6))) {
      kesalahan.push({ field: "hariDalamMinggu", pesan: "Pilih minimal satu hari minum." });
    }

    if (this.tipeFrekuensi === "interval" &&
        (this.intervalJam === null || !Number.isInteger(this.intervalJam) || this.intervalJam < 1 || this.intervalJam > 24)) {
      kesalahan.push({ field: "intervalJam", pesan: "Interval harus bilangan bulat 1 sampai 24 jam." });
    }

    if (!this.isTanggalValid(this.tanggalMulai)) {
      kesalahan.push({ field: "tanggalMulai", pesan: "Tanggal mulai wajib diisi dengan benar." });
    }
    if (this.tanggalSelesai !== null) {
      if (!this.isTanggalValid(this.tanggalSelesai)) {
        kesalahan.push({ field: "tanggalSelesai", pesan: "Tanggal selesai tidak valid." });
      } else if (this.isTanggalValid(this.tanggalMulai) && this.tanggalSelesai < this.tanggalMulai) {
        kesalahan.push({ field: "tanggalSelesai", pesan: "Tanggal selesai tidak boleh sebelum tanggal mulai." });
      }
    }

    return kesalahan;
  }

  /** Menyimpan jadwal ke tabel medication_schedules dan mengisi id hasil insert. */
  public async simpan(db: SupabaseClient): Promise<MedicationSchedule> {
    const { data, error } = await db
      .from("medication_schedules")
      .insert(this.keBarisTabel())
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Data jadwal tidak dikembalikan oleh basis data");
    }
    this.id = data.id;
    return data as MedicationSchedule;
  }

  private keBarisTabel() {
    return {
      medication_id: this.obatId,
      frequency_type: this.tipeFrekuensi,
      times_per_day: Math.max(this.waktuMinum.length, 1),
      specific_times: this.waktuMinum.length > 0 ? this.waktuMinum : null,
      days_of_week: this.hariDalamMinggu.length > 0 ? this.hariDalamMinggu : null,
      interval_hours: this.intervalJam,
      start_date: this.tanggalMulai,
      end_date: this.tanggalSelesai,
    };
  }

  private isTanggalValid(tanggal: string): boolean {
    return isTanggalKalender(tanggal);
  }
}
