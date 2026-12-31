# Setup Background Notifications - Langkah demi Langkah

Panduan lengkap untuk mengaktifkan notifikasi background di Obibi.

## 📋 Prerequisites

- Node.js 18+ terinstall
- Akses ke Supabase Dashboard
- npm atau yarn terinstall

---

## 🔧 Langkah 1: Install Dependencies

Jalankan command berikut di terminal:

```bash
npm install web-push
```

---

## 🗄️ Langkah 2: Jalankan Database Migration

1. Buka **Supabase Dashboard** → Pilih project Anda
2. Pergi ke **SQL Editor**
3. Buka file `supabase/migrations/create_push_subscriptions_table.sql`
4. Copy seluruh isinya
5. Paste di SQL Editor dan klik **Run**
6. Verifikasi bahwa table `push_subscriptions` sudah dibuat:
   - Pergi ke **Table Editor**
   - Cari table bernama `push_subscriptions`
   - Pastikan memiliki kolom: `id`, `user_id`, `endpoint`, `subscription`, `created_at`, `updated_at`

---

## 🔑 Langkah 3: Generate VAPID Keys

VAPID keys diperlukan untuk autentikasi push notifications.

### Cara Generate:

```bash
npx web-push generate-vapid-keys
```

Output akan seperti ini:
```
=======================================

Public Key:
BEl62iUYgUivxIkv69yViEuiBIa-Ib27SPostt7VvOlnFnwxnM...

Private Key:
bdSiGcq9l0iyc4LNSPjBzV-Tm8xyS6kpN8I5mNH4hSI...

=======================================
```

### Tambahkan ke Environment Variables:

1. Buka atau buat file `.env.local` di root project
2. Tambahkan keys berikut:

```env
# VAPID Keys untuk Push Notifications
VAPID_PUBLIC_KEY=BEl62iUYgUivxIkv69yViEuiBIa-Ib27SPostt7VvOlnFnwxnM...
VAPID_PRIVATE_KEY=bdSiGcq9l0iyc4LNSPjBzV-Tm8xyS6kpN8I5mNH4hSI...
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BEl62iUYgUivxIkv69yViEuiBIa-Ib27SPostt7VvOlnFnwxnM...

# Supabase Service Key (untuk cron job)
SUPABASE_SERVICE_KEY=your-service-role-key
```

