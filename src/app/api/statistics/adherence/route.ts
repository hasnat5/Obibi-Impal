import { NextRequest, NextResponse } from 'next/server';
import { StatisticsService } from '@/lib/services';

// GET /api/statistics/adherence - Get medication adherence
export async function GET() {
  try {
    const adherence = await StatisticsService.getMedicationAdherence();
    return NextResponse.json({ data: adherence, error: null });
  } catch (error: any) {
    return NextResponse.json(
      { data: null, error: error.message },
      { status: 500 }
    );
  }
}
