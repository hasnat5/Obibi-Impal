/**
 * Push Notification Sender Script
 * Run this as a cron job every 5 minutes to send reminder push notifications
 * 
 * Usage:
 * node scripts/send-push-notifications.js
 * 
 * Windows Task Scheduler setup:
 * - Program: C:\Program Files\nodejs\node.exe
 * - Arguments: scripts/send-push-notifications.js
 * - Start in: C:\path\to\Obibi-Impal
 * - Trigger: Daily, repeat every 5 minutes
 */

import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

// Validate environment variables
if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
  throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL');
}
if (!process.env.SUPABASE_SERVICE_KEY) {
  throw new Error('Missing SUPABASE_SERVICE_KEY');
}
if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
  throw new Error('Missing VAPID keys. Generate them with: npx web-push generate-vapid-keys');
}

// Configure web-push with VAPID keys
webpush.setVapidDetails(
  'mailto:admin@example.com', // Your email
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

// Initialize Supabase client with service key (bypass RLS)
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

/**
 * Get local date in Asia/Jakarta timezone
 */
function getLocalDate() {
  const now = new Date();
  const jakartaTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  return jakartaTime.toISOString().split('T')[0];
}

/**
 * Main function to send push notifications
 */
async function sendReminderPushNotifications() {
  console.log('🔔 Starting push notification sender...');
  console.log('⏰ Current time:', new Date().toISOString());

  try {
    // Get reminders in the next 5-6 minutes (add 1 minute buffer)
    const now = new Date();
    const fiveMinutesLater = new Date(now.getTime() + 6 * 60 * 1000); // 6 minutes for buffer
    const localDate = getLocalDate();

    console.log(`📅 Checking reminders for date: ${localDate}`);
    console.log(`⏰ Time window: ${now.toISOString()} to ${fiveMinutesLater.toISOString()}`);

    // Get all reminders from reminders table (not view) to get user_id
    // Filter by reminder_time range (reminder_time is already a full timestamp)
    const { data: reminders, error: remindersError } = await supabase
      .from('reminders')
      .select(`
        *,
        medication:medications (
          name,
          dosage,
          dosage_unit
        )
      `)
      .eq('status', 'pending')
      .gte('reminder_time', now.toISOString())
      .lte('reminder_time', fiveMinutesLater.toISOString())
      .order('reminder_time', { ascending: true });

    if (remindersError) {
      throw new Error(`Failed to fetch reminders: ${remindersError.message}`);
    }

    if (!reminders || reminders.length === 0) {
      console.log('✅ No upcoming reminders found in the next 5 minutes');
      
      // Debug: Check all pending reminders
      const { data: allPending } = await supabase
        .from('reminders')
        .select('reminder_time, status')
        .eq('status', 'pending')
        .order('reminder_time', { ascending: true })
        .limit(3);
      
      if (allPending && allPending.length > 0) {
        console.log('📋 Next pending reminders:');
        allPending.forEach(r => {
          const reminderTime = new Date(r.reminder_time);
          const diff = Math.round((reminderTime - now) / 60000);
          console.log(`   - ${reminderTime.toISOString()} (in ${diff} minutes)`);
        });
      }
      return;
    }

    console.log(`📋 Found ${reminders.length} pending reminders`);

    // Filter reminders that are within 5 minutes
    const upcomingReminders = reminders.filter(reminder => {
      const reminderTime = new Date(reminder.reminder_time);
      return reminderTime >= now && reminderTime <= fiveMinutesLater;
    });

    if (upcomingReminders.length === 0) {
      console.log('✅ No reminders in the next 5 minutes');
      return;
    }

    console.log(`🎯 ${upcomingReminders.length} reminders to send in next 5 minutes`);

    // Get unique user IDs
    const userIds = [...new Set(upcomingReminders.map(r => r.user_id))];
    console.log(`👥 Notifying ${userIds.length} users`);

    // Get subscriptions for these users
    const { data: subscriptions, error: subsError } = await supabase
      .from('push_subscriptions')
      .select('*')
      .in('user_id', userIds);

    if (subsError) {
      throw new Error(`Failed to fetch subscriptions: ${subsError.message}`);
    }

    if (!subscriptions || subscriptions.length === 0) {
      console.log('⚠️ No push subscriptions found for these users');
      return;
    }

    console.log(`📱 Found ${subscriptions.length} subscriptions`);

    // Send push notifications
    let successCount = 0;
    let failureCount = 0;
    const invalidSubscriptions = [];

    for (const reminder of upcomingReminders) {
      const userSubs = subscriptions.filter(s => s.user_id === reminder.user_id);
      
      if (userSubs.length === 0) {
        console.log(`⚠️ No subscription for user ${reminder.user_id}`);
        continue;
      }

      const medicationName = reminder.medication?.name || 'Obat Anda';
      const dosage = reminder.medication?.dosage || '';
      const dosageUnit = reminder.medication?.dosage_unit || '';
      
      const payload = JSON.stringify({
        title: 'Waktunya Minum Obat! 💊',
        body: `${medicationName}${dosage ? ` - ${dosage}${dosageUnit}` : ''}`,
        icon: '/assets/img/logo/logo.png',
        badge: '/assets/img/logo/logo.png',
        tag: `reminder-${reminder.id}`,
        url: '/reminders',
        reminderId: reminder.id,
      });

      for (const sub of userSubs) {
        try {
          await webpush.sendNotification(sub.subscription, payload);
          console.log(`✅ Sent to ${sub.endpoint.substring(0, 50)}...`);
          successCount++;
        } catch (error) {
          console.error(`❌ Failed to send to ${sub.endpoint.substring(0, 50)}...`, error.message);
          failureCount++;
          
          // If subscription is invalid (410 Gone), mark for deletion
          if (error.statusCode === 410) {
            console.log(`🗑️ Marking subscription for deletion: ${sub.id}`);
            invalidSubscriptions.push(sub.id);
          }
        }
      }
    }

    // Clean up invalid subscriptions
    if (invalidSubscriptions.length > 0) {
      console.log(`🗑️ Removing ${invalidSubscriptions.length} invalid subscriptions...`);
      const { error: deleteError } = await supabase
        .from('push_subscriptions')
        .delete()
        .in('id', invalidSubscriptions);
      
      if (deleteError) {
        console.error('Failed to delete invalid subscriptions:', deleteError.message);
      } else {
        console.log('✅ Invalid subscriptions removed');
      }
    }

    console.log('\n📊 Summary:');
    console.log(`   ✅ Success: ${successCount}`);
    console.log(`   ❌ Failed: ${failureCount}`);
    console.log(`   🗑️ Invalid: ${invalidSubscriptions.length}`);
    console.log('\n✅ Push notification sender completed\n');

  } catch (error) {
    console.error('❌ Error in push notification sender:', error);
    process.exit(1);
  }
}

// Run the script
sendReminderPushNotifications()
  .then(() => {
    console.log('✅ Script finished successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });
