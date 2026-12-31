# 🗄️ Obibi - Database Schema Documentation

Complete reference for the Obibi database schema.

---

## 📊 Schema Overview

The database uses **PostgreSQL** (via Supabase) with the following key features:

- ✅ Row Level Security (RLS) policies
- ✅ Foreign key constraints for data integrity
- ✅ Automatic timestamp management
- ✅ UUID primary keys
- ✅ Vector embeddings (pgvector extension)
- ✅ JSONB for flexible data storage

---

## 📋 Tables

### 1. Authentication & User Management

#### `auth.users` (Supabase Managed)

Managed by Supabase Auth. Stores authentication data.

**Key Fields:**

- `id` (uuid, PK) - Unique user identifier
- `email` (text) - User email address
- `created_at` (timestamptz) - Account creation date
- `user_metadata` (jsonb) - Additional user data from OAuth

#### `user_profiles`

Extended user information and preferences.

```sql
CREATE TABLE public.user_profiles (
  id uuid PRIMARY KEY,
  full_name text,
  phone_number text,
  timezone text DEFAULT 'Asia/Jakarta',
  notification_enabled boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  FOREIGN KEY (id) REFERENCES auth.users(id)
);
```

**Fields:**

- `id` (uuid, PK, FK → auth.users) - User ID
- `full_name` (text) - User's display name
- `phone_number` (text) - Contact number
- `timezone` (text) - User's timezone (default: Asia/Jakarta)
- `notification_enabled` (boolean) - Notification preference
- `created_at` (timestamptz) - Profile creation timestamp
- `updated_at` (timestamptz) - Last update timestamp

**Usage:**

```typescript
// Get user profile
const { data: profile } = await supabase
  .from("user_profiles")
  .select("*")
  .eq("id", userId)
  .single();
```

---

### 2. Medication Management

#### `medications`

Stores user's medication information.

```sql
CREATE TABLE public.medications (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  dosage text,
  dosage_unit text,
  stock_quantity integer DEFAULT 0,
  stock_alert_threshold integer DEFAULT 5,
  instructions text,
  side_effects text,
  color text,
  icon text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
```

**Fields:**

- `id` (uuid, PK) - Medication ID
- `user_id` (uuid, FK → auth.users) - Owner of the medication
- `name` (text, required) - Medication name (e.g., "Aspirin")
- `description` (text) - Additional details
- `dosage` (text) - Dosage amount (e.g., "500")
- `dosage_unit` (text) - Unit of dosage (e.g., "mg", "ml")
- `stock_quantity` (integer) - Current stock count
- `stock_alert_threshold` (integer) - Alert when stock reaches this level
- `instructions` (text) - How to take the medication
- `side_effects` (text) - Known side effects
- `color` (text) - UI color for visual identification
- `icon` (text) - Icon name for UI display
- `created_at` (timestamptz) - Creation timestamp
- `updated_at` (timestamptz) - Last update timestamp

**Example:**

```typescript
// Add new medication
const { data: medication } = await supabase
  .from("medications")
  .insert({
    user_id: userId,
    name: "Aspirin",
    dosage: "500",
    dosage_unit: "mg",
    stock_quantity: 30,
    instructions: "Take with food",
  })
  .select()
  .single();
```

---

#### `medication_schedules`

Defines when and how often medications should be taken.

```sql
CREATE TABLE public.medication_schedules (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  medication_id uuid NOT NULL,
  frequency_type text NOT NULL CHECK (
    frequency_type IN ('daily', 'weekly', 'specific_days', 'interval', 'as_needed')
  ),
  times_per_day integer DEFAULT 1,
  specific_times time[],
  days_of_week integer[],
  interval_hours integer,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  is_active boolean DEFAULT true,
  reminder_minutes_before integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  FOREIGN KEY (medication_id) REFERENCES medications(id)
);
```

**Fields:**

- `id` (uuid, PK) - Schedule ID
- `medication_id` (uuid, FK → medications) - Related medication
- `frequency_type` (text, enum) - Schedule type:
  - `'daily'` - Every day
  - `'weekly'` - Specific days of the week
  - `'specific_days'` - Specific dates
  - `'interval'` - Every X hours
  - `'as_needed'` - PRN (as needed)
