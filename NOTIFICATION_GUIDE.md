# 🔔 Panduan Sistem Notifikasi Obibi

## 📋 Ringkasan

Sistem notifikasi desktop telah berhasil diimplementasikan untuk mengingatkan user minum obat tepat waktu. Sistem ini menggunakan Browser Notification API dan akan menampilkan dialog permission saat user pertama kali menggunakan aplikasi.

## ✅ Fitur yang Telah Dibuat

### 1. **Onboarding Notification Permission**
- Dialog otomatis muncul saat pertama kali user masuk
- Tampilan menarik dengan 3 benefit points
- Option untuk skip jika user tidak ingin mengaktifkan
- Test notification langsung setelah permission granted

### 2. **Notification Service**
- Check browser support
- Request permission
- Show notification untuk reminder minum obat
- Schedule notification berdasarkan waktu
- Persistent storage dengan localStorage

### 3. **Settings Panel**
- Toggle on/off notifications
- Badge status (Aktif/Nonaktif)
- Counter jumlah reminder aktif (24 jam ke depan)
- Button test notification
- Instruksi lengkap cara kerja

### 4. **Auto-scheduling**
- Otomatis load upcoming reminders
- Schedule notification untuk 24 jam ke depan
- Auto-refresh setiap 5 menit
- Click notification → redirect ke halaman medications

## 🚀 Cara Menggunakan

### Sebagai User

1. **Pertama Kali Masuk**
   - Setelah login, akan muncul dialog "Aktifkan Notifikasi"
   - Klik "Izinkan Notifikasi" untuk mengaktifkan
   - Atau klik "Lewati untuk Sekarang" jika belum ingin mengaktifkan

2. **Mengatur Notifikasi**
   - Buka menu **Settings** → Tab **Notifications**
   - Lihat status notifikasi (Aktif/Nonaktif)
   - Test notifikasi dengan button "Test Notifikasi"
   - Lihat jumlah reminder yang akan datang

3. **Menerima Notifikasi**
   - Notifikasi akan muncul otomatis sesuai jadwal obat
   - Klik notifikasi untuk langsung ke halaman medications
   - Notifikasi akan auto-close setelah 30 detik

4. **Menonaktifkan Notifikasi**
   - Buka Settings browser → Site Settings → Notifications
   - Atau block langsung dari notifikasi yang muncul

### Sebagai Developer

1. **Import Service**
```typescript
import { NotificationService } from '@/lib/services';

// Show medication reminder
await NotificationService.showMedicationReminder({
  medicationName: 'Paracetamol',
  dosage: '500mg',
  time: '08:00',
  reminderId: 'reminder-123'
});
```

2. **Gunakan Hook**
```typescript
import { useMedicationReminders } from '@/hooks/use-medication-reminders';

function MyComponent() {
  const {
    isPermissionGranted,
    reminders,
    requestPermission,
    initializeReminders,
    showTestNotification
  } = useMedicationReminders();

  // Hook ini sudah auto-load dan schedule reminders
  // Cukup panggil initializeReminders() setelah ada perubahan data
}
```

3. **Manual Scheduling**
```typescript
NotificationService.scheduleReminder({
  id: 'reminder-123',
  medicationName: 'Paracetamol',
  dosage: '500mg',
  scheduledTime: new Date('2024-01-15T08:00:00')
});
```

## 📁 File yang Ditambahkan

```
src/
├── lib/
│   └── services/
│       └── notification.service.ts        # Core notification service
├── components/
│   └── core/
│       ├── notification-onboarding.tsx    # Dialog onboarding
│       └── notification-settings.tsx      # Settings panel
├── hooks/
│   └── use-medication-reminders.ts        # React hook
└── app/
    ├── layout.tsx                         # Updated: Add onboarding
    ├── api/
    │   └── reminders/
    │       └── upcoming/
    │           └── route.ts               # API endpoint
    └── (core)/
        ├── medications/
        │   └── page.tsx                   # Updated: Use hook
        └── settings/
            └── page.tsx                   # Updated: Add settings panel
```

