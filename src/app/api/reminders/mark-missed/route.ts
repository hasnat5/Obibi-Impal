import { NextResponse } from 'next/server';
import { ReminderService } from '@/lib/services';

/**
 * POST /api/reminders/mark-missed
 * Mark all pending reminders that are past due as 'missed'
 */
export async function POST() {
  try {
    const count = await ReminderService.markMissedReminders();
    
    return NextResponse.json({ 
      data: { count, message: `${count} reminders marked as missed` },
      error: null 
    });
  } catch (error: any) {
    console.error('Failed to mark missed reminders:', error);
    return NextResponse.json(
      { data: null, error: error.message },
      { status: 500 }
    );
  }
}
