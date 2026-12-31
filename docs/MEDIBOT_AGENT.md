# Medibot Agent Documentation

## Overview

Medibot is an AI-powered conversational agent that helps users manage their medication reminders through natural language interactions. It uses the AI SDK with agent workflows to automatically create medications and schedules.

## Architecture

### Agent Workflow
The agent follows a two-step workflow based on the AI SDK's agent pattern:

```
User Request → Agent Analysis → Tool Selection → Tool Execution → Response
```

### Available Tools

#### 1. `createMedication`
Creates a new medication entry in the database.

**Parameters:**
- `name` (required): Name of the medication
- `description` (optional): Description
- `dosage` (optional): Dosage amount (e.g., "500mg")
- `dosage_unit` (optional): Unit type (tablet, kapsul, ml, sendok_makan, sendok_teh, tetes)
- `stock_quantity` (optional): Current stock count
- `stock_alert_threshold` (optional): Alert threshold (default: 5)
- `instructions` (optional): Usage instructions
- `side_effects` (optional): Known side effects
- `color` (optional): Hex color for visual identification

**Returns:**
```json
{
  "success": true,
  "medication": { "id": "uuid", "name": "...", ... },
  "message": "✓ Medication created successfully"
}
```

#### 2. `createSchedule`
Creates a medication schedule that automatically generates reminders.

**Parameters:**
- `medication_id` (required): The medication UUID from createMedication
- `frequency_type` (required): 'daily' | 'weekly' | 'interval' | 'as_needed'
- `specific_times` (conditional): Array of times in 24-hour format ["08:00", "14:00"]
  - Required for 'daily' and 'weekly'
- `days_of_week` (conditional): Array of day numbers [0-6] (0=Sunday)
  - Required for 'weekly'
- `interval_hours` (conditional): Number of hours between doses
  - Required for 'interval'
- `start_date` (required): Start date in YYYY-MM-DD format
- `end_date` (optional): End date in YYYY-MM-DD format
- `reminder_minutes_before` (optional): Minutes before dose time to remind

**Returns:**
```json
{
  "success": true,
  "schedule": { "id": "uuid", ... },
  "message": "✓ Schedule created successfully! Reminders generated."
}
```

#### 3. `getMedications`
Retrieves all medications for the current user.

**Returns:**
```json
{
  "success": true,
  "medications": [...],
  "count": 3,
  "message": "Found 3 medication(s): ..."
}
```

#### 4. `getInformation`
Searches the knowledge base for medical information.

#### 5. `addResource`
Adds information to the knowledge base.

## Usage Examples

### Example 1: Simple Daily Medication
**User:** "Set up a reminder for Paracetamol 500mg, 3 times a day at 8 AM, 2 PM, and 8 PM"

**Agent Workflow:**
1. Calls `createMedication`:
   ```json
   {
     "name": "Paracetamol",
     "dosage": "500mg",
     "dosage_unit": "tablet"
   }
   ```
2. Receives medication ID: `med-123`
3. Calls `createSchedule`:
   ```json
   {
     "medication_id": "med-123",
     "frequency_type": "daily",
     "specific_times": ["08:00", "14:00", "20:00"],
     "start_date": "2024-11-22"
   }
   ```
4. System automatically generates daily reminders

### Example 2: Weekly Schedule
**User:** "Remind me to take my Vitamin D every Monday and Friday at 9 AM"

**Agent Workflow:**
1. Creates medication "Vitamin D"
2. Creates schedule:
   ```json
   {
     "medication_id": "med-124",
     "frequency_type": "weekly",
     "days_of_week": [1, 5],
     "specific_times": ["09:00"],
     "start_date": "2024-11-22"
   }
   ```

### Example 3: Interval-Based
**User:** "I need to take antibiotics every 6 hours starting today"

**Agent Workflow:**
1. Creates medication (may ask for name)
2. Creates schedule:
   ```json
   {
     "medication_id": "med-125",
     "frequency_type": "interval",
     "interval_hours": 6,
     "start_date": "2024-11-22"
   }
   ```

## Technical Implementation

### Agent Configuration
```typescript
streamText({
  model: provider("deepseek-v3.1"),
  system: `You are Medibot, a helpful medical assistant...`,
  messages: convertToModelMessages(messages),
  maxSteps: 10,
  tools: { ... }
})
```

### Key Features
- **Multi-step reasoning**: Agent can perform up to 10 steps
- **Tool chaining**: Automatically chains createMedication → createSchedule
- **Error handling**: Validates inputs and provides helpful error messages
- **Conversational**: Gathers missing information through natural dialogue

### UI Components
The medibot page displays:
- Tool execution status (pending/completed)
- Input parameters
- Execution results with success/error indicators
- Formatted JSON responses

## Database Schema

### medications table
```sql
- id: uuid (primary key)
- user_id: uuid (foreign key)
- name: text
- dosage: text
- dosage_unit: text
- stock_quantity: integer
- instructions: text
- ... (other fields)
```

### medication_schedules table
```sql
- id: uuid (primary key)
- medication_id: uuid (foreign key)
- frequency_type: text
- specific_times: text[]
- days_of_week: integer[]
- interval_hours: integer
- start_date: date
- end_date: date
- is_active: boolean
```

### reminders table (auto-generated)
```sql
- id: uuid (primary key)
- schedule_id: uuid (foreign key)
- medication_id: uuid (foreign key)
- reminder_time: timestamptz
- scheduled_date: date
- status: text
```

## Error Handling

The agent handles various error scenarios:
1. **Missing medication**: "You need to create a medication first"
2. **Invalid schedule parameters**: "For daily schedules, you must provide specific_times"
3. **Database errors**: Returns error message to user
4. **Authentication errors**: "User not authenticated"

## Future Enhancements

1. **Update existing medications**: Add updateMedication tool
2. **Delete schedules**: Add deleteSchedule tool
3. **Medication interactions**: Check for drug interactions
4. **Refill reminders**: Track stock and remind to refill
5. **Voice input**: Support voice commands
6. **Image recognition**: Scan pill bottles for automatic entry
7. **Export data**: Generate medication reports

## References

- [AI SDK Agent Documentation](https://ai-sdk.dev/docs/agents/building-agents)
- [AI SDK Workflows](https://ai-sdk.dev/docs/agents/workflows)
- [AI SDK Tools](https://ai-sdk.dev/docs/foundations/tools)
