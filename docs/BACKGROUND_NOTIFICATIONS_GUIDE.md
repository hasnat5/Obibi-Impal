# Background Notifications Implementation Guide

## Problem

Notifikasi medication reminder hanya muncul saat browser/tab Obibi terbuka. Ketika browser ditutup, notifikasi tidak ter-trigger.

## Solution

Implementasi **Service Worker** dengan **Push API** untuk enable background notifications.

---

## Architecture

```
┌─────────────────┐
│   User Device   │
│                 │
│  ┌───────────┐  │
│  │  Browser  │  │
│  │  (Closed) │  │
│  └─────┬─────┘  │
│        │        │
│  ┌─────▼─────┐  │
│  │  Service  │  │◄─── Receives Push from Server
│  │  Worker   │  │
│  └─────┬─────┘  │
│        │        │
│  ┌─────▼─────┐  │
│  │   Shows   │  │
│  │Notification│  │
│  └───────────┘  │
└─────────────────┘
```

---

## Implementation Steps

### ✅ Step 1: Service Worker (Done)

File: `public/sw.js`

**Features:**
- ✅ Cache app resources
- ✅ Listen for push events
- ✅ Show notification walau browser tertutup
- ✅ Handle notification click (mark as taken/skipped)
- ✅ Periodic background sync untuk check reminders

### ✅ Step 2: Service Worker Service (Done)

File: `src/lib/services/service-worker.service.ts`

**Features:**
- ✅ Register service worker
- ✅ Subscribe to push notifications
- ✅ Send subscription ke backend
- ✅ VAPID key handling

### ✅ Step 3: Update Onboarding (Done)

File: `src/components/core/notification-onboarding.tsx`

**Changes:**
- ✅ Register SW saat user allow notification
- ✅ Subscribe to push
- ✅ Request periodic sync

---

## Next Steps (Backend Required)

### 🔄 Step 4: Push Subscription API (TODO)

Buat API endpoints untuk menyimpan push subscription:

```typescript
// src/app/api/push/subscribe/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const subscription = await request.json();
    const supabase = await createClient();
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Save subscription to database
    const { error } = await supabase
      .from('push_subscriptions')
      .upsert({
        user_id: user.id,
        subscription: subscription,
        endpoint: subscription.endpoint,
        updated_at: new Date().toISOString(),
      });

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
```

### 🔄 Step 5: Database Table (TODO)

Create table di Supabase:

```sql
CREATE TABLE push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  subscription jsonb NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, endpoint)
);

-- Index
CREATE INDEX idx_push_subscriptions_user_id ON push_subscriptions(user_id);
```

### 🔄 Step 6: Generate VAPID Keys (TODO)

Generate VAPID keys untuk push notification:

```bash
npm install web-push -g
web-push generate-vapid-keys
```

Tambahkan ke `.env`:
```
VAPID_PUBLIC_KEY=<your-public-key>
VAPID_PRIVATE_KEY=<your-private-key>
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<your-public-key>
```

### 🔄 Step 7: Push Notification Scheduler (TODO)

Buat background job untuk send push notifications:

**Option A: Supabase Edge Function**

```typescript
// supabase/functions/send-reminder-push/index.ts
import webpush from 'web-push';

Deno.serve(async (req) => {
  // Get upcoming reminders (next 5 minutes)
  const reminders = await supabase
    .from('v_upcoming_reminders')
    .select('*')
    .gte('reminder_time', new Date())
    .lte('reminder_time', new Date(Date.now() + 5 * 60 * 1000));

  // Get subscriptions for users with reminders
  const userIds = [...new Set(reminders.data?.map(r => r.user_id))];
  const subscriptions = await supabase
    .from('push_subscriptions')
    .select('*')
    .in('user_id', userIds);

  // Send push notifications
  for (const reminder of reminders.data || []) {
    const userSubs = subscriptions.data?.filter(s => s.user_id === reminder.user_id);
    
    for (const sub of userSubs || []) {
      await webpush.sendNotification(
        sub.subscription,
        JSON.stringify({
          title: 'Waktunya Minum Obat! 💊',
          body: `${reminder.medication_name} - ${reminder.dosage}`,
          icon: '/assets/img/logo/logo.png',
          reminderId: reminder.id,
        })
      );
    }
  }

  return new Response('OK');
});
```

