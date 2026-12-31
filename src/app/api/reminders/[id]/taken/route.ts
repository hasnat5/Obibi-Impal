import { NextRequest, NextResponse } from 'next/server';
import { ReminderService } from '@/lib/services';

// PATCH /api/reminders/[id]/taken - Mark reminder as taken
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { quantity, notes } = body;

    const reminder = await ReminderService.markAsTaken(
      id,
      quantity,
      notes
    );

    return NextResponse.json({ data: reminder, error: null });
  } catch (error: any) {
    return NextResponse.json(
      { data: null, error: error.message },
      { status: 500 }
    );
  }
}
