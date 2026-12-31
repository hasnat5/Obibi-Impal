import { createClient } from '@/lib/supabase/server';
import type {
  UserMedicationStats,
  MedicationAdherence,
} from '@/lib/types/database.types';

/**
 * Service for medication statistics and analytics
 */
export class StatisticsService {
  /**
   * Get user medication statistics
   */
  static async getUserStats(): Promise<UserMedicationStats> {
    const supabase = await createClient();
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('User not authenticated');

    const { data, error } = await supabase.rpc('get_user_medication_stats', {
      target_user_id: user.id,
    });

    if (error) throw error;
    return data;
  }

  /**
   * Get medication adherence
   */
  static async getMedicationAdherence(): Promise<MedicationAdherence[]> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('v_medication_adherence')
      .select('*')
      .order('adherence_percentage', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Get adherence rate by date range
   */
  static async getAdherenceByDateRange(
    startDate: string,
    endDate: string
  ): Promise<{ date: string; taken: number; total: number; rate: number }[]> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('reminders')
      .select('scheduled_date, status')
      .gte('scheduled_date', startDate)
      .lte('scheduled_date', endDate)
      .in('status', ['taken', 'missed']);

    if (error) throw error;

    // Group by date and calculate adherence
    const grouped = (data || []).reduce((acc, reminder) => {
      const date = reminder.scheduled_date;
      if (!acc[date]) {
        acc[date] = { taken: 0, total: 0 };
      }
      acc[date].total++;
      if (reminder.status === 'taken') {
        acc[date].taken++;
      }
      return acc;
    }, {} as Record<string, { taken: number; total: number }>);

    return Object.entries(grouped).map(([date, stats]) => ({
      date,
      taken: stats.taken,
      total: stats.total,
      rate: stats.total > 0 ? (stats.taken / stats.total) * 100 : 0,
    }));
  }
}
