import { NextRequest, NextResponse } from 'next/server';
import { MedicationService } from '@/lib/services';
import { Obat } from '@/lib/models/obat';

// GET /api/medications - Get all medications
export async function GET() {
  try {
    const medications = await MedicationService.getMedications();
    return NextResponse.json({ data: medications, error: null });
  } catch (error: any) {
    return NextResponse.json(
      { data: null, error: error.message },
      { status: 500 }
    );
  }
}

// POST /api/medications - Create new medication
export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ data: null, error: 'Data form tidak terbaca.', kesalahan: [] }, { status: 400 });
    }

    // Defensive coding: tolak data form yang tidak benar sebelum menyentuh basis data
    const obat = Obat.dariForm(body);
    const kesalahan = obat.validasi();
    if (kesalahan.length > 0) {
      return NextResponse.json(
        { data: null, error: kesalahan.map((k) => k.pesan).join(' '), kesalahan },
        { status: 400 }
      );
    }

    const medication = await MedicationService.createMedication(obat.keInput());
    return NextResponse.json({ data: medication, error: null }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { data: null, error: error.message },
      { status: 500 }
    );
  }
}