**⚠️ PENTING:**
- Ganti `your-service-role-key` dengan Service Role Key dari Supabase Dashboard
- Public key harus sama di `VAPID_PUBLIC_KEY` dan `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- **JANGAN** commit file `.env.local` ke git!

### Get Supabase Service Key:

1. Buka **Supabase Dashboard**
2. Pergi ke **Settings** → **API**
3. Scroll ke bagian **Project API keys**
4. Copy **service_role** key (bukan anon key!)

---

## 📝 Langkah 4: Update Service Worker dengan VAPID Key

1. Buka file `src/lib/services/service-worker.service.ts`
2. Cari baris ini (sekitar line 43):

```typescript
applicationServerKey: 'YOUR_VAPID_PUBLIC_KEY_HERE'
```

3. Ganti dengan VAPID public key Anda:

```typescript
applicationServerKey: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib27SPostt7VvOlnFnwxnM...'
```

**Atau lebih baik**, baca dari environment variable:

```typescript
applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
```

---

## ⏰ Langkah 5: Setup Cron Job

Anda perlu menjalankan script `send-push-notifications.js` setiap 5 menit.

### Opsi A: Windows Task Scheduler

1. Buka **Task Scheduler**
2. Klik **Create Basic Task**
3. Name: `Obibi Push Notifications`
4. Trigger: **Daily**, repeat every **5 minutes**
5. Action: **Start a program**
   - Program: `node`
   - Arguments: `scripts/send-push-notifications.js`
   - Start in: `C:\path\to\Obibi-Impal`

### Opsi B: Manual Testing

Untuk testing, jalankan manual di terminal:

```bash
npm run push:send
```

### Opsi C: Linux/Mac Cron (jika deploy ke server)

Edit crontab:
```bash
crontab -e
```

Tambahkan:
```cron
*/5 * * * * cd /path/to/Obibi-Impal && node scripts/send-push-notifications.js >> /var/log/push-notifications.log 2>&1
```

---

## 🧪 Langkah 6: Testing

### Test 1: Verifikasi Service Worker Registration

1. Buka aplikasi di browser (Chrome/Edge recommended)
2. Buka **Developer Tools** (F12)
3. Pergi ke tab **Application**
4. Pilih **Service Workers** di sidebar
5. Pastikan service worker dengan nama `sw.js` sudah registered dan status **activated**

### Test 2: Verifikasi Push Subscription

1. Login ke aplikasi
2. Saat muncul dialog permission, klik **Allow**
3. Buka **Developer Tools** → **Console**
4. Ketik:
```javascript
navigator.serviceWorker.ready.then(reg => 
  reg.pushManager.getSubscription().then(console.log)
)
```
5. Pastikan ada output object subscription (bukan null)

### Test 3: Verifikasi Database

1. Buka **Supabase Dashboard** → **Table Editor**
2. Buka table `push_subscriptions`
3. Pastikan ada row baru dengan `user_id` dan `endpoint`

### Test 4: Send Test Notification

1. Tambah jadwal minum obat dengan waktu 5 menit ke depan
2. Tunggu hingga waktu tersebut
3. Jalankan cron script manual:
```bash
npm run push:send
```
4. Cek console output untuk melihat apakah notifikasi terkirim
5. Notifikasi akan muncul **bahkan jika browser tertutup** (pastikan sistem notifikasi Windows aktif)

---

## 🐛 Troubleshooting

### Problem: Service Worker tidak register

**Solusi:**
- Pastikan menggunakan HTTPS atau localhost
- Clear browser cache dan reload
- Check console untuk error messages

### Problem: Push subscription gagal

**Solusi:**
- Verifikasi VAPID public key sudah benar
- Pastikan permission granted: `Notification.permission === "granted"`
- Clear browser data dan coba lagi

### Problem: Notifikasi tidak muncul

**Solusi:**
- Verifikasi cron job berjalan (check logs)
- Verifikasi VAPID private key di `.env.local` benar
- Check push_subscriptions table ada data
- Pastikan Windows notification settings enabled

### Problem: Error "401 Unauthorized" saat send push

**Solusi:**
- VAPID keys salah atau tidak match
- Generate ulang VAPID keys
- Update di `.env.local` dan `service-worker.service.ts`

### Problem: Error "410 Gone" saat send push

**Solusi:**
- Subscription sudah expired atau invalid
- Script otomatis akan menghapus subscription ini
- User perlu re-subscribe (refresh page dan allow permission lagi)

---

## ✅ Checklist Lengkap

- [ ] `npm install web-push` selesai
- [ ] Migration `create_push_subscriptions_table.sql` dijalankan di Supabase
- [ ] VAPID keys generated dengan `npx web-push generate-vapid-keys`
- [ ] `.env.local` sudah ada dengan:
  - [ ] `VAPID_PUBLIC_KEY`
  - [ ] `VAPID_PRIVATE_KEY`
  - [ ] `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
  - [ ] `SUPABASE_SERVICE_KEY`
- [ ] File `service-worker.service.ts` updated dengan VAPID public key
- [ ] Cron job setup untuk menjalankan `npm run push:send` setiap 5 menit
- [ ] Testing:
  - [ ] Service Worker registered
  - [ ] Push subscription created
  - [ ] Data masuk ke table `push_subscriptions`
  - [ ] Test notification terkirim
  - [ ] Notification muncul saat browser tertutup

---

## 📚 File Reference

### Frontend:
- `public/sw.js` - Service Worker script
- `src/lib/services/service-worker.service.ts` - Service Worker management
- `src/components/core/notification-onboarding.tsx` - Permission request & SW registration
- `src/app/api/push/subscribe/route.ts` - API save subscription
- `src/app/api/push/unsubscribe/route.ts` - API remove subscription

### Backend:
- `scripts/send-push-notifications.js` - Cron script untuk kirim push
- `supabase/migrations/create_push_subscriptions_table.sql` - Database schema

### Configuration:
- `.env.local` - Environment variables (VAPID keys, Supabase keys)
- `package.json` - Script `push:send`

---

## 🎉 Selesai!

Jika semua langkah di atas sudah selesai, background notifications sudah aktif!

User akan menerima notifikasi pengingat minum obat **bahkan saat browser tertutup**.

Untuk pertanyaan atau masalah, lihat section **Troubleshooting** di atas atau check logs di:
- Browser console (untuk frontend issues)
- Cron job logs (untuk backend issues)
- Supabase logs (untuk database issues)
