import type { SupabaseClient } from "@supabase/supabase-js";
import type { MedicationSchedule } from "@/lib/types/database.types";
import { JadwalObat, type DataFormJadwal, type KesalahanValidasi } from "@/lib/models/jadwal-obat";
import { Reminder } from "@/lib/models/reminder";

export type HasilTambahJadwal =
  | { status: "berhasil"; jadwal: MedicationSchedule; jumlahReminder: number }
  | { status: "berhasil_tanpa_reminder"; jadwal: MedicationSchedule; peringatan: string }
  | { status: "tidak_valid"; kesalahan: KesalahanValidasi[] }
  | { status: "gagal_simpan"; pesan: string };

/**
 * Controller (diagram kelas): JadwalObatController
 * Menjalankan use case Input Jadwal Minum Obat:
 * validasi -> simpan jadwal -> bentuk reminder, beserta tiga alternative flow pada skenario.
 */
export class JadwalObatController {
  constructor(
    private readonly db: SupabaseClient,
    private readonly hariIni: () => string,
  ) {}

  public async tambahJadwal(data: DataFormJadwal): Promise<HasilTambahJadwal> {
    const jadwal = JadwalObat.dariForm(data);

    // Alternative flow 1: data tidak valid -> tidak disimpan
    const kesalahan = jadwal.validasi();
    if (kesalahan.length > 0) {
      return { status: "tidak_valid", kesalahan };
    }

    // Alternative flow 2: penyimpanan gagal -> pengingat tidak dibuat
    let tersimpan: MedicationSchedule;
    try {
      tersimpan = await jadwal.simpan(this.db);
    } catch (error) {
      console.error("[JadwalObatController] gagal menyimpan jadwal:", error);
      return { status: "gagal_simpan", pesan: "Gagal menyimpan jadwal, coba lagi." };
    }

    // Alternative flow 3: jadwal sudah tersimpan tetapi pengingat gagal dibentuk
    try {
      const jumlahReminder = await this.buatReminderOtomatis();
      return { status: "berhasil", jadwal: tersimpan, jumlahReminder };
    } catch (error) {
      console.error("[JadwalObatController] gagal membentuk reminder:", error);
      return {
        status: "berhasil_tanpa_reminder",
        jadwal: tersimpan,
        peringatan: "Jadwal tersimpan. Pengingat akan dibuat otomatis oleh sistem pada pembaruan berikutnya.",
      };
    }
  }

  private async buatReminderOtomatis(): Promise<number> {
    return Reminder.buatUntukTanggal(this.db, this.hariIni());
  }
}
