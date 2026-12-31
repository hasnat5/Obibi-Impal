'use client';

import { useEffect, useCallback, useState } from 'react';
import { NotificationService } from '@/lib/services/notification.service';
import type { UpcomingReminder } from '@/lib/types/database.types';

/**
 * Hook untuk mengelola medication reminders dan notifikasi
 */
export function useMedicationReminders() {
  const [isPermissionGranted, setIsPermissionGranted] = useState(false);
  const [reminders, setReminders] = useState<UpcomingReminder[]>([]);

  // Cek permission status
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const permission = NotificationService.getPermissionStatus();
    setIsPermissionGranted(permission === 'granted');
  }, []);

  /**
   * Load upcoming reminders
   */
  const loadReminders = useCallback(async () => {
    try {
      const response = await fetch('/api/reminders/upcoming');
      if (response.ok) {
        const data = await response.json();
        setReminders(data);
        return data;
      }
    } catch (error) {
      console.error('Error loading reminders:', error);
    }
    return [];
  }, []);

  /**
   * Schedule notifications untuk upcoming reminders
   */
  const scheduleNotifications = useCallback((reminders: UpcomingReminder[]) => {
    if (!isPermissionGranted) return;

    reminders.forEach((reminder) => {
      // Parse reminder time (format: HH:MM:SS or HH:MM)
      const today = new Date();
      const [hours, minutes] = reminder.reminder_time.split(':').map(Number);
      const scheduledTime = new Date();
      scheduledTime.setHours(hours, minutes, 0, 0);
      
      // Jika waktu sudah lewat hari ini, schedule untuk besok
      if (scheduledTime < today) {
        scheduledTime.setDate(scheduledTime.getDate() + 1);
      }
      
      NotificationService.scheduleReminder({
        id: reminder.id,
        medicationName: reminder.medication_name,
        dosage: reminder.dosage && reminder.dosage_unit 
          ? `${reminder.dosage} ${reminder.dosage_unit}`
          : reminder.dosage || 'As prescribed',
        scheduledTime,
      });
    });
  }, [isPermissionGranted]);

  /**
   * Initialize reminders (load dan schedule)
   */
  const initializeReminders = useCallback(async () => {
    const upcomingReminders = await loadReminders();
    if (upcomingReminders.length > 0) {
      scheduleNotifications(upcomingReminders);
    }
  }, [loadReminders, scheduleNotifications]);

  /**
   * Request permission untuk notifications
   */
  const requestPermission = useCallback(async () => {
    const permission = await NotificationService.requestPermission();
    setIsPermissionGranted(permission === 'granted');
    
    if (permission === 'granted') {
      // Schedule existing reminders setelah permission granted
      await initializeReminders();
    }
    
    return permission;
  }, [initializeReminders]);

  /**
   * Show test notification
   */
  const showTestNotification = useCallback(async () => {
    await NotificationService.showMedicationReminder({
      medicationName: 'Paracetamol',
      dosage: '500mg',
      time: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false, // Format 24 jam
      }),
      reminderId: 'test',
    });
  }, []);

  // Auto-load reminders saat component mount
  useEffect(() => {
    if (isPermissionGranted) {
      initializeReminders();
      
      // Refresh reminders setiap 5 menit
      const interval = setInterval(initializeReminders, 5 * 60 * 1000);
      
      return () => clearInterval(interval);
    }
  }, [isPermissionGranted, initializeReminders]);

  return {
    isPermissionGranted,
    reminders,
    requestPermission,
    loadReminders,
    scheduleNotifications,
    initializeReminders,
    showTestNotification,
  };
}
