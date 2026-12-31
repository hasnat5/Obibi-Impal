# Background Notifications - Quick Reference

## 🚀 Quick Start (Langkah Singkat)

```bash
# 1. Install dependency
npm install web-push

# 2. Generate VAPID keys
npx web-push generate-vapid-keys

# 3. Add to .env.local
VAPID_PUBLIC_KEY=<your-public-key>
VAPID_PRIVATE_KEY=<your-private-key>
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<your-public-key>
SUPABASE_SERVICE_KEY=<your-service-key>

# 4. Run migration di Supabase
# File: supabase/migrations/create_push_subscriptions_table.sql

# 5. Update VAPID key di service-worker.service.ts
# Line 43: applicationServerKey: 'YOUR_VAPID_PUBLIC_KEY_HERE'

# 6. Test
npm run push:test

# 7. Setup cron job
# Windows: Task Scheduler setiap 5 menit
# Linux/Mac: crontab -e → */5 * * * * npm run push:send
```

---

## 📂 File Structure

```
scripts/
├── send-push-notifications.js  ← Cron job script (kirim notifikasi)
└── test-push.js                ← Testing script

src/
├── app/api/push/
│   ├── subscribe/route.ts      ← API simpan subscription
│   └── unsubscribe/route.ts    ← API hapus subscription
├── lib/services/
│   └── service-worker.service.ts  ← Service Worker management
├── components/core/
│   └── notification-onboarding.tsx ← Dialog permission

public/
└── sw.js                       ← Service Worker (background script)

supabase/migrations/
└── create_push_subscriptions_table.sql  ← Database schema
```

---

## 🛠️ Commands

```bash
# Test push notification
npm run push:test

# Send push notifications (manual)
npm run push:send

# Development
npm run dev

# Build
npm run build
```

---

## 🔑 Environment Variables (.env.local)

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJxxx...
SUPABASE_SERVICE_KEY=eyJxxx...

# VAPID Keys (untuk push notifications)
VAPID_PUBLIC_KEY=BEl62iUYgUivxIkv69yViEuiB...
VAPID_PRIVATE_KEY=bdSiGcq9l0iyc4LNSPjBzV-T...
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BEl62iUYgUivxIkv69yViEuiB...
```

---

## 🔍 Debugging

### Check Service Worker Status
```javascript
// Di browser console
navigator.serviceWorker.getRegistrations().then(console.log)
```

### Check Push Subscription
```javascript
// Di browser console
navigator.serviceWorker.ready.then(reg => 
  reg.pushManager.getSubscription().then(console.log)
)
```

### Check Database
```sql
-- Di Supabase SQL Editor
SELECT * FROM push_subscriptions;
```

### Check Logs (Cron Job)
```bash
# Windows: Check Task Scheduler history
# Linux: tail -f /var/log/push-notifications.log
```

---

## ❌ Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| `401 Unauthorized` | VAPID keys salah | Regenerate dan update di `.env.local` |
| `410 Gone` | Subscription expired | User perlu re-subscribe (refresh + allow) |
| `Service Worker tidak register` | HTTPS/localhost only | Gunakan localhost atau deploy dengan HTTPS |
| `No push subscriptions found` | User belum allow permission | Login dan klik "Allow" di dialog |
| `Missing VAPID keys` | `.env.local` tidak ada | Buat file dan add keys |

---

## 🧪 Testing Checklist

- [ ] Service Worker registered (`chrome://serviceworker-internals`)
- [ ] Push subscription created (check browser console)
- [ ] Data ada di table `push_subscriptions`
- [ ] `npm run push:test` berhasil kirim notifikasi
- [ ] Notifikasi muncul saat browser **tertutup**

---

## 📋 Database Schema

```sql
CREATE TABLE push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  subscription JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, endpoint)
);
```

---

## 🔄 Workflow

1. **User opens app** → Service Worker registers
2. **Permission granted** → Push subscription created
3. **Subscription saved** → API `/api/push/subscribe` → Database
4. **Cron job runs** (every 5 min) → Query upcoming reminders
5. **Send push** → web-push library → User device
6. **Notification shows** → Even if browser closed!

---

## 📖 Full Documentation

Untuk panduan lengkap, baca:
- `SETUP_BACKGROUND_NOTIFICATIONS.md` - Setup lengkap
- `BACKGROUND_NOTIFICATIONS_GUIDE.md` - Technical documentation

---

## 🆘 Support

Jika ada masalah:
1. Check section **Troubleshooting** di `SETUP_BACKGROUND_NOTIFICATIONS.md`
2. Run `npm run push:test` untuk diagnose
3. Check browser console untuk frontend errors
4. Check cron logs untuk backend errors
