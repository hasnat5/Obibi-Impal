'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
// using native input checkbox instead of missing Checkbox component
import { toast } from 'sonner';
import { AlertCircle } from 'lucide-react';
import type { FrequencyType } from '@/lib/types/database.types';
import type { DataFormJadwal } from '@/lib/models/jadwal-obat';
import type { HasilTambahJadwal } from '@/lib/controllers/jadwal-obat.controller';

interface AddScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  medicationId: string;
  onSuccess?: () => void;
}

const DAYS_OF_WEEK = [
  { value: 0, label: 'Minggu' },
  { value: 1, label: 'Senin' },
  { value: 2, label: 'Selasa' },
  { value: 3, label: 'Rabu' },
  { value: 4, label: 'Kamis' },
  { value: 5, label: 'Jumat' },
  { value: 6, label: 'Sabtu' },
];

export function AddScheduleDialog({
  open,
  onOpenChange,
  medicationId,
  onSuccess,
}: AddScheduleDialogProps) {
  const [loading, setLoading] = useState(false);
  const [frequencyType, setFrequencyType] = useState<FrequencyType>('daily');
  const [specificTimes, setSpecificTimes] = useState<string[]>(['08:00']); // Format 24 jam: HH:MM
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([]);
  const [intervalHours, setIntervalHours] = useState(6);
  const [startDate, setStartDate] = useState(() => {
    // Get local date without timezone conversion
    const { getLocalDateString } = require('@/lib/utils');
    return getLocalDateString();
  });
  const [endDate, setEndDate] = useState('');
  const [kesalahan, setKesalahan] = useState<string[]>([]);

  const handleAddTime = () => {
    // Tambah waktu baru dengan default 12:00 (format 24 jam)
    const lastTime = specificTimes[specificTimes.length - 1];
    const [hours] = lastTime.split(':').map(Number);
    const newHour = (hours + 4) % 24; // Tambah 4 jam dari waktu terakhir
    const newTime = `${String(newHour).padStart(2, '0')}:00`;
    setSpecificTimes([...specificTimes, newTime]);
  };

  const handleRemoveTime = (index: number) => {
    setSpecificTimes(specificTimes.filter((_, i) => i !== index));
  };

  const handleTimeChange = (index: number, value: string) => {
    const newTimes = [...specificTimes];
    newTimes[index] = value;
    setSpecificTimes(newTimes);
  };

  const toggleDayOfWeek = (day: number) => {
    if (daysOfWeek.includes(day)) {
      setDaysOfWeek(daysOfWeek.filter((d) => d !== day));
    } else {
      setDaysOfWeek([...daysOfWeek, day].sort());
    }
  };

  // Boundary TambahJadwalDialog: kirim isi form ke JadwalObatController (POST /api/schedules)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setKesalahan([]);

    const dataForm: DataFormJadwal = {
      obatId: medicationId,
      tipeFrekuensi: frequencyType,
      waktuMinum: specificTimes,
      hariDalamMinggu: daysOfWeek,
      intervalJam: intervalHours,
      tanggalMulai: startDate,
      tanggalSelesai: endDate || undefined,
    };

    try {
      const response = await fetch('/api/schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataForm),
      });
      const hasil: HasilTambahJadwal = await response.json();

      if (hasil.status === 'tidak_valid') {
        setKesalahan(hasil.kesalahan.map((k) => k.pesan));
        return;
      }
      if (hasil.status === 'gagal_simpan') {
        toast.error(hasil.pesan);
        return;
      }
      if (hasil.status === 'berhasil_tanpa_reminder') {
        toast.warning(hasil.peringatan);
      } else {
        toast.success('Jadwal berhasil ditambahkan');
      }
      onOpenChange(false);
      onSuccess?.();
    } catch {
      toast.error('Gagal menyimpan, periksa koneksi internet lalu coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(buka) => { if (!buka) setKesalahan([]); onOpenChange(buka); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Tambah Jadwal Minum Obat</DialogTitle>
          <DialogDescription>
            Atur jadwal rutin untuk minum obat ini. Gunakan format 24 jam (contoh: 08:00, 14:00, 20:00).
          </DialogDescription>
        </DialogHeader>



        <form onSubmit={handleSubmit} className="space-y-4">
          {kesalahan.length > 0 && (
            <div role="alert" className="flex gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <ul className="list-disc pl-4">
                {kesalahan.map((pesan) => <li key={pesan}>{pesan}</li>)}
              </ul>
            </div>
          )}

          {/* Frequency Type */}
          <div className="space-y-2">
            <Label>Tipe Jadwal</Label>
            <Select value={frequencyType} onValueChange={(value) => setFrequencyType(value as FrequencyType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Setiap Hari</SelectItem>
                <SelectItem value="weekly">Hari Tertentu (Mingguan)</SelectItem>
                <SelectItem value="interval">Interval Waktu</SelectItem>
                <SelectItem value="as_needed">Saat Diperlukan</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Daily Schedule */}
          {frequencyType === 'daily' && (
            <div className="space-y-2">
              <Label>Waktu Minum (format 24 jam)</Label>
              {specificTimes.map((time, index) => (
                <div key={index} className="flex gap-2">
                  <Input
                    type="text"
                    value={time}
                    onChange={(e) => {
                      let value = e.target.value;
                      value = value.replace(/[^0-9:]/g, '');
                      if (value.length === 2 && !value.includes(':')) {
                        value = value + ':';
                      }
                      handleTimeChange(index, value);
                    }}
                    onBlur={(e) => {
                      const value = e.target.value;
                      const match = value.match(/^(\d{1,2}):?(\d{0,2})$/);
                      if (match) {
                        let hours = parseInt(match[1]);
                        let minutes = match[2] ? parseInt(match[2]) : 0;
                        if (hours > 23) hours = 23;
                        if (minutes > 59) minutes = 59;
                        const formatted = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
                        handleTimeChange(index, formatted);
                      }
                    }}
                    placeholder="HH:MM (08:00, 14:30, 20:00)"
                    maxLength={5}
                    className="font-mono"
                    required
                  />
                  {specificTimes.length > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => handleRemoveTime(index)}
                    >
                      ✕
                    </Button>
                  )}
                </div>
              ))}
              <Button type="button" variant="outline" onClick={handleAddTime} className="w-full">
                + Tambah Waktu
              </Button>
            </div>
          )}

          {/* Weekly Schedule */}
          {frequencyType === 'weekly' && (
            <>
              <div className="space-y-2">
                <Label>Pilih Hari</Label>
                <div className="grid grid-cols-2 gap-2">
                  {DAYS_OF_WEEK.map((day) => (
                    <div key={day.value} className="flex items-center space-x-2">
                      <input
                        id={`day-${day.value}`}
                        type="checkbox"
                        checked={daysOfWeek.includes(day.value)}
                        onChange={() => toggleDayOfWeek(day.value)}
                        className="w-4 h-4 rounded"
                      />
                      <label htmlFor={`day-${day.value}`} className="text-sm cursor-pointer">
                        {day.label}
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Waktu Minum (format 24 jam)</Label>
                {specificTimes.map((time, index) => (
                  <div key={index} className="flex gap-2">
                    <Input
                      type="text"
                      value={time}
                      onChange={(e) => {
                        let value = e.target.value;
                        value = value.replace(/[^0-9:]/g, '');
                        if (value.length === 2 && !value.includes(':')) {
                          value = value + ':';
                        }
                        handleTimeChange(index, value);
                      }}
                      onBlur={(e) => {
                        const value = e.target.value;
                        const match = value.match(/^(\d{1,2}):?(\d{0,2})$/);
                        if (match) {
                          let hours = parseInt(match[1]);
                          let minutes = match[2] ? parseInt(match[2]) : 0;
                          if (hours > 23) hours = 23;
                          if (minutes > 59) minutes = 59;
                          const formatted = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
                          handleTimeChange(index, formatted);
                        }
                      }}
                      placeholder="HH:MM (08:00, 14:30, 20:00)"
                      maxLength={5}
                      className="font-mono"
                      required
                    />
                    {specificTimes.length > 1 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => handleRemoveTime(index)}
                      >
                        ✕
                      </Button>
                    )}
                  </div>
                ))}
                <Button type="button" variant="outline" onClick={handleAddTime} className="w-full">
                  + Tambah Waktu
                </Button>
              </div>
            </>
          )}

          {/* Interval Schedule */}
          {frequencyType === 'interval' && (
            <div className="space-y-2">
              <Label htmlFor="interval_hours">Setiap berapa jam sekali?</Label>
              <Input
                id="interval_hours"
                type="number"
                min="1"
                max="24"
                value={intervalHours}
                onChange={(e) => setIntervalHours(parseInt(e.target.value) || 6)}
                required
              />
              <p className="text-sm text-muted-foreground">
                Contoh: 6 jam = minum setiap 6 jam (4x sehari)
              </p>
            </div>
          )}

          {/* As Needed */}
          {frequencyType === 'as_needed' && (
            <div className="p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-900">
                Untuk obat yang diminum saat diperlukan saja, Anda tidak perlu mengatur jadwal otomatis.
                Anda bisa mencatat manual saat minum obat.
              </p>
            </div>
          )}

          {/* Date Range */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="start_date">Mulai Tanggal</Label>
              <Input
                id="start_date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="end_date">Sampai Tanggal (opsional)</Label>
              <Input
                id="end_date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                min={startDate}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => { setKesalahan([]); onOpenChange(false); }}
              disabled={loading}
            >
              Batal
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Menyimpan...' : 'Simpan Jadwal'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
