/**
 * Service Worker Registration & Push Notification Service
 * Enables background notifications even when browser is closed
 */

export class ServiceWorkerService {
  private static registration: ServiceWorkerRegistration | null = null;

  /**
   * Check if browser supports service workers
   */
  static isSupported(): boolean {
    return 'serviceWorker' in navigator && 'PushManager' in window;
  }

  /**
   * Register service worker
   */
  static async register(): Promise<ServiceWorkerRegistration | null> {
    if (!this.isSupported()) {
      console.warn('Service Worker not supported in this browser');
      return null;
    }

    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      });

      console.log('✅ Service Worker registered:', registration.scope);
      this.registration = registration;

      // Wait for service worker to be ready
      await navigator.serviceWorker.ready;
      console.log('✅ Service Worker ready');

      return registration;
    } catch (error) {
      console.error('❌ Service Worker registration failed:', error);
      return null;
    }
  }

  /**
   * Get current service worker registration
   */
  static async getRegistration(): Promise<ServiceWorkerRegistration | null> {
    if (this.registration) return this.registration;

    if (!this.isSupported()) return null;

    try {
      this.registration = await navigator.serviceWorker.ready;
      return this.registration;
    } catch (error) {
      console.error('Error getting service worker registration:', error);
      return null;
    }
  }

  /**
   * Subscribe to push notifications
   */
  static async subscribeToPush(): Promise<PushSubscription | null> {
    const registration = await this.getRegistration();
    if (!registration) return null;

    try {
      // Check if already subscribed
      let subscription = await registration.pushManager.getSubscription();
      
      if (subscription) {
        console.log('Already subscribed to push notifications');
        return subscription;
      }

      // VAPID public key - MUST be set in .env.local
      // Generate with: npx web-push generate-vapid-keys
      // Then add NEXT_PUBLIC_VAPID_PUBLIC_KEY to .env.local
      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      
      if (!vapidPublicKey) {
        throw new Error('VAPID public key not configured. Please set NEXT_PUBLIC_VAPID_PUBLIC_KEY in .env.local');
      }

      const convertedVapidKey = this.urlBase64ToUint8Array(vapidPublicKey);

      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: convertedVapidKey as BufferSource,
      });

      console.log('✅ Subscribed to push notifications');
      
      // Send subscription to backend
      await this.sendSubscriptionToBackend(subscription);

      return subscription;
    } catch (error) {
      console.error('❌ Failed to subscribe to push:', error);
      return null;
    }
  }

  /**
   * Unsubscribe from push notifications
   */
  static async unsubscribeFromPush(): Promise<boolean> {
    const registration = await this.getRegistration();
    if (!registration) return false;

    try {
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();
        console.log('✅ Unsubscribed from push notifications');
        
        // Remove subscription from backend
        await this.removeSubscriptionFromBackend(subscription);
        return true;
      }
      return false;
    } catch (error) {
      console.error('❌ Failed to unsubscribe from push:', error);
      return false;
    }
  }

  /**
   * Check if user is subscribed to push notifications
   */
  static async isSubscribed(): Promise<boolean> {
    const registration = await this.getRegistration();
    if (!registration) return false;

    try {
      const subscription = await registration.pushManager.getSubscription();
      return subscription !== null;
    } catch (error) {
      return false;
    }
  }

  /**
   * Send subscription to backend
   */
  private static async sendSubscriptionToBackend(subscription: PushSubscription): Promise<void> {
    try {
      await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(subscription),
      });
    } catch (error) {
      console.error('Failed to send subscription to backend:', error);
    }
  }

  /**
   * Remove subscription from backend
   */
  private static async removeSubscriptionFromBackend(subscription: PushSubscription): Promise<void> {
    try {
      await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(subscription),
      });
    } catch (error) {
      console.error('Failed to remove subscription from backend:', error);
    }
  }

  /**
   * Convert VAPID key from base64 to Uint8Array
   */
  private static urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  /**
   * Request periodic background sync (if supported)
   */
  static async requestPeriodicSync(): Promise<boolean> {
    const registration = await this.getRegistration();
    if (!registration) return false;

    // @ts-ignore - Periodic Background Sync is experimental
    if ('periodicSync' in registration) {
      try {
        // @ts-ignore
        await registration.periodicSync.register('check-reminders', {
          minInterval: 60 * 60 * 1000, // 1 hour
        });
        console.log('✅ Periodic background sync registered');
        return true;
      } catch (error) {
        console.warn('Periodic background sync not available:', error);
        return false;
      }
    }
    return false;
  }
}
