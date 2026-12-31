import { createClient } from '@/lib/supabase/server';
import type {
  Medication,
  CreateMedicationInput,
} from '@/lib/types/database.types';

/**
 * Service for managing medications
 */
export class MedicationService {
  /**
   * Get all medications for current user
   */
  static async getMedications(): Promise<Medication[]> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('medications')
      .select('*')
      .order('name', { ascending: true });

    if (error) throw error;
    return data || [];
  }

  /**
   * Get single medication by ID
   */
  static async getMedicationById(id: string): Promise<Medication | null> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('medications')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Get medication with its schedules
   */
  static async getMedicationWithSchedules(id: string) {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('medications')
      .select(`
        *,
        medication_schedules (*)
      `)
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Create new medication
   */
  static async createMedication(input: CreateMedicationInput): Promise<Medication> {
    const supabase = await createClient();
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('User not authenticated');

    const { data, error } = await supabase
      .from('medications')
      .insert({
        ...input,
        user_id: user.id,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Update medication
   */
  static async updateMedication(
    id: string,
    input: Partial<CreateMedicationInput>
  ): Promise<Medication> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('medications')
      .update(input)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Delete medication
   */
  static async deleteMedication(id: string): Promise<void> {
    const supabase = await createClient();
    
    const { error } = await supabase
      .from('medications')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }

  /**
   * Update medication stock
   */
  static async updateStock(id: string, quantity: number): Promise<Medication> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('medications')
      .update({ stock_quantity: quantity })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Decrease medication stock (when taken)
   */
  static async decreaseStock(id: string, amount: number = 1): Promise<Medication> {
    const supabase = await createClient();
    
    // Get current stock
    const { data: med } = await supabase
      .from('medications')
      .select('stock_quantity')
      .eq('id', id)
      .single();

    if (!med) throw new Error('Medication not found');

    const newQuantity = Math.max(0, med.stock_quantity - amount);

    const { data, error } = await supabase
      .from('medications')
      .update({ stock_quantity: newQuantity })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Get medications with low stock
   */
  static async getLowStockMedications(): Promise<Medication[]> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('medications')
      .select('*')
      .lte('stock_quantity', supabase.rpc('stock_alert_threshold'))
      .order('stock_quantity', { ascending: true });

    if (error) throw error;
    return data || [];
  }
}
