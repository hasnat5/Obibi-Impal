import { NextRequest, NextResponse } from 'next/server';
import { ScheduleService } from '@/lib/services';
import { createClient } from '@/lib/supabase/server';
import { JadwalObatController } from '@/lib/controllers/jadwal-obat.controller';
import type { DataFormJadwal } from '@/lib/models/jadwal-obat';
import { getLocalDateString } from '@/lib/utils';

// GET /api/schedules?medication_id=xxx
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const medicationId = searchParams.get('medication_id');

    if (!medicationId) {
      return NextResponse.json(
        { data: null, error: 'medication_id is required' },
        { status: 400 }
      );
    }

    const schedules = await ScheduleService.getSchedulesByMedication(medicationId);
    return NextResponse.json({ data: schedules, error: null });
  } catch (error: any) {
    return NextResponse.json(
      { data: null, error: error.message },
      { status: 500 }
    );
  }
}

// POST /api/schedules - Use case Input Jadwal Minum Obat (lihat JadwalObatController)
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ status: 'gagal_simpan', pesan: 'Sesi berakhir, silakan login kembali.' }, { status: 401 });
  }

  let data: DataFormJadwal;
  try {
    data = await request.json();
  } catch {
    return NextResponse.json({ status: 'tidak_valid', kesalahan: [{ field: 'obatId', pesan: 'Data form tidak terbaca.' }] }, { status: 400 });
  }

  const controller = new JadwalObatController(supabase, () => getLocalDateString());
  const hasil = await controller.tambahJadwal(data);

  const kodeHttp = { berhasil: 201, berhasil_tanpa_reminder: 201, tidak_valid: 400, gagal_simpan: 500 }[hasil.status];
  return NextResponse.json(hasil, { status: kodeHttp });
}