- `times_per_day` (integer) - How many times per day
- `specific_times` (time[]) - Exact times to take (e.g., ['08:00', '20:00'])
- `days_of_week` (integer[]) - Days (0=Sunday, 6=Saturday)
- `interval_hours` (integer) - For interval type schedules
- `start_date` (date) - When schedule begins
- `end_date` (date) - When schedule ends (null = ongoing)
- `is_active` (boolean) - Schedule enabled/disabled
- `reminder_minutes_before` (integer) - Minutes before dose to send reminder
- `created_at` (timestamptz) - Creation timestamp
- `updated_at` (timestamptz) - Last update timestamp

**Example:**

```typescript
// Daily schedule at 8 AM and 8 PM
const { data: schedule } = await supabase
  .from("medication_schedules")
  .insert({
    medication_id: medicationId,
    frequency_type: "daily",
    specific_times: ["08:00", "20:00"],
    start_date: "2025-01-01",
    reminder_minutes_before: 15,
  })
  .select()
  .single();
```

---

### 3. Reminders & Logging

#### `reminders`

Individual reminder instances generated from schedules.

```sql
CREATE TABLE public.reminders (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  schedule_id uuid NOT NULL,
  user_id uuid NOT NULL,
  medication_id uuid NOT NULL,
  reminder_time timestamptz NOT NULL,
  scheduled_date date NOT NULL,
  status text DEFAULT 'pending' CHECK (
    status IN ('pending', 'sent', 'taken', 'skipped', 'missed')
  ),
  taken_at timestamptz,
  taken_quantity integer,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  FOREIGN KEY (schedule_id) REFERENCES medication_schedules(id),
  FOREIGN KEY (user_id) REFERENCES auth.users(id),
  FOREIGN KEY (medication_id) REFERENCES medications(id)
);
```

**Fields:**

- `id` (uuid, PK) - Reminder ID
- `schedule_id` (uuid, FK → medication_schedules) - Source schedule
- `user_id` (uuid, FK → auth.users) - User receiving reminder
- `medication_id` (uuid, FK → medications) - Medication to take
- `reminder_time` (timestamptz) - When reminder should be sent
- `scheduled_date` (date) - Date of the dose
- `status` (text, enum) - Reminder status:
  - `'pending'` - Not yet sent
  - `'sent'` - Notification sent
  - `'taken'` - User confirmed taking medication
  - `'skipped'` - User skipped this dose
  - `'missed'` - User didn't respond
- `taken_at` (timestamptz) - When user took the medication
- `taken_quantity` (integer) - Amount taken (if different from schedule)
- `notes` (text) - User notes about this dose
- `created_at` (timestamptz) - Creation timestamp
- `updated_at` (timestamptz) - Last update timestamp

**Example:**

```typescript
// Mark reminder as taken
const { data } = await supabase
  .from("reminders")
  .update({
    status: "taken",
    taken_at: new Date().toISOString(),
  })
  .eq("id", reminderId);
```

---

#### `reminder_logs`

Audit trail of reminder actions for analytics.

```sql
CREATE TABLE public.reminder_logs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  reminder_id uuid NOT NULL,
  action text NOT NULL CHECK (
    action IN ('created', 'sent', 'opened', 'taken', 'skipped', 'missed', 'snoozed')
  ),
  timestamp timestamptz DEFAULT now(),
  device_info jsonb,
  metadata jsonb,
  FOREIGN KEY (reminder_id) REFERENCES reminders(id)
);
```

**Fields:**

- `id` (uuid, PK) - Log entry ID
- `reminder_id` (uuid, FK → reminders) - Related reminder
- `action` (text, enum) - Action performed:
  - `'created'` - Reminder generated
  - `'sent'` - Push notification sent
  - `'opened'` - User opened notification
  - `'taken'` - User marked as taken
  - `'skipped'` - User skipped dose
  - `'missed'` - Reminder expired without action
  - `'snoozed'` - User snoozed reminder
- `timestamp` (timestamptz) - When action occurred
- `device_info` (jsonb) - Device/browser information
- `metadata` (jsonb) - Additional contextual data

**Usage:**

