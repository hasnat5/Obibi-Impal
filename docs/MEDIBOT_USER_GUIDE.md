# Medibot User Guide

## What is Medibot?

Medibot is your AI medication assistant that helps you set up and manage medication reminders through simple conversation. Just tell Medibot what you need, and it will automatically create the reminders for you!

## How to Use Medibot

### Getting Started

1. Navigate to the **Medibot** page from the sidebar
2. Type your request in the chat box at the bottom
3. Press Enter or click the send button
4. Medibot will process your request and set up your reminders

### Example Requests

#### Daily Medications
```
"Set up a reminder for Paracetamol 500mg, 3 times a day at 8 AM, 2 PM, and 8 PM"

"I need to take my blood pressure medicine twice daily at 9 AM and 9 PM"

"Remind me to take Vitamin C every morning at 7:30 AM"
```

#### Weekly Schedules
```
"Remind me to take my Vitamin D every Monday and Friday at 9 AM"

"I take my allergy medicine on Tuesdays and Thursdays at 8 PM"

"Set up Fish Oil supplement for Monday, Wednesday, and Friday mornings at 8 AM"
```

#### Interval-Based (Every X Hours)
```
"I need to take antibiotics every 6 hours starting today"

"Remind me to take pain medication every 4 hours"

"Set up insulin reminder every 8 hours"
```

#### As-Needed Medications
```
"Add my emergency inhaler (use as needed)"

"I want to track my pain relievers that I take occasionally"
```

### What Information to Provide

For the best results, include:
- **Medication name**: "Paracetamol", "Vitamin C", etc.
- **Dosage**: "500mg", "10ml", "1 tablet"
- **Frequency**: "3 times a day", "every 6 hours", "every Monday"
- **Times**: "8 AM", "2 PM", "before bed"
- **Special instructions** (optional): "take after meals", "with water"

### Time Format
Use either 12-hour or 24-hour format:
- ✓ "8 AM" or "08:00"
- ✓ "2:30 PM" or "14:30"
- ✓ "midnight" or "00:00"

### Days of Week
You can use any of these formats:
- ✓ "Monday, Wednesday, Friday"
- ✓ "Mon/Wed/Fri"
- ✓ "weekdays"
- ✓ "every day"

## Understanding Medibot's Response

When you make a request, Medibot will:

1. **Create the Medication**: First, it adds your medication to the system
   - You'll see: "✓ Medication created successfully"
   
2. **Create the Schedule**: Then, it sets up the reminder schedule
   - You'll see: "✓ Schedule created successfully! Reminders have been automatically generated"

3. **Confirm Details**: Finally, it confirms what was set up
   - Example: "The medication will be taken every day at 08:00, 14:00, 20:00"

## Viewing Your Medications

To see all your medications, just ask:
```
"Show me my medications"
"What medications do I have?"
"List all my meds"
```

## Tips for Best Results

### ✅ Good Requests
- Be specific about times and frequency
- Include dosage information
- Mention any special instructions

### ❌ Avoid
- Very vague requests like "remind me about medicine"
- Conflicting information like "3 times at 2 times a day"
- Incomplete information without being ready to provide more details

## Common Questions

### Q: Can I edit a medication after creating it?
A: Currently, you can create new medications through Medibot. To edit existing ones, use the Reminders page.

### Q: What if I miss providing some information?
A: Medibot will ask you for the missing details in the conversation!

### Q: How do I stop a reminder?
A: Go to the Reminders page where you can manage, pause, or delete schedules.

### Q: Can I set up multiple medications at once?
A: Yes! Just list them in your message, like: "Set up reminders for Paracetamol at 8 AM and Vitamin C at 9 AM"

### Q: What timezone are the reminders in?
A: Reminders use your account's timezone setting (from Settings page).

## Troubleshooting

### "Failed to create medication"
- Check that you provided at least the medication name
- Make sure you're logged in
- Try again with a simpler request

### "Failed to create schedule"
- Ensure the medication was created first
- Verify your time format (use HH:MM like "08:00")
- Check that your date format is correct (YYYY-MM-DD)

### Tool calls are showing but no response
- Wait a moment - the AI is processing multiple steps
- Check your internet connection
- Refresh the page if it takes more than 30 seconds

## Example Conversations

### Conversation 1: Simple Setup
```
You: "I need to take Paracetamol 500mg three times a day"

Medibot: [Creates medication]
✓ Medication "Paracetamol" created successfully

[Creates schedule]
✓ Schedule created successfully! The medication will be taken 
  every day at 08:00, 14:00, 20:00.

All set! Your Paracetamol reminders are now active. You'll be 
notified at 8 AM, 2 PM, and 8 PM every day.
```

### Conversation 2: Weekly Schedule
```
You: "Set up Vitamin D supplement for Monday and Friday mornings"

Medibot: I'll set that up for you. What time in the morning would 
you like the reminder?

You: "9 AM"

Medibot: [Creates medication and schedule]
✓ All done! You'll be reminded to take Vitamin D every Monday 
  and Friday at 9:00 AM.
```

### Conversation 3: Complex Request
```
You: "I need antibiotics every 6 hours for the next 7 days, 
starting today. The medicine is Amoxicillin 500mg."

Medibot: [Creates medication]
✓ Medication "Amoxicillin 500mg" created successfully

[Creates schedule with interval]
✓ Schedule created! You'll be reminded every 6 hours for the 
  next 7 days. Your first reminder will be in approximately 6 hours.

Important: Make sure to complete the full course even if you 
feel better!
```

## Need More Help?

- Check the **Reminders** page to see all your scheduled medications
- Visit **Settings** to configure notification preferences
- Contact support if you encounter persistent issues

Happy medicating! 💊✨
