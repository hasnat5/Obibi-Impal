'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { AddMedicationDialog } from '@/components/medications/add-medication-dialog';
import { AddScheduleDialog } from '@/components/medications/add-schedule-dialog';
import type { Medication, MedicationSchedule } from '@/lib/types/database.types';
import { Pill, Calendar, Package, AlertCircle, X, Clock } from 'lucide-react';
import { useMedicationReminders } from '@/hooks/use-medication-reminders';

export default function MedicationsPage() {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [selectedMedication, setSelectedMedication] = useState<Medication | null>(null);
  const [schedules, setSchedules] = useState<MedicationSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [addMedicationOpen, setAddMedicationOpen] = useState(false);
  const [addScheduleOpen, setAddScheduleOpen] = useState(false);
  
  // Initialize medication reminders notification
  const { initializeReminders } = useMedicationReminders();

  useEffect(() => {
    fetchMedications();
  }, []);

  useEffect(() => {
    if (selectedMedication) {
      fetchSchedules(selectedMedication.id);
    }
  }, [selectedMedication]);

  const fetchMedications = async () => {
    try {
      const response = await fetch('/api/medications');
      const result = await response.json();
      if (result.data) {
        setMedications(result.data);
        if (result.data.length > 0 && !selectedMedication) {
          setSelectedMedication(result.data[0]);
        }
      }
    } catch (error) {
      console.error('Failed to fetch medications:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSchedules = async (medicationId: string) => {
    try {
      const response = await fetch(`/api/schedules?medication_id=${medicationId}`);
      const result = await response.json();
      if (result.data) {
        setSchedules(result.data);
      }
    } catch (error) {
      console.error('Failed to fetch schedules:', error);
    }
  };

  // Re-initialize reminders when medications or schedules change
  const handleRefreshReminders = async () => {
    await initializeReminders();
  };

  const handleDeleteMedication = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus obat ini?')) return;

    try {
      const response = await fetch(`/api/medications/${id}`, {
        method: 'DELETE',
      });

      const result = await response.json();
      if (result.error) {
        throw new Error(result.error);
      }

      fetchMedications();
      if (selectedMedication?.id === id) {
        setSelectedMedication(null);
      }
    } catch (error: any) {
      alert('Gagal menghapus obat: ' + error.message);
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus jadwal ini?')) return;

    try {
      const response = await fetch(`/api/schedules/${id}`, {
        method: 'DELETE',
      });

      const result = await response.json();
      if (result.error) {
        throw new Error(result.error);
      }

      if (selectedMedication) {
        fetchSchedules(selectedMedication.id);
      }
    } catch (error: any) {
      alert('Gagal menghapus jadwal: ' + error.message);
    }
  };

  const getFrequencyLabel = (schedule: MedicationSchedule) => {
    const labels: Record<string, string> = {
      daily: 'Setiap Hari',
      weekly: 'Mingguan',
      interval: `Setiap ${schedule.interval_hours} jam`,
      as_needed: 'Saat Diperlukan',
    };
    return labels[schedule.frequency_type] || schedule.frequency_type;
  };

  if (loading) {
    return (
      <div className="container mx-auto p-6 space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid md:grid-cols-3 gap-6">
          <Skeleton className="h-96" />
          <Skeleton className="h-96 md:col-span-2" />
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Kelola Obat</h1>
        <Button onClick={() => setAddMedicationOpen(true)}>
          <Pill className="w-4 h-4 mr-2" />
          Tambah Obat
        </Button>
      </div>

      {medications.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <Pill className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
            <p className="text-lg font-medium">Belum ada obat</p>
            <p className="text-sm text-muted-foreground mt-2 mb-4">
              Tambahkan obat pertama Anda untuk memulai tracking.
            </p>
            <Button onClick={() => setAddMedicationOpen(true)}>
              <Pill className="w-4 h-4 mr-2" />
              Tambah Obat
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-3 gap-6">
          {/* Medication List */}
          <Card>
            <CardHeader>
              <CardTitle>Daftar Obat</CardTitle>
              <CardDescription>{medications.length} obat terdaftar</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {medications.map((med) => (
                <div
                  key={med.id}
                  onClick={() => setSelectedMedication(med)}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedMedication?.id === med.id
                      ? 'bg-primary/10 border-primary'
                      : 'hover:bg-muted'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm"
                      style={{ backgroundColor: med.color || '#4ECDC4' }}
                    >
                      {med.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{med.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {med.dosage} {med.dosage_unit}
                      </p>
                    </div>
                    {med.stock_quantity <= med.stock_alert_threshold && (
                      <AlertCircle className="w-4 h-4 text-orange-500" />
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Medication Detail */}
          {selectedMedication && (
            <div className="md:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      <div
                        className="w-16 h-16 rounded-full flex items-center justify-center text-white font-bold text-2xl"
                        style={{ backgroundColor: selectedMedication.color || '#4ECDC4' }}
                      >
                        {selectedMedication.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <CardTitle className="text-2xl">{selectedMedication.name}</CardTitle>
                        <CardDescription>
                          {selectedMedication.dosage} {selectedMedication.dosage_unit}
                        </CardDescription>
                      </div>
                    </div>
                    <Button
                      variant="destructive"
                      size="icon"
                      onClick={() => handleDeleteMedication(selectedMedication.id)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {selectedMedication.description && (
                    <div>
                      <p className="text-sm font-medium mb-1">Deskripsi</p>
                      <p className="text-sm text-muted-foreground">
                        {selectedMedication.description}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 bg-muted rounded-lg">
                      <div className="flex items-center gap-2 mb-1">
                        <Package className="w-4 h-4 text-muted-foreground" />
                        <p className="text-sm font-medium">Stok</p>
                      </div>
                      <p className="text-2xl font-bold">
                        {selectedMedication.stock_quantity}
                      </p>
                      {selectedMedication.stock_quantity <= selectedMedication.stock_alert_threshold && (
                        <Badge variant="destructive" className="mt-2">
                          Stok Rendah
                        </Badge>
                      )}
                    </div>

                    <div className="p-3 bg-muted rounded-lg">
                      <div className="flex items-center gap-2 mb-1">
                        <AlertCircle className="w-4 h-4 text-muted-foreground" />
                        <p className="text-sm font-medium">Alert Threshold</p>
                      </div>
                      <p className="text-2xl font-bold">
                        {selectedMedication.stock_alert_threshold}
                      </p>
                    </div>
                  </div>

                  {selectedMedication.instructions && (
                    <div>
                      <p className="text-sm font-medium mb-1">Instruksi Penggunaan</p>
                      <p className="text-sm text-muted-foreground">
                        {selectedMedication.instructions}
                      </p>
                    </div>
                  )}

                  {selectedMedication.side_effects && (
                    <div>
                      <p className="text-sm font-medium mb-1">Efek Samping</p>
                      <p className="text-sm text-muted-foreground">
                        {selectedMedication.side_effects}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Schedules */}
              <Card>
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <div>
                      <CardTitle>Jadwal Minum Obat</CardTitle>
                      <CardDescription>
                        {schedules.length} jadwal aktif
                      </CardDescription>
                    </div>
                    <Button
                      onClick={() => setAddScheduleOpen(true)}
                      size="sm"
                    >
                      <Calendar className="w-4 h-4 mr-2" />
                      Tambah Jadwal
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {schedules.length === 0 ? (
                    <div className="text-center py-8">
                      <Calendar className="w-12 h-12 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">
                        Belum ada jadwal. Tambahkan jadwal untuk mulai reminder.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {schedules.map((schedule) => (
                        <div
                          key={schedule.id}
                          className="p-4 border rounded-lg space-y-2"
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium">
                                {getFrequencyLabel(schedule)}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {schedule.start_date}
                                {schedule.end_date && ` - ${schedule.end_date}`}
                              </p>
                            </div>
                            <div className="flex gap-2">
                              <Badge variant={schedule.is_active ? 'default' : 'secondary'}>
                                {schedule.is_active ? 'Aktif' : 'Tidak Aktif'}
                              </Badge>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteSchedule(schedule.id)}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>

                          {schedule.specific_times && schedule.specific_times.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {schedule.specific_times.map((time, idx) => (
                                <Badge key={idx} variant="outline">
                                  <Clock className="w-3 h-3 mr-1" />
                                  {time}
                                </Badge>
                              ))}
                            </div>
                          )}

                          {schedule.days_of_week && schedule.days_of_week.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((day, idx) => (
                                <Badge
                                  key={idx}
                                  variant={schedule.days_of_week!.includes(idx) ? 'default' : 'outline'}
                                  className="text-xs"
                                >
                                  {day}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      <AddMedicationDialog
        open={addMedicationOpen}
        onOpenChange={setAddMedicationOpen}
        onSuccess={fetchMedications}
      />

      {selectedMedication && (
        <AddScheduleDialog
          open={addScheduleOpen}
          onOpenChange={setAddScheduleOpen}
          medicationId={selectedMedication.id}
          onSuccess={() => {
            fetchSchedules(selectedMedication.id);
          }}
        />
      )}
    </div>
  );
}