**Option B: Cron Job di Server**

Setup cron job yang run setiap 5 menit:

```typescript
// scripts/send-push-notifications.ts
import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';

webpush.setVapidDetails(
  'mailto:your-email@example.com',
  process.env.VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!
);

async function sendReminderPushNotifications() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  // Get reminders in next 5 minutes
  const { data: reminders } = await supabase
    .from('v_upcoming_reminders')
    .select('*')
    .gte('reminder_time', new Date().toISOString())
    .lte('reminder_time', new Date(Date.now() + 5 * 60 * 1000).toISOString());

  if (!reminders?.length) return;

  // Get subscriptions
  const userIds = [...new Set(reminders.map(r => r.user_id))];
  const { data: subscriptions } = await supabase
    .from('push_subscriptions')
    .select('*')
    .in('user_id', userIds);

  // Send notifications
  for (const reminder of reminders) {
    const userSubs = subscriptions?.filter(s => s.user_id === reminder.user_id);
    
    for (const sub of userSubs || []) {
      try {
        await webpush.sendNotification(
          sub.subscription,
          JSON.stringify({
            title: 'Waktunya Minum Obat! 💊',
            body: `${reminder.medication_name} - ${reminder.dosage}`,
            icon: '/assets/img/logo/logo.png',
            tag: `reminder-${reminder.id}`,
            reminderId: reminder.id,
          })
        );
      } catch (error) {
        console.error('Failed to send push:', error);
        // Remove invalid subscription
        if (error.statusCode === 410) {
          await supabase
            .from('push_subscriptions')
            .delete()
            .eq('id', sub.id);
        }
      }
    }
  }
}

// Run
sendReminderPushNotifications();
```

Setup cron (Linux/Mac):
```bash
# Edit crontab
crontab -e

# Run every 5 minutes
*/5 * * * * node /path/to/send-push-notifications.js
```

---

## Testing

### Test Service Worker

1. Open browser DevTools → Application → Service Workers
2. Pastikan service worker registered
3. Status: Activated and running

### Test Push Subscription

```typescript
// Di browser console
const isSubscribed = await ServiceWorkerService.isSubscribed();
console.log('Subscribed:', isSubscribed);
```

### Test Push Notification (Manual)

```bash
# Install web-push CLI
npm install -g web-push

# Send test push
web-push send-notification \
  --endpoint="<subscription-endpoint>" \
  --key="<p256dh-key>" \
  --auth="<auth-secret>" \
  --payload='{"title":"Test","body":"Hello"}'
```

---

## Browser Support

| Browser | Service Worker | Push API | Background Sync |
|---------|---------------|----------|-----------------|
| Chrome  | ✅ | ✅ | ✅ |
| Firefox | ✅ | ✅ | ❌ |
| Safari  | ✅ (16.4+) | ✅ (16.4+) | ❌ |
| Edge    | ✅ | ✅ | ✅ |

---

## Notes

1. **HTTPS Required** - Service Worker hanya berjalan di HTTPS (atau localhost untuk development)
2. **User Permission** - User harus allow notification permission
3. **Battery & Data** - Background sync dibatasi oleh browser untuk save battery
4. **iOS Limitations** - iOS Safari memiliki keterbatasan untuk background notifications
5. **PWA Recommended** - Consider making app installable (PWA) untuk better experience

---

## Cost Estimation

Untuk push notification infrastructure:
- **Supabase Edge Functions**: Free tier 500K requests/month
- **Web Push**: Free (no third-party service needed)
- **Cron Job Server**: ~$5-10/month (DigitalOcean droplet)

---

## Summary

✅ **Already Done:**
- Service Worker implementation
- Push subscription handling
- UI untuk request permission

🔄 **Still Needed:**
- Backend push subscription storage
- Background job untuk send push notifications
- VAPID keys generation

**Estimated Time to Complete:** 2-3 hours