```typescript
// Log reminder action
await supabase.from("reminder_logs").insert({
  reminder_id: reminderId,
  action: "taken",
  metadata: { response_time_seconds: 45 },
});
```

---

### 4. AI & RAG System

#### `resources`

User's knowledge base for RAG (Retrieval-Augmented Generation).

```sql
CREATE TABLE public.resources (
  id text PRIMARY KEY,
  content text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  metadata jsonb DEFAULT '{}'
);
```

**Fields:**

- `id` (text, PK) - Resource identifier (e.g., "user_123_allergy_1")
- `content` (text, required) - The actual text content
- `created_at` (timestamptz) - Creation timestamp
- `updated_at` (timestamptz) - Last update timestamp
- `metadata` (jsonb) - Additional structured data (tags, source, etc.)

**Example:**

```typescript
// Store user information for RAG
await supabase.from("resources").insert({
  id: `user_${userId}_allergy_${Date.now()}`,
  content: "User is allergic to penicillin",
  metadata: { type: "allergy", severity: "high" },
});
```

---

#### `embeddings`

Vector embeddings for semantic search (requires pgvector extension).

```sql
CREATE TABLE public.embeddings (
  id text PRIMARY KEY,
  resource_id text,
  content text NOT NULL,
  embedding vector(1536) NOT NULL,
  FOREIGN KEY (resource_id) REFERENCES resources(id)
);
```

**Fields:**

- `id` (text, PK) - Embedding identifier
- `resource_id` (text, FK → resources) - Source resource
- `content` (text, required) - Text that was embedded
- `embedding` (vector(1536)) - OpenAI embedding vector

**Usage:**

```typescript
// Query similar content using vector search
const { data } = await supabase.rpc("match_embeddings", {
  query_embedding: queryVector,
  match_threshold: 0.7,
  match_count: 5,
});
```

**Note:** Requires PostgreSQL function `match_embeddings` (created by migration).

---

### 5. Push Notifications

#### `push_subscriptions`

Browser push notification subscriptions.

```sql
CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  endpoint text NOT NULL,
  subscription jsonb NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, endpoint),
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
```

**Fields:**

- `id` (uuid, PK) - Subscription ID
- `user_id` (uuid, FK → auth.users) - User who subscribed
- `endpoint` (text, unique per user) - Push notification endpoint URL
- `subscription` (jsonb, required) - Complete subscription object with keys
- `created_at` (timestamptz) - Subscription timestamp
- `updated_at` (timestamptz) - Last update timestamp

**Subscription JSON Structure:**

```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/...",
  "keys": {
    "p256dh": "BN...",
    "auth": "Ab..."
  }
}
```

**Example:**

```typescript
// Save push subscription
await supabase.from("push_subscriptions").insert({
  user_id: userId,
  endpoint: subscription.endpoint,
  subscription: subscription,
});
```

---

## 🔗 Relationships

```
auth.users (1) ──→ (many) user_profiles
           │
           ├──→ (many) medications
           │         │
           │         └──→ (many) medication_schedules
           │                   │
           │                   └──→ (many) reminders
           │                             │
           │                             └──→ (many) reminder_logs
           │
           ├──→ (many) resources
           │         │
           │         └──→ (many) embeddings
           │
           └──→ (many) push_subscriptions
```

---

## 🔒 Row Level Security (RLS)

All tables have RLS policies ensuring users can only access their own data.

### Standard RLS Pattern:

```sql
-- Users can only see their own records
CREATE POLICY "users_own_data_select"
  ON table_name FOR SELECT
  USING (auth.uid() = user_id);

-- Users can only insert their own records
CREATE POLICY "users_own_data_insert"
  ON table_name FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can only update their own records
CREATE POLICY "users_own_data_update"
  ON table_name FOR UPDATE
  USING (auth.uid() = user_id);

-- Users can only delete their own records
CREATE POLICY "users_own_data_delete"
  ON table_name FOR DELETE
  USING (auth.uid() = user_id);
```

---

## 📊 Indexes

Important indexes for query performance:

### medications

- `idx_medications_user_id` on `user_id`

### medication_schedules

