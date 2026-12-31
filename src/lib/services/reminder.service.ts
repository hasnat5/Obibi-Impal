import { createClient } from '@/lib/supabase/server';
import type {
  Reminder,
  UpdateReminderInput,
  UpcomingReminder,
} from '@/lib/types/database.types';
import { MedicationService } from './medication.service';

/**
 * Service for managing reminders
 */
export class ReminderService {
  /**
   * Get upcoming reminders (next 24 hours)
   */
  static async getUpcomingReminders(): Promise<UpcomingReminder[]> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('v_upcoming_reminders')
      .select('*');

    if (error) throw error;
    return data || [];
  }

  /**
   * Get reminders for today
   */
  static async getTodayReminders(): Promise<Reminder[]> {
    const supabase = await createClient();
    const { getLocalDateString } = await import('@/lib/utils');
    
    const today = getLocalDateString();
    
    const { data, error } = await supabase
      .from('reminders')
      .select(`
        *,
        medication:medications (*)
      `)
      .eq('scheduled_date', today)
      .order('reminder_time', { ascending: true });

    if (error) throw error;
    return data || [];
  }

  /**
   * Get reminders by date range
   */
  static async getRemindersByDateRange(startDate: string, endDate: string): Promise<Reminder[]> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('reminders')
      .select(`
        *,
        medication:medications (*)
      `)
      .gte('scheduled_date', startDate)
      .lte('scheduled_date', endDate)
      .order('reminder_time', { ascending: true });

    if (error) throw error;
    return data || [];
  }

  /**
   * Mark reminder as taken
   */
  static async markAsTaken(
    reminderId: string,
    quantity?: number,
    notes?: string
  ): Promise<Reminder> {
    const supabase = await createClient();
    
    // Update reminder status
    const { data: reminder, error } = await supabase
      .from('reminders')
      .update({
        status: 'taken',
        taken_at: new Date().toISOString(),
        taken_quantity: quantity || 1,
        notes: notes,
      })
      .eq('id', reminderId)
      .select()
      .single();

    if (error) throw error;

    // Log the action
    await this.logReminderAction(reminderId, 'taken');

    // Decrease medication stock
    if (reminder.medication_id) {
      await MedicationService.decreaseStock(reminder.medication_id, quantity || 1);
    }

    return reminder;
  }

  /**
   * Mark reminder as skipped
   */
  static async markAsSkipped(reminderId: string, notes?: string): Promise<Reminder> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('reminders')
      .update({
        status: 'skipped',
        notes: notes,
      })
      .eq('id', reminderId)
      .select()
      .single();

    if (error) throw error;

    await this.logReminderAction(reminderId, 'skipped');

    return data;
  }

  /**
   * Update reminder
   */
  static async updateReminder(
    id: string,
    input: UpdateReminderInput
  ): Promise<Reminder> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('reminders')
      .update(input)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Log reminder action
   */
  static async logReminderAction(
    reminderId: string,
    action: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    const supabase = await createClient();
    
    const { error } = await supabase
      .from('reminder_logs')
      .insert({
        reminder_id: reminderId,
        action: action,
        metadata: metadata,
        device_info: {
          userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : null,
          platform: typeof window !== 'undefined' ? window.navigator.platform : null,
        },
      });

    if (error) console.error('Failed to log reminder action:', error);
  }

  /**
   * Mark missed reminders
   */
  static async markMissedReminders(): Promise<number> {
    const supabase = await createClient();
    
    const { data, error } = await supabase.rpc('mark_missed_reminders');

    if (error) throw error;
    return data || 0;
  }
}
