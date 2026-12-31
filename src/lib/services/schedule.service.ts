import { createClient } from '@/lib/supabase/server';
import type {
  MedicationSchedule,
  CreateScheduleInput,
} from '@/lib/types/database.types';

/**
 * Service for managing medication schedules
 */
export class ScheduleService {
  /**
   * Get all schedules for a medication
   */
  static async getSchedulesByMedication(medicationId: string): Promise<MedicationSchedule[]> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('medication_schedules')
      .select('*')
      .eq('medication_id', medicationId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Create new schedule
   */
  static async createSchedule(input: CreateScheduleInput): Promise<MedicationSchedule> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('medication_schedules')
      .insert(input)
      .select()
      .single();

    if (error) throw error;

    // Generate reminders for today and upcoming days
    await this.generateRemindersForSchedule(data.id);

    return data;
  }

  /**
   * Update schedule
   */
  static async updateSchedule(
    id: string,
    input: Partial<CreateScheduleInput>
  ): Promise<MedicationSchedule> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('medication_schedules')
      .update(input)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    // Regenerate reminders if schedule changed
    await this.generateRemindersForSchedule(id);

    return data;
  }

  /**
   * Delete schedule
   */
  static async deleteSchedule(id: string): Promise<void> {
    const supabase = await createClient();
    
    const { error } = await supabase
      .from('medication_schedules')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }

  /**
   * Toggle schedule active status
   */
  static async toggleSchedule(id: string, isActive: boolean): Promise<MedicationSchedule> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('medication_schedules')
      .update({ is_active: isActive })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Generate reminders for a specific schedule
   */
  static async generateRemindersForSchedule(scheduleId: string): Promise<void> {
    const supabase = await createClient();
    const { getLocalDateString } = await import('@/lib/utils');
    
    // Call the database function to generate reminders for today
    const { error } = await supabase.rpc('generate_daily_reminders', {
      target_date: getLocalDateString(),
    });
    
    if (error) {
      console.error('Error generating reminders:', error);
      throw error;
    }
  }

  /**
   * Generate reminders for all active schedules
   */
  static async generateDailyReminders(targetDate?: string): Promise<number> {
    const supabase = await createClient();
    const { getLocalDateString } = await import('@/lib/utils');
    
    const { data, error } = await supabase.rpc('generate_daily_reminders', {
      target_date: targetDate || getLocalDateString(),
    });

    if (error) throw error;
    return data || 0;
  }
}
