# Sistem Notifikasi Obibi

Sistem notifikasi desktop untuk pengingat minum obat yang dibangun menggunakan Browser Notification API.

## 📁 File yang Dibuat

### 1. **Notification Service** (`src/lib/services/notification.service.ts`)
Service utama untuk mengelola browser notifications:
- ✅ Check browser support
- ✅ Request permission dari user
- ✅ Show notification untuk reminder minum obat
- ✅ Schedule notification berdasarkan waktu
- ✅ Simpan status permission di localStorage

### 2. **Notification Onboarding Component** (`src/components/core/notification-onboarding.tsx`)
Dialog onboarding yang muncul saat pertama kali user masuk:
- ✅ Otomatis muncul jika belum pernah ditanyakan
- ✅ Tampilan menarik dengan benefit points
- ✅ Skip option tersedia
- ✅ Test notification setelah permission granted

### 3. **Notification Settings Component** (`src/components/core/notification-settings.tsx`)
Panel pengaturan notifikasi di halaman settings:
- ✅ Toggle on/off notifications
- ✅ Status badge (Aktif/Nonaktif)
- ✅ Counter reminder aktif
- ✅ Test notification button
- ✅ Instruksi penggunaan

### 4. **Medication Reminders Hook** (`src/hooks/use-medication-reminders.ts`)
Custom React hook untuk integrasi notifikasi dengan reminder:
- ✅ Check permission status
- ✅ Load upcoming reminders
- ✅ Schedule notifications otomatis
- ✅ Auto-refresh setiap 5 menit
- ✅ Test notification

### 5. **API Endpoint** (`src/app/api/reminders/upcoming/route.ts`)
Endpoint untuk mengambil upcoming reminders (24 jam ke depan)

## 🚀 Cara Kerja

### 1. **Onboarding Flow**
```
User masuk aplikasi pertama kali
         ↓
Cek: Browser support? Permission status?
         ↓
Jika belum pernah ditanyakan → Show dialog
         ↓
User klik "Izinkan" → Request permission
         ↓
Permission granted → Show test notification
         ↓
Status disimpan di localStorage
```

### 2. **Notification Scheduling**
```
Load upcoming reminders dari API
         ↓
Filter reminders dalam 24 jam
         ↓
Schedule setTimeout untuk setiap reminder
         ↓
Saat waktu tiba → Show notification
         ↓
User klik notification → Navigate ke /medications
```

### 3. **Permission Storage**
```typescript
// Check status
NotificationService.getPermissionStatus() // 'granted' | 'denied' | 'default'

// Check sudah ditanyakan?
NotificationService.hasBeenAsked() // true | false

// Mark sebagai sudah ditanyakan
NotificationService.markAsAsked()
```

## 📝 Cara Menggunakan

### Menampilkan Notifikasi
```typescript
import { NotificationService } from '@/lib/services';

// Show medication reminder
await NotificationService.showMedicationReminder({
  medicationName: 'Paracetamol',
  dosage: '500mg',
  time: '08:00',
  reminderId: 'reminder-123'
});

// Show generic notification
await NotificationService.showNotification(
  'Judul Notifikasi',
  { body: 'Isi pesan' }
);
```

### Menggunakan Hook
```typescript
'use client';

import { useMedicationReminders } from '@/hooks/use-medication-reminders';

function MyComponent() {
  const {
    isPermissionGranted,
    reminders,
    requestPermission,
    showTestNotification
  } = useMedicationReminders();

  return (
    <div>
      <p>Permission: {isPermissionGranted ? 'Granted' : 'Not Granted'}</p>
      <p>Upcoming reminders: {reminders.length}</p>
      <button onClick={requestPermission}>Request Permission</button>
      <button onClick={showTestNotification}>Test</button>
    </div>
  );
}
```

## 🎯 Features

### ✅ Yang Sudah Dibuat
1. **Onboarding Dialog** - Muncul otomatis saat pertama kali
2. **Permission Management** - Request dan track status permission
3. **Notification Scheduling** - Auto-schedule berdasarkan reminder
4. **Settings Panel** - Toggle dan manage notifications
5. **Test Notification** - Untuk testing fitur
6. **localStorage Persistence** - Tidak tanya berulang kali
7. **Browser Support Check** - Validasi browser capability
8. **Auto-refresh Reminders** - Update setiap 5 menit

### 🔄 Limitasi & Catatan
1. **setTimeout Limitation**: Saat ini menggunakan `setTimeout` yang akan hilang jika browser ditutup. Untuk production, sebaiknya gunakan **Service Worker** dengan Persistent Notification.
   
2. **24 Hour Window**: Hanya schedule notification untuk 24 jam ke depan untuk menghindari memory leak.

3. **Browser Compatibility**: 
   - ✅ Chrome/Edge/Opera
   - ✅ Firefox
   - ✅ Safari (terbatas)
   - ❌ iOS Safari (tidak support)

## 🔮 Rekomendasi untuk Production

### 1. **Implementasi Service Worker**
```typescript
// public/service-worker.js
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.openWindow('/medications')
  );
});

// Schedule with Service Worker
navigator.serviceWorker.ready.then((registration) => {
  registration.showNotification('Title', options);
});
```

### 2. **Backend Scheduling**
Gunakan cron job atau scheduled task di backend untuk trigger notifikasi:
```typescript
// Contoh: Vercel Cron atau AWS EventBridge
export async function GET() {
  const reminders = await getUpcomingReminders();
  
  // Send push notification via web push protocol
  await sendWebPushNotification(reminders);
}
```

### 3. **Web Push API**
Implementasi full web push dengan VAPID keys untuk reliability lebih tinggi.

## 📱 Testing

1. **Test di Settings Page**: 
   - Buka `/settings`
   - Tab "Notifications"
   - Klik "Test Notifikasi"

2. **Test Onboarding**:
   - Clear localStorage
   - Refresh halaman
   - Dialog akan muncul otomatis

3. **Test Permission**:
   ```javascript
   // Di browser console
   localStorage.clear();
   location.reload();
   ```

## 🎨 UI/UX Highlights

- **Non-intrusive**: Hanya tanya sekali
- **Clear Benefits**: Explain kenapa perlu izin
- **Skip Option**: User bisa lewati
- **Visual Feedback**: Badge status, test notification
- **Helpful Instructions**: Cara disable di browser

## 🔧 Troubleshooting

**Q: Notifikasi tidak muncul?**
- Check permission di browser settings
- Pastikan notification tidak di-block di OS level
- Test dengan button "Test Notifikasi"

**Q: Dialog onboarding tidak muncul?**
- Check localStorage: `obibi_notification_asked`
- Clear localStorage dan refresh

**Q: Reminder tidak schedule?**
- Check permission status: `NotificationService.getPermissionStatus()`
- Check upcoming reminders di `/api/reminders/upcoming`
- Lihat console untuk error logs

---

**Dibuat untuk**: Obibi - Medication Reminder & Health Assistant
**Teknologi**: Next.js 14, TypeScript, Browser Notification API
