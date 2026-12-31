// Database Types for Supabase
export type FrequencyType = 'daily' | 'weekly' | 'specific_days' | 'interval' | 'as_needed';
export type ReminderStatus = 'pending' | 'sent' | 'taken' | 'skipped' | 'missed';
export type ReminderAction = 'created' | 'sent' | 'opened' | 'taken' | 'skipped' | 'missed' | 'snoozed';

export interface UserProfile {
  id: string;
  full_name: string | null;
  phone_number: string | null;
  timezone: string;
  notification_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface Medication {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  dosage: string | null;
  dosage_unit: string | null;
  stock_quantity: number;
  stock_alert_threshold: number;
  instructions: string | null;
  side_effects: string | null;
  color: string | null;
  icon: string | null;
  created_at: string;
  updated_at: string;
}

export interface MedicationSchedule {
  id: string;
  medication_id: string;
  frequency_type: FrequencyType;
  times_per_day: number;
  specific_times: string[] | null; // time format: ['08:00', '14:00']
  days_of_week: number[] | null; // [0,1,2,3,4,5,6]
  interval_hours: number | null;
  start_date: string; // date format: 'YYYY-MM-DD'
  end_date: string | null;
  is_active: boolean;
  reminder_minutes_before: number;
  created_at: string;
  updated_at: string;
}

export interface Reminder {
  id: string;
  schedule_id: string;
  user_id: string;
  medication_id: string;
  reminder_time: string; // timestamp with timezone
  scheduled_date: string; // date format: 'YYYY-MM-DD'
  status: ReminderStatus;
  taken_at: string | null;
  taken_quantity: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReminderLog {
  id: string;
  reminder_id: string;
  action: ReminderAction;
  timestamp: string;
  device_info: Record<string, any> | null;
  metadata: Record<string, any> | null;
}

// View types
export interface UpcomingReminder {
  id: string;
  reminder_time: string;
  status: ReminderStatus;
  taken_at: string | null;
  notes: string | null;
  medication_name: string;
  dosage: string | null;
  dosage_unit: string | null;
  instructions: string | null;
  color: string | null;
  user_name: string | null;
}

export interface MedicationAdherence {
  user_id: string;
  medication_id: string;
  medication_name: string;
  times_taken: number;
  times_missed: number;
  times_skipped: number;
  total_scheduled: number;
  adherence_percentage: number;
}

export interface UserMedicationStats {
  total_medications: number;
  active_schedules: number;
  today_reminders: number;
  taken_today: number;
  skipped_today: number;
  missed_today: number;
  pending_today: number;
  adherence_rate_7days: number;
  adherence_rate_30days: number;
  total_taken: number;
  total_skipped: number;
  total_missed: number;
  total_reminders: number;
}

// Form types
export interface CreateMedicationInput {
  name: string;
  description?: string;
  dosage?: string;
  dosage_unit?: string;
  stock_quantity?: number;
  stock_alert_threshold?: number;
  instructions?: string;
  side_effects?: string;
  color?: string;
  icon?: string;
}

export interface CreateScheduleInput {
  medication_id: string;
  frequency_type: FrequencyType;
  times_per_day?: number;
  specific_times?: string[];
  days_of_week?: number[];
  interval_hours?: number;
  start_date: string;
  end_date?: string;
  reminder_minutes_before?: number;
}

export interface UpdateReminderInput {
  status?: ReminderStatus;
  taken_at?: string;
  taken_quantity?: number;
  notes?: string;
}

// Combined types for UI
export interface ReminderWithMedication extends Reminder {
  medication: Medication;
}

export interface MedicationWithSchedules extends Medication {
  medication_schedules: MedicationSchedule[];
}
