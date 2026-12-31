import { NextRequest, NextResponse } from 'next/server';
import { StatisticsService } from '@/lib/services';

// GET /api/statistics/user - Get user medication statistics
export async function GET() {
  try {
    const stats = await StatisticsService.getUserStats();
    return NextResponse.json({ data: stats, error: null });
  } catch (error: any) {
    return NextResponse.json(
      { data: null, error: error.message },
      { status: 500 }
    );
  }
}
