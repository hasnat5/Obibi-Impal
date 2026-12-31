// Service Worker for Obibi - Medication Reminders
// This enables push notifications even when browser is closed

const CACHE_NAME = 'obibi-v1';
const CACHE_URLS = [
  '/',
  '/reminders',
  '/medications',
];

// Install event - cache resources
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] Caching app shell');
      return cache.addAll(CACHE_URLS);
    })
  );
  self.skipWaiting();
});

// Activate event - cleanup old caches
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[Service Worker] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Push event - receive push notification from server
self.addEventListener('push', (event) => {
  console.log('[Service Worker] Push received:', event);
  
  let data = {
    title: 'Waktunya Minum Obat! 💊',
    body: 'Anda memiliki jadwal minum obat',
    icon: '/assets/img/logo/logo.png',
    badge: '/assets/img/logo/logo.png',
  };

  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      console.error('[Service Worker] Error parsing push data:', e);
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || '/assets/img/logo/logo.png',
    badge: data.badge || '/assets/img/logo/logo.png',
    vibrate: [200, 100, 200],
    tag: data.tag || 'medication-reminder',
    requireInteraction: true,
    data: {
      url: data.url || '/reminders',
      reminderId: data.reminderId,
    },
    actions: [
      {
        action: 'taken',
        title: '✓ Sudah Minum',
      },
      {
        action: 'skip',
        title: '⊗ Lewati',
      },
    ],
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Notification click event
self.addEventListener('notificationclick', (event) => {
  console.log('[Service Worker] Notification clicked:', event);
  
  event.notification.close();

  if (event.action === 'taken') {
    // Mark as taken
    event.waitUntil(
      fetch(`/api/reminders/${event.notification.data.reminderId}/taken`, {
        method: 'POST',
      }).then(() => {
        console.log('[Service Worker] Reminder marked as taken');
      })
    );
  } else if (event.action === 'skip') {
    // Mark as skipped
    event.waitUntil(
      fetch(`/api/reminders/${event.notification.data.reminderId}/skip`, {
        method: 'POST',
      }).then(() => {
        console.log('[Service Worker] Reminder marked as skipped');
      })
    );
  } else {
    // Open app
    event.waitUntil(
      clients.openWindow(event.notification.data.url || '/reminders')
    );
  }
});

// Periodic Background Sync (for browsers that support it)
// This will check for upcoming reminders periodically
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-reminders') {
    console.log('[Service Worker] Periodic sync: checking reminders');
    event.waitUntil(checkAndScheduleReminders());
  }
});

async function checkAndScheduleReminders() {
  try {
    const response = await fetch('/api/reminders/upcoming');
    const reminders = await response.json();
    
    console.log('[Service Worker] Found reminders:', reminders.length);
    
    // Schedule notifications for upcoming reminders
    // Note: This is limited - better to use server push
    reminders.forEach((reminder) => {
      const reminderTime = new Date(reminder.reminder_time);
      const now = new Date();
      const timeUntil = reminderTime - now;
      
      // Only schedule if within next hour
      if (timeUntil > 0 && timeUntil < 60 * 60 * 1000) {
        setTimeout(() => {
          self.registration.showNotification('Waktunya Minum Obat! 💊', {
            body: `${reminder.medication_name} - ${reminder.dosage}`,
            icon: '/assets/img/logo/logo.png',
            tag: `reminder-${reminder.id}`,
            requireInteraction: true,
          });
        }, timeUntil);
      }
    });
  } catch (error) {
    console.error('[Service Worker] Error checking reminders:', error);
  }
}
