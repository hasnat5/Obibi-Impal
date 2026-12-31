import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Entity (diagram kelas): Reminder  ->  tabel reminders
 * Pengingat dibentuk oleh fungsi basis data generate_daily_reminders, yang juga dijalankan
 * cron job harian. Pada use case Input Jadwal Minum Obat, pembentukan dipicu langsung
 * agar jadwal baru sudah punya pengingat untuk hari ini.
 */
export class Reminder {
  public static async buatUntukTanggal(db: SupabaseClient, tanggal: string): Promise<number> {
    const { data, error } = await db.rpc("generate_daily_reminders", { target_date: tanggal });
    if (error) {
      throw new Error(error.message);
    }
    return typeof data === "number" ? data : 0;
  }
}