## 🎯 Testing

### 1. Test Onboarding
```bash
# Di browser console
localStorage.clear();
location.reload();
# Dialog akan muncul otomatis
```

### 2. Test Notification di Settings
1. Buka `/settings`
2. Tab "Notifications"
3. Klik "Test Notifikasi"

### 3. Test Scheduling
```javascript
// Di browser console
import { NotificationService } from '@/lib/services';

// Schedule notification 10 detik dari sekarang
const time = new Date();
time.setSeconds(time.getSeconds() + 10);

NotificationService.scheduleReminder({
  id: 'test',
  medicationName: 'Test Obat',
  dosage: '500mg',
  scheduledTime: time
});
```

## ⚙️ Konfigurasi

### localStorage Keys
```typescript
'obibi_notification_permission'  // Permission status
'obibi_notification_asked'       // Sudah ditanyakan?
```

### API Endpoints
- `GET /api/reminders/upcoming` - Get reminders 24 jam ke depan

### Environment
Tidak ada environment variable yang perlu di-set. Sistem bekerja out of the box.

## 🔧 Troubleshooting

### Notifikasi Tidak Muncul
**Masalah**: User sudah klik "Izinkan" tapi notifikasi tidak muncul

**Solusi**:
1. Check permission di browser: `chrome://settings/content/notifications`
2. Pastikan OS tidak block notifications
3. Test dengan button "Test Notifikasi"
4. Check console untuk error

### Dialog Onboarding Tidak Muncul
**Masalah**: Dialog tidak muncul saat pertama kali

**Solusi**:
1. Clear localStorage: `localStorage.clear()`
2. Refresh halaman
3. Check browser support: `'Notification' in window`

### Notification Schedule Tidak Jalan
**Masalah**: Reminder tidak trigger notification

**Solusi**:
1. Check permission status: granted?
2. Check upcoming reminders: `/api/reminders/upcoming`
3. Lihat console log untuk debug
4. Pastikan reminder time dalam 24 jam ke depan

### Browser Tidak Support
**Masalah**: Browser lama atau iOS Safari

**Solusi**:
- System akan otomatis detect dan tidak show onboarding
- User bisa tetap pakai aplikasi tanpa notifikasi
- Recommend upgrade browser

## 📱 Browser Support

| Browser | Desktop | Mobile |
|---------|---------|--------|
| Chrome | ✅ | ✅ |
| Firefox | ✅ | ✅ |
| Safari | ✅ | ❌ (iOS) |
| Edge | ✅ | ✅ |
| Opera | ✅ | ✅ |

## 🔮 Future Improvements

### 1. Service Worker Implementation
Untuk persistent notifications yang tetap jalan meskipun browser ditutup:

```typescript
// public/sw.js
self.addEventListener('push', (event) => {
  const data = event.data.json();
  self.registration.showNotification(data.title, data.options);
});
```

### 2. Backend Scheduling
Gunakan cron job untuk reliability:

```typescript
// app/api/cron/notifications/route.ts
export async function GET() {
  const reminders = await getUpcomingReminders();
  await sendWebPushNotifications(reminders);
  return new Response('OK');
}
```

### 3. Web Push API
Full web push dengan VAPID keys:

```typescript
const subscription = await registration.pushManager.subscribe({
  userVisibleOnly: true,
  applicationServerKey: VAPID_PUBLIC_KEY
});
```

### 4. Notification Actions
Tambah action buttons di notification:

```typescript
{
  actions: [
    { action: 'taken', title: 'Sudah Minum' },
    { action: 'skip', title: 'Lewati' }
  ]
}
```

## 📞 Support

Jika ada masalah atau pertanyaan:
1. Check file `NOTIFICATION_SYSTEM.md` untuk dokumentasi teknis
2. Lihat console browser untuk error logs
3. Test dengan button "Test Notifikasi" di Settings

---

**Sistem Notifikasi Obibi** v1.0  
Dibuat dengan ❤️ menggunakan Next.js & TypeScript
