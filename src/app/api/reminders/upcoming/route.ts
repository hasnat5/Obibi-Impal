import { NextResponse } from 'next/server';
import { ReminderService } from '@/lib/services';

// GET /api/reminders/upcoming - Get upcoming reminders for notifications
export async function GET() {
  try {
    const reminders = await ReminderService.getUpcomingReminders();
    
    return NextResponse.json(reminders);
  } catch (error: any) {
    console.error('Error fetching upcoming reminders:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch reminders' },
      { status: 500 }
    );
  }
}
