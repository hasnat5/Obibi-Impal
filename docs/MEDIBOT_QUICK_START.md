# Medibot Quick Start Guide

## 🚀 Test Your Agent

After the recent updates, the agent is now configured to automatically complete both steps when setting up medication reminders.

### What Was Fixed

**Problem:** Agent was only creating medications but not adding schedules.

**Solution:**

1. ✅ Enhanced system prompt with explicit instructions to call BOTH tools
2. ✅ Updated tool descriptions to emphasize the two-step workflow
3. ✅ Modified medication creation response to explicitly tell agent to call createSchedule next
4. ✅ Removed configuration parameters that were causing TypeScript errors

### Test Cases

#### Test 1: Basic Daily Reminder

```
Prompt: "Remind me to take Paracetamol 500mg 3 times daily at 8 AM, 2 PM, and 8 PM"

Expected Behavior:
1. Agent calls createMedication with name="Paracetamol", dosage="500mg"
2. Agent immediately calls createSchedule with:
   - medication_id from step 1
   - frequency_type="daily"
   - specific_times=["08:00", "14:00", "20:00"]
   - start_date="2024-11-22"
3. Agent responds confirming both steps completed

Result: ✓ Medication created + ✓ Schedule created + ✓ Reminders generated
```

#### Test 2: Simple Daily

```
Prompt: "Set up aspirin 100mg once daily at 8 AM"

Expected:
- createMedication → createSchedule → Success message
```

#### Test 3: Multiple Times

```
Prompt: "I need to take antibiotics 4 times a day at 6 AM, noon, 6 PM, and midnight"

Expected:
- createMedication → createSchedule with 4 times → Success
```

#### Test 4: Weekly Schedule

```
Prompt: "Remind me to take Vitamin D every Monday and Friday at 9 AM"

Expected:
- createMedication → createSchedule (weekly, days=[1,5]) → Success
```

### How to Verify

After sending a prompt, you should see in the chat:

1. **Tool Call 1: createMedication**

   - Shows parameters being sent
   - Shows success with medication_id
   - Message says "Now call createSchedule..."

2. **Tool Call 2: createSchedule**

   - Shows medication_id from previous step
   - Shows schedule parameters
   - Shows success with "Reminders generated"

3. **Final Response**
   - Confirms both steps completed
   - Summarizes the reminder schedule

### Troubleshooting

#### If only medication is created:

**Check:**

1. Look at the agent's response after createMedication
2. See if there's any error in the console
3. Check if the AI model is following the system instructions

**Possible causes:**

- Model might need clearer instructions (already improved)
- Context window might be full (unlikely with current setup)
- Tool execution might have failed silently

#### If neither tool is called:

**Check:**

- Is the prompt clear enough?
- Try rephrasing to be more explicit: "Create a medication reminder for..."

#### If you get TypeScript errors:

- Verify `ai` package is version 5.x
- Check that imports match current SDK version
- No `maxSteps` or `maxToolRoundtrips` should be in streamText config

### What the Agent Now Does

```mermaid
sequenceDiagram
    User->>Agent: "Remind me to take medicine 3x daily"
    Agent->>System: Analyzes request
    Agent->>createMedication: Call with params
    createMedication-->>Agent: Returns medication_id
    Note over Agent: Sees "IMPORTANT: Now call createSchedule"
    Agent->>createSchedule: Call with medication_id
    createSchedule-->>Agent: Returns success + schedule
    Agent->>User: "✓ Done! Reminders set up"
```

### Key Changes in System Prompt

**Before:**

```
When creating reminders, follow this workflow:
1. First, create the medication...
2. Then, create a schedule...
```

**After:**

```
CRITICAL WORKFLOW - You MUST perform BOTH steps in sequence:
Step 1: Call createMedication tool
Step 2: IMMEDIATELY call createSchedule tool using the medication_id

DO NOT stop after creating the medication.
```

### Key Changes in Tool Responses

**Before:**

```json
{
  "message": "Medication created successfully. Now you can create a schedule for it."
}
```

**After:**

```json
{
  "message": "✓ Medication created. IMPORTANT: Now call createSchedule tool with medication_id='xxx'",
  "medication_id": "xxx"
}
```

### Expected Console Output

When testing, you should see logs like:

```
[Tool Call] createMedication
  Input: { name: "Paracetamol", dosage: "500mg" }
  Output: { success: true, medication_id: "abc-123" }

[Tool Call] createSchedule
  Input: { medication_id: "abc-123", frequency_type: "daily", ... }
  Output: { success: true, schedule: {...} }
```

### Success Criteria

✅ Agent completes both tool calls in sequence
✅ No manual intervention needed
✅ Schedule is created with correct times
✅ User receives confirmation message
✅ Reminders appear in Reminders page

### Next Steps After Testing

Once you confirm the agent works:

1. Test edge cases (incomplete information, errors, etc.)
2. Test different schedule types (weekly, interval, as-needed)
3. Try creating multiple medications in one conversation
4. Verify reminders appear in the Reminders page
5. Check that notifications are sent at scheduled times

### Quick Debug Commands

If something isn't working, try these:

```javascript
// In browser console, check AI SDK version
console.log(require("ai/package.json").version);

// Check if tools are registered
// (look at network tab for /api/chat calls)

// Verify Supabase connection
// (check if medication was created in database)
```

### Getting Help

If the agent still doesn't work after these changes:

1. Check the browser console for errors
2. Check the network tab for API responses
3. Verify environment variables are set (MODELARTS_API_TOKEN)
4. Check Supabase connection and auth
5. Try with a simpler, more explicit prompt

---

**Ready?** Go to Medibot and try:
"Remind me to take Aspirin 100mg once daily at 8 AM starting today"

You should see both tools execute! 🎉
