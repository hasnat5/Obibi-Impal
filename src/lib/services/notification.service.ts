/**
 * Service untuk mengelola browser notifications
 */
export class NotificationService {
  private static readonly PERMISSION_KEY = 'obibi_notification_permission';
  private static readonly PERMISSION_ASKED_KEY = 'obibi_notification_asked';

  /**
   * Cek apakah browser support notifications
   */
  static isSupported(): boolean {
    return 'Notification' in window;
  }

  /**
   * Get current permission status
   */
  static getPermissionStatus(): NotificationPermission {
    if (!this.isSupported()) {
      return 'denied';
    }
    return Notification.permission;
  }

  /**
   * Cek apakah user sudah pernah ditanyakan permission
   */
  static hasBeenAsked(): boolean {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(this.PERMISSION_ASKED_KEY) === 'true';
  }

  /**
   * Mark bahwa user sudah ditanyakan permission
   */
  static markAsAsked(): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(this.PERMISSION_ASKED_KEY, 'true');
  }

  /**
   * Request notification permission dari user
   */
  static async requestPermission(): Promise<NotificationPermission> {
    if (!this.isSupported()) {
      console.warn('Browser tidak support notifications');
      return 'denied';
    }

    try {
      const permission = await Notification.requestPermission();
      localStorage.setItem(this.PERMISSION_KEY, permission);
      this.markAsAsked();
      return permission;
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return 'denied';
    }
  }

  /**
   * Show notification untuk reminder minum obat
   */
  static async showMedicationReminder(data: {
    medicationName: string;
    dosage: string;
    time: string;
    reminderId: string;
  }): Promise<void> {
    if (!this.isSupported() || this.getPermissionStatus() !== 'granted') {
      console.warn('Notification permission not granted');
      return;
    }

    try {
      const notification = new Notification('🔔 Waktunya Minum Obat!', {
        body: `${data.medicationName} - ${data.dosage}\nJadwal: ${data.time}`,
        icon: '/assets/img/logo/logo.png',
        badge: '/assets/img/logo/logo.png',
        tag: `medication-${data.reminderId}`,
        requireInteraction: true,
        data: {
          reminderId: data.reminderId,
          type: 'medication-reminder',
        },
      });

      // Handle notification click
      notification.onclick = () => {
        window.focus();
        // Navigate ke halaman medications atau reminders
        window.location.href = '/medications';
        notification.close();
      };

      // Auto close setelah 30 detik jika tidak di-interact
      setTimeout(() => {
        notification.close();
      }, 30000);
    } catch (error) {
      console.error('Error showing notification:', error);
    }
  }

  /**
   * Show generic notification
   */
  static async showNotification(
    title: string,
    options?: NotificationOptions
  ): Promise<void> {
    if (!this.isSupported() || this.getPermissionStatus() !== 'granted') {
      console.warn('Notification permission not granted');
      return;
    }

    try {
      new Notification(title, {
        icon: '/assets/img/logo/logo.png',
        ...options,
      });
    } catch (error) {
      console.error('Error showing notification:', error);
    }
  }

  /**
   * Schedule notification untuk reminder
   * (Untuk production, sebaiknya gunakan service worker)
   */
  static scheduleReminder(reminder: {
    id: string;
    medicationName: string;
    dosage: string;
    scheduledTime: Date;
  }): void {
    const now = new Date();
    const timeUntilReminder = reminder.scheduledTime.getTime() - now.getTime();

    if (timeUntilReminder <= 0) {
      // Jika waktu sudah lewat, show langsung
      this.showMedicationReminder({
        medicationName: reminder.medicationName,
        dosage: reminder.dosage,
        time: reminder.scheduledTime.toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false, // Format 24 jam
        }),
        reminderId: reminder.id,
      });
    } else if (timeUntilReminder <= 24 * 60 * 60 * 1000) {
      // Schedule hanya jika dalam 24 jam ke depan
      setTimeout(() => {
        this.showMedicationReminder({
          medicationName: reminder.medicationName,
          dosage: reminder.dosage,
          time: reminder.scheduledTime.toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false, // Format 24 jam
          }),
          reminderId: reminder.id,
        });
      }, timeUntilReminder);
    }
  }

  /**
   * Clear all scheduled notifications
   */
  static clearAllNotifications(): void {
    // Note: Browser API tidak bisa clear setTimeout yang sudah dibuat
    // Untuk production, gunakan service worker dengan Notification API
    if (this.isSupported()) {
      // Close all visible notifications
      if ('getNotifications' in window.Notification) {
        navigator.serviceWorker.ready.then((registration) => {
          registration.getNotifications().then((notifications) => {
            notifications.forEach((notification) => notification.close());
          });
        });
      }
    }
  }

  /**
   * Reset onboarding state (for debugging)
   * Usage: Run this in browser console to show onboarding again
   * NotificationService.resetOnboarding()
   */
  static resetOnboarding(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(this.PERMISSION_ASKED_KEY);
    localStorage.removeItem(this.PERMISSION_KEY);
    console.log('✅ Onboarding state reset. Refresh page to see onboarding again.');
  }
}
