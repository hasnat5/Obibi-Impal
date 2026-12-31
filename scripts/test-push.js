/**
 * Test Push Notification Script
 * Use this to test if push notifications work before setting up cron
 * 
 * Usage:
 * 1. Make sure you have at least one user with push subscription
 * 2. Run: node scripts/test-push.js
 * 3. You should receive a test notification
 */

import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

// Validate environment variables
const requiredEnvVars = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'SUPABASE_SERVICE_KEY',
  'VAPID_PUBLIC_KEY',
  'VAPID_PRIVATE_KEY'
];

const missingEnvVars = requiredEnvVars.filter(v => !process.env[v]);
if (missingEnvVars.length > 0) {
  console.error('❌ Missing environment variables:', missingEnvVars.join(', '));
  console.error('\nPlease check your .env.local file and make sure it contains:');
  console.error('- NEXT_PUBLIC_SUPABASE_URL');
  console.error('- SUPABASE_SERVICE_KEY');
  console.error('- VAPID_PUBLIC_KEY');
  console.error('- VAPID_PRIVATE_KEY');
  console.error('\nGenerate VAPID keys with: npx web-push generate-vapid-keys');
  process.exit(1);
}

// Configure web-push
webpush.setVapidDetails(
  'mailto:admin@example.com',
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

// Initialize Supabase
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

async function testPushNotification() {
  console.log('🧪 Testing Push Notification Setup\n');
  console.log('=' .repeat(50));

  try {
    // Step 1: Check database table exists
    console.log('\n📋 Step 1: Checking database table...');
    const { data: tables, error: tableError } = await supabase
      .from('push_subscriptions')
      .select('count')
      .limit(1);

    if (tableError) {
      console.error('❌ Table push_subscriptions not found!');
      console.error('Please run the migration: supabase/migrations/create_push_subscriptions_table.sql');
      throw tableError;
    }
    console.log('✅ Table push_subscriptions exists');

    // Step 2: Get all subscriptions
    console.log('\n📱 Step 2: Fetching push subscriptions...');
    const { data: subscriptions, error: subsError } = await supabase
      .from('push_subscriptions')
      .select('*');

    if (subsError) {
      throw subsError;
    }

    if (!subscriptions || subscriptions.length === 0) {
      console.error('❌ No push subscriptions found!');
      console.error('\nTo create a subscription:');
      console.error('1. Start your Next.js app: npm run dev');
      console.error('2. Open the app in browser');
      console.error('3. Login and allow notifications when prompted');
      console.error('4. Run this script again');
      process.exit(1);
    }

    console.log(`✅ Found ${subscriptions.length} subscription(s)`);
    console.log('\nSubscriptions:');
    subscriptions.forEach((sub, i) => {
      console.log(`  ${i + 1}. User ID: ${sub.user_id}`);
      console.log(`     Endpoint: ${sub.endpoint.substring(0, 50)}...`);
      console.log(`     Created: ${new Date(sub.created_at).toLocaleString()}`);
    });

    // Step 3: Send test notification to all subscriptions
    console.log('\n📤 Step 3: Sending test notifications...');
    
    const payload = JSON.stringify({
      title: '🧪 Test Notification',
      body: 'Jika kamu melihat ini, push notification sudah bekerja dengan baik! ✅',
      icon: '/assets/img/logo/logo.png',
      badge: '/assets/img/logo/logo.png',
      tag: 'test-notification',
      url: '/reminders',
    });

    let successCount = 0;
    let failureCount = 0;
    const results = [];

    for (const sub of subscriptions) {
      try {
        const result = await webpush.sendNotification(sub.subscription, payload);
        console.log(`✅ Sent to user ${sub.user_id} (${result.statusCode})`);
        successCount++;
        results.push({ userId: sub.user_id, status: 'success' });
      } catch (error) {
        console.error(`❌ Failed to send to user ${sub.user_id}:`, error.message);
        failureCount++;
        results.push({ userId: sub.user_id, status: 'failed', error: error.message });

        if (error.statusCode === 401) {
          console.error('   → VAPID keys might be incorrect or mismatched');
        } else if (error.statusCode === 410) {
          console.error('   → Subscription expired or invalid');
        }
      }
    }

    // Step 4: Summary
    console.log('\n' + '=' .repeat(50));
    console.log('📊 Test Results:');
    console.log(`   ✅ Success: ${successCount}`);
    console.log(`   ❌ Failed: ${failureCount}`);
    console.log(`   📱 Total: ${subscriptions.length}`);

    if (successCount > 0) {
      console.log('\n✅ Push notifications are working!');
      console.log('Check your device for the test notification.');
      console.log('\nNext steps:');
      console.log('1. Setup cron job to run: npm run push:send');
      console.log('2. See SETUP_BACKGROUND_NOTIFICATIONS.md for details');
    } else {
      console.log('\n❌ All notifications failed!');
      console.log('\nTroubleshooting:');
      console.log('1. Verify VAPID keys in .env.local are correct');
      console.log('2. Make sure VAPID public key in service-worker.service.ts matches');
      console.log('3. Try regenerating VAPID keys: npx web-push generate-vapid-keys');
      console.log('4. Clear browser data and re-subscribe');
    }

    console.log('\n' + '=' .repeat(50));
    process.exit(successCount > 0 ? 0 : 1);

  } catch (error) {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  }
}

// Run test
testPushNotification();
