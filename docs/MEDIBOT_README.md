# Medibot - AI Agent for Medication Reminders

> 🤖 An intelligent conversational agent that helps users set up medication reminders through natural language

## Quick Start

1. **Navigate to Medibot** from the sidebar
2. **Type your request** in natural language
3. **Watch the agent work** as it creates your medication and schedule
4. **Done!** Your reminders are automatically set up

## Example Interactions

### 💬 Simple Setup
```
You: "Set up aspirin 100mg once daily at 8 AM"

Medibot:
✓ Medication "Aspirin 100mg" created successfully
✓ Schedule created! You'll be reminded every day at 08:00

All set! Your medication reminder is now active.
```

### 💬 Multiple Times Daily
```
You: "I need to take Paracetamol 500mg three times a day at 8 AM, 2 PM, and 8 PM"

Medibot:
✓ Creating medication...
✓ Setting up daily schedule...
✓ Done! You'll receive reminders at 08:00, 14:00, and 20:00 every day.
```

### 💬 Weekly Schedule
```
You: "Remind me to take Vitamin D every Monday and Friday at 9 AM"

Medibot:
✓ Medication created
✓ Weekly schedule set for Monday and Friday at 09:00

Your weekly vitamin reminder is ready!
```

## How It Works

```mermaid
graph TD
    A[User Types Message] --> B[AI Agent Analyzes]
    B --> C{What's Needed?}
    C -->|New Medication| D[Create Medication]
    C -->|Add Schedule| E[Create Schedule]
    C -->|View List| F[Get Medications]
    D --> G[Save to Database]
    E --> H[Generate Reminders]
    G --> I[Return Success]
    H --> I
    F --> I
    I --> J[Display to User]
```

## Agent Architecture

The agent uses a **tool-based workflow** pattern from AI SDK:

```typescript
User Request
    ↓
AI Model (DeepSeek v3.1) analyzes intent
    ↓
Selects appropriate tools
    ↓
    ├─→ Tool 1: createMedication()
    │        └─→ Returns medication_id
    │
    ├─→ Tool 2: createSchedule(medication_id)
    │        └─→ Generates reminders automatically
    │
    └─→ Responds to user with confirmation
```

## Available Tools

| Tool | Purpose | Example |
|------|---------|---------|
| `createMedication` | Add new medication | "Add Paracetamol 500mg" |
| `createSchedule` | Set up reminder times | "Remind me 3 times daily" |
| `getMedications` | List all medications | "Show my medications" |
| `getInformation` | Answer health questions | "What is Aspirin for?" |
| `addResource` | Add to knowledge base | (automatic) |

## Supported Schedule Types

### 1. Daily Schedule
Take medication at the same times every day
```
Example: "8 AM, 2 PM, and 8 PM daily"
```

### 2. Weekly Schedule
Take on specific days of the week
```
Example: "Monday and Friday at 9 AM"
```

### 3. Interval Schedule
Take every X hours
```
Example: "Every 6 hours"
```

### 4. As Needed
Track medications taken when needed
```
Example: "Emergency inhaler (as needed)"
```

## Smart Features

### ✨ Conversational
Ask questions if information is missing:
```
You: "Set up my blood pressure medicine"
Bot: "What's the name and dosage of your blood pressure medication?"
You: "Losartan 50mg"
Bot: "Great! How often should you take it?"
```

### ✨ Automatic Chaining
Automatically performs multi-step operations:
```
1. Creates medication
2. Creates schedule
3. Generates reminders
4. Confirms completion
```

### ✨ Visual Feedback
See exactly what the agent is doing:
- ⏳ Tool executing
- ✓ Success
- ✗ Error with details

## Technical Stack

- **AI SDK** - Agent framework and tools
- **DeepSeek v3.1** - Language model
- **Supabase** - Database and authentication
- **Next.js** - Framework
- **TypeScript** - Type safety

## File Structure

```
src/
├── app/
│   ├── api/chat/route.ts          # Agent implementation with tools
│   └── (core)/medibot/page.tsx    # Chat UI
├── lib/
│   ├── services/
│   │   ├── medication.service.ts  # Medication CRUD
│   │   └── schedule.service.ts    # Schedule & reminder generation
│   └── types/database.types.ts    # TypeScript types
└── components/ai-elements/        # Chat UI components

docs/
├── MEDIBOT_AGENT.md               # Technical documentation
├── MEDIBOT_USER_GUIDE.md          # User guide
└── MEDIBOT_IMPLEMENTATION_SUMMARY.md
```

## API Reference

### createMedication Tool

```typescript
Input: {
  name: string                    // Required
  dosage?: string                 // e.g., "500mg"
  dosage_unit?: string           // e.g., "tablet"
  instructions?: string          // e.g., "Take after meals"
  stock_quantity?: number        // Default: 0
  stock_alert_threshold?: number // Default: 5
}

Output: {
  success: boolean
  medication: Medication
  message: string
}
```

### createSchedule Tool

```typescript
Input: {
  medication_id: string           // From createMedication
  frequency_type: FrequencyType   // daily|weekly|interval|as_needed
  specific_times?: string[]       // ["08:00", "14:00"]
  days_of_week?: number[]        // [1, 3, 5] (Mon, Wed, Fri)
  interval_hours?: number        // 6 (for every 6 hours)
  start_date: string             // "2024-11-22"
  end_date?: string              // Optional
}

Output: {
  success: boolean
  schedule: MedicationSchedule
  message: string
}
```

## Testing

### Test Cases

1. **Basic medication**
   ```
   "Set up Aspirin 100mg once daily at 8 AM"
   ```

2. **Multiple times**
   ```
   "Paracetamol 500mg, 4 times a day: 6 AM, noon, 6 PM, midnight"
   ```

3. **Weekly**
   ```
   "Vitamin B12 every Tuesday and Thursday at 7 PM"
   ```

4. **Interval**
   ```
   "Antibiotics every 8 hours for 7 days"
   ```

5. **Query**
   ```
   "Show me all my medications"
   ```

## Troubleshooting

### Agent doesn't create medication
- Check that you provided at least the medication name
- Ensure you're logged in
- Check browser console for errors

### Schedule not working
- Verify medication was created first
- Check time format (use 24-hour: "08:00" not "8am")
- Ensure date format is YYYY-MM-DD

### Tool calls visible but no response
- Wait 10-30 seconds for processing
- Check network connection
- Refresh page if stuck

## Future Roadmap

- [ ] Update/edit existing medications
- [ ] Delete schedules
- [ ] Drug interaction checking
- [ ] Multi-medication setup in one request
- [ ] Voice input support
- [ ] Image recognition for pill bottles
- [ ] Export to calendar
- [ ] Caregiver sharing

## Contributing

To add new tools:

1. Define tool in `src/app/api/chat/route.ts`
2. Add service method if needed
3. Update UI to display tool result
4. Add to documentation

## Documentation

- 📘 [Technical Documentation](./MEDIBOT_AGENT.md)
- 📗 [User Guide](./MEDIBOT_USER_GUIDE.md)
- 📙 [Implementation Summary](./MEDIBOT_IMPLEMENTATION_SUMMARY.md)

## License & Credits

Built with:
- [AI SDK](https://sdk.vercel.ai/) by Vercel
- [DeepSeek](https://www.deepseek.com/)
- [Supabase](https://supabase.com/)

---

**Ready to try it?** Open the Medibot page and start chatting! 💊✨
