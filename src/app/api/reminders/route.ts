import { NextRequest, NextResponse } from 'next/server';
import { ReminderService } from '@/lib/services';

// GET /api/reminders - Get reminders with filters
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const view = searchParams.get('view'); // 'today' | 'upcoming'
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');

    let reminders;

    if (view === 'upcoming') {
      reminders = await ReminderService.getUpcomingReminders();
    } else if (view === 'today') {
      reminders = await ReminderService.getTodayReminders();
    } else if (startDate && endDate) {
      reminders = await ReminderService.getRemindersByDateRange(startDate, endDate);
    } else {
      reminders = await ReminderService.getTodayReminders();
    }

    return NextResponse.json({ data: reminders, error: null });
  } catch (error: any) {
    return NextResponse.json(
      { data: null, error: error.message },
      { status: 500 }
    );
  }
}