- `idx_schedules_medication_id` on `medication_id`
- `idx_schedules_active` on `is_active`

### reminders

- `idx_reminders_user_id` on `user_id`
- `idx_reminders_status` on `status`
- `idx_reminders_time` on `reminder_time`

### embeddings

- `embeddings_embedding_idx` on `embedding` (HNSW vector index)

### push_subscriptions

- `idx_push_subscriptions_user_id` on `user_id`
- `idx_push_subscriptions_endpoint` on `endpoint`

---

## 🛠️ Database Functions

### `match_embeddings`

Vector similarity search for RAG system.

```sql
CREATE FUNCTION match_embeddings(
  query_embedding vector(1536),
  match_threshold float DEFAULT 0.5,
  match_count int DEFAULT 4
)
RETURNS TABLE (
  id text,
  resource_id text,
  content text,
  similarity float
)
```

**Usage:**

```sql
SELECT * FROM match_embeddings(
  query_embedding := '[0.1, 0.2, ...]'::vector,
  match_threshold := 0.7,
  match_count := 5
);
```

---

## 🔄 Migrations

Migrations are located in `supabase/migrations/`:

1. **`20241121000000_create_embeddings_tables.sql`**

   - Creates `resources` and `embeddings` tables
   - Enables pgvector extension
   - Creates `match_embeddings` function

2. **`create_push_subscriptions_table.sql`**

   - Creates `push_subscriptions` table
   - Sets up RLS policies
   - Creates indexes

3. **Timezone fixes:**
   - `fix_generate_daily_reminders_timezone.sql`
   - `fix_get_user_medication_stats_timezone.sql`
   - `fix_timezone_reminder_generation.sql`
   - `fix_upcoming_reminders_view.sql`

**To apply migrations:**

```sql
-- Run in Supabase Dashboard → SQL Editor
-- Copy and paste content from migration files
```

---

## 📈 Usage Examples

### Complete Medication Flow

```typescript
// 1. Add medication
const { data: med } = await supabase
  .from("medications")
  .insert({
    user_id: userId,
    name: "Metformin",
    dosage: "500",
    dosage_unit: "mg",
    stock_quantity: 60,
  })
  .select()
  .single();

// 2. Create schedule
const { data: schedule } = await supabase
  .from("medication_schedules")
  .insert({
    medication_id: med.id,
    frequency_type: "daily",
    specific_times: ["08:00", "20:00"],
    start_date: "2025-01-01",
  })
  .select()
  .single();

// 3. System generates reminders automatically (cron job)
// 4. User receives push notification
// 5. User marks as taken
await supabase
  .from("reminders")
  .update({
    status: "taken",
    taken_at: new Date().toISOString(),
  })
  .eq("id", reminderId);

// 6. Log the action
await supabase.from("reminder_logs").insert({
  reminder_id: reminderId,
  action: "taken",
});
```

---

## 🎯 Best Practices

1. **Always use transactions** for related updates
2. **Leverage RLS** for automatic security
3. **Index foreign keys** for better join performance
4. **Use JSONB** for flexible metadata
5. **Implement soft deletes** for audit trail (optional)
6. **Monitor vector index** performance as embeddings grow
7. **Archive old reminders** periodically to maintain performance

---

## 🔍 Common Queries

### Get user's active medications with schedules

```sql
SELECT
  m.*,
  json_agg(ms.*) as schedules
FROM medications m
LEFT JOIN medication_schedules ms ON ms.medication_id = m.id
WHERE m.user_id = $1
  AND ms.is_active = true
GROUP BY m.id;
```

### Get today's pending reminders

```sql
SELECT r.*, m.name as medication_name
FROM reminders r
JOIN medications m ON m.id = r.medication_id
WHERE r.user_id = $1
  AND r.scheduled_date = CURRENT_DATE
  AND r.status = 'pending'
ORDER BY r.reminder_time;
```

### Get medication adherence stats

```sql
SELECT
  COUNT(*) FILTER (WHERE status = 'taken') * 100.0 / COUNT(*) as adherence_rate
FROM reminders
WHERE user_id = $1
  AND scheduled_date >= CURRENT_DATE - INTERVAL '30 days';
```

---

**Last Updated:** November 22, 2025
