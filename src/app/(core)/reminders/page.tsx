'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import {
    Bell,
    Pill,
    Clock,
    TrendingUp,
    CheckCircle2,
    XCircle,
    AlertCircle,
    Calendar as CalendarIcon,
    Package,
    Settings,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
    Reminder,
    Medication,
    UserMedicationStats,
    MedicationAdherence,
    ReminderStatus,
} from '@/lib/types/database.types';
import { format } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { id as localeId } from 'date-fns/locale';
import { AddMedicationDialog } from '@/components/medications/add-medication-dialog';

interface ReminderWithMedication extends Reminder {
    medication: Medication;
}

export default function RemindersPage() {
    const [reminders, setReminders] = useState<ReminderWithMedication[]>([]);
    const [stats, setStats] = useState<UserMedicationStats | null>(null);
    const [adherence, setAdherence] = useState<MedicationAdherence[]>([]);
    const [loading, setLoading] = useState(true);
    const [addMedicationOpen, setAddMedicationOpen] = useState(false);
    const [activeTab, setActiveTab] = useState('overview');

    useEffect(() => {
        initializePage();
    }, []);

    const initializePage = async () => {
        setLoading(true);
        try {
            // First, mark any missed reminders
            console.log('🔍 Checking for missed reminders...');
            await fetch('/api/reminders/mark-missed', { method: 'POST' })
                .then(res => res.json())
                .then(result => {
                    if (result.data?.count > 0) {
                        console.log(`⚠️ Marked ${result.data.count} reminders as missed`);
                    }
                });
            
            // Then fetch all data
            await fetchAllData();
        } catch (error) {
            console.error('Failed to initialize page:', error);
            toast.error('Gagal memuat data');
            setLoading(false);
        }
    };

    const fetchAllData = async () => {
        try {
            await Promise.all([
                fetchReminders(),
                fetchStats(),
                fetchAdherence(),
            ]);
        } catch (error) {
            console.error('Failed to fetch data:', error);
            throw error;
        } finally {
            setLoading(false);
        }
    };

    const fetchReminders = async () => {
        try {
            const response = await fetch('/api/reminders?view=today');
            const result = await response.json();
            
            if (result.data) {
                setReminders(result.data);
            }
        } catch (error) {
            console.error('Failed to fetch reminders:', error);
        }
    };

    const fetchStats = async () => {
        try {
            console.log('📊 Fetching stats...');
            const response = await fetch('/api/statistics/user');
            const result = await response.json();
            console.log('📊 Stats fetched:', result.data);
            if (result.data) {
                setStats(result.data);
            }
        } catch (error) {
            console.error('Failed to fetch stats:', error);
        }
    };

    const fetchAdherence = async () => {
        try {
            console.log('📈 Fetching adherence...');
            const response = await fetch('/api/statistics/adherence');
            const result = await response.json();
            console.log('📈 Adherence fetched:', result.data?.length || 0, 'items');
            if (result.data) {
                setAdherence(result.data);
            }
        } catch (error) {
            console.error('Failed to fetch adherence:', error);
        }
    };

    const handleMarkAsTaken = async (reminderId: string) => {
        try {
            console.log('🟢 Marking as taken:', reminderId);
            
            const response = await fetch(`/api/reminders/${reminderId}/taken`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ quantity: 1 }),
            });

            const result = await response.json();
            console.log('🟢 Response:', result);
            
            if (result.error) {
                throw new Error(result.error);
            }

            toast.success('✓ Obat ditandai sudah diminum');
            
            // Update local state immediately for instant UI feedback
            setReminders(prev => prev.map(r => 
                r.id === reminderId 
                    ? { ...r, status: 'taken' as ReminderStatus, taken_at: new Date().toISOString(), taken_quantity: 1 }
                    : r
            ));
            
            // Then fetch fresh data
            await fetchAllData();
            console.log('✅ Data refreshed');
        } catch (error: any) {
            console.error('❌ Error:', error);
            toast.error('Gagal: ' + error.message);
        }
    };

    const handleMarkAsSkipped = async (reminderId: string) => {
        const notes = prompt('Alasan skip (opsional):');

        try {
            console.log('🔵 Marking as skipped:', reminderId);
            
            const response = await fetch(`/api/reminders/${reminderId}/skipped`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ notes }),
            });

            const result = await response.json();
            console.log('🔵 Response:', result);
            
            if (result.error) {
                throw new Error(result.error);
            }

            toast.success('Reminder dilewati');
            
            // Update local state immediately for instant UI feedback
            setReminders(prev => prev.map(r => 
                r.id === reminderId 
                    ? { ...r, status: 'skipped' as ReminderStatus, notes }
                    : r
            ));
            
            // Then fetch fresh data
            await fetchAllData();
            console.log('✅ Data refreshed');
        } catch (error: any) {
            console.error('❌ Error:', error);
            toast.error('Gagal: ' + error.message);
        }
    };

    const getStatusBadge = (status: ReminderStatus) => {
        const config: Record<ReminderStatus, { variant: any; label: string; icon: any }> = {
            pending: { variant: 'default', label: 'Menunggu', icon: Clock },
            sent: { variant: 'secondary', label: 'Dikirim', icon: Bell },
            taken: { variant: 'default', label: 'Sudah Minum', icon: CheckCircle2 },
            skipped: { variant: 'outline', label: 'Dilewati', icon: XCircle },
            missed: { variant: 'destructive', label: 'Terlewat', icon: AlertCircle },
        };

        const { variant, label, icon: Icon } = config[status];
        return (
            <Badge variant={variant} className="flex items-center gap-1">
                <Icon className="w-3 h-3" />
                {label}
            </Badge>
        );
    };

    const getAdherenceColor = (rate: number) => {
        if (rate >= 90) return 'text-green-600';
        if (rate >= 70) return 'text-yellow-600';
        return 'text-red-600';
    };

    const getAdherenceLabel = (rate: number) => {
        if (rate >= 90) return 'Sangat Baik';
        if (rate >= 70) return 'Cukup Baik';
        if (rate >= 50) return 'Perlu Perhatian';
        return 'Buruk';
    };

    const groupedReminders = reminders.reduce((acc, reminder) => {
        if (!acc[reminder.status]) {
            acc[reminder.status] = [];
        }
        acc[reminder.status].push(reminder);
        return acc;
    }, {} as Record<string, ReminderWithMedication[]>);

    if (loading) {
        return (
            <section className="h-full flex flex-col mx-auto w-full overflow-hidden">
                <header className="flex h-16 shrink-0 items-center gap-2 justify-between px-4 relative border-b">
                    <div className="flex items-center gap-2">
                        <SidebarTrigger className="-ml-1" />
                        <Separator orientation="vertical" className="mr-2 h-4" />
                        <Skeleton className="h-6 w-48" />
                    </div>
                </header>
                <div className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-6xl mx-auto space-y-6">
                        <Skeleton className="h-20 w-full" />
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            {[1, 2, 3, 4].map((i) => (
                                <Skeleton key={i} className="h-24" />
                            ))}
                        </div>
                        <Skeleton className="h-96 w-full" />
                    </div>
                </div>
            </section>
        );
    }

    return (
        <section className="h-full flex flex-col mx-auto w-full overflow-hidden">
            {/* Header */}
            <header className="flex h-16 shrink-0 items-center gap-2 justify-between px-4 relative border-b">
                <div className="flex items-center gap-2">
                    <SidebarTrigger className="-ml-1" />
                    <Separator orientation="vertical" className="mr-2 h-4" />
                    <h3 className="font-bold text-xl">Medication Reminders</h3>
                </div>
                <div className="flex gap-2">
                    <Link href="/medications">
                        <Button variant="outline" size="sm">
                            <Settings className="w-4 h-4 mr-2" />
                            Kelola Obat & Jadwal
                        </Button>
                    </Link>
                    <Button onClick={() => setAddMedicationOpen(true)} size="sm">
                        <Pill className="w-4 h-4 mr-2" />
                        Tambah Obat
                    </Button>
                </div>
            </header>

            {/* Main Content */}
            <div className="flex-1 overflow-y-auto p-6">
                <div className="max-w-6xl mx-auto space-y-6">
                    {/* Info Banner */}
                    <Alert className="bg-blue-50 border-blue-200">
                        <Bell className="h-4 w-4 text-blue-600" />
                        <AlertDescription className="ml-2">
                            <div className="flex items-start justify-between">
                                <div className="flex-1">
                                    <h4 className="font-semibold text-blue-900 mb-1">
                                        {format(new Date(), 'EEEE, dd MMMM yyyy', { locale: localeId })}
                                    </h4>
                                    <p className="text-sm text-blue-800">
                                        Jangan lupa minum obat sesuai jadwal untuk kesehatan yang optimal!
                                    </p>
                                </div>
                                {stats && stats.total_medications > 0 && stats.active_schedules === 0 && (
                                    <Link href="/medications">
                                        <Button size="sm" variant="outline" className="ml-4 bg-white">
                                            <Settings className="w-4 h-4 mr-2" />
                                            Atur Jadwal
                                        </Button>
                                    </Link>
                                )}
                            </div>
                        </AlertDescription>
                    </Alert>

                    {/* Stats Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <Card>
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm text-muted-foreground">Total Obat</p>
                                        <p className="text-2xl font-bold">{stats?.total_medications || 0}</p>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            {stats?.active_schedules || 0} jadwal aktif
                                        </p>
                                    </div>
                                    <Pill className="h-8 w-8 text-blue-500" />
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm text-muted-foreground">Reminder Hari Ini</p>
                                        <p className="text-2xl font-bold">{stats?.today_reminders || 0}</p>
                                        <div className="text-xs mt-1 space-y-0.5">
                                            <p className="text-green-600">
                                                ✓ {stats?.taken_today || 0} diminum
                                            </p>
                                            {(stats?.skipped_today || 0) > 0 && (
                                                <p className="text-orange-600">
                                                    ⊗ {stats?.skipped_today || 0} dilewati
                                                </p>
                                            )}
                                            {(stats?.missed_today || 0) > 0 && (
                                                <p className="text-red-600">
                                                    ✕ {stats?.missed_today || 0} terlewat
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <CalendarIcon className="h-8 w-8 text-green-500" />
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm text-muted-foreground">Kepatuhan 7 Hari</p>
                                        <p className={`text-2xl font-bold ${getAdherenceColor(stats?.adherence_rate_7days || 0)}`}>
                                            {stats?.adherence_rate_7days.toFixed(0) || 0}%
                                        </p>
                                        <p className={`text-xs mt-1 ${getAdherenceColor(stats?.adherence_rate_7days || 0)}`}>
                                            {getAdherenceLabel(stats?.adherence_rate_7days || 0)}
                                        </p>
                                    </div>
                                    <TrendingUp className="h-8 w-8 text-purple-500" />
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm text-muted-foreground">Status Hari Ini</p>
                                        <div className="flex items-baseline gap-2 mt-1">
                                            {(stats?.missed_today || 0) > 0 ? (
                                                <p className="text-2xl font-bold text-red-600">
                                                    {stats?.missed_today || 0} terlewat
                                                </p>
                                            ) : (stats?.skipped_today || 0) > 0 ? (
                                                <p className="text-2xl font-bold text-orange-600">
                                                    {stats?.skipped_today || 0} dilewati
                                                </p>
                                            ) : (
                                                <p className="text-2xl font-bold text-green-600">
                                                    Semua OK
                                                </p>
                                            )}
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            {stats?.pending_today || 0} pending
                                        </p>
                                    </div>
                                    <AlertCircle className="h-8 w-8 text-orange-500" />
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Tabs */}
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                        <TabsList className="grid w-full grid-cols-3">
                            <TabsTrigger value="overview">Ringkasan</TabsTrigger>
                            <TabsTrigger value="reminders">
                                Reminder Hari Ini ({reminders.length})
                            </TabsTrigger>
                            <TabsTrigger value="adherence">Statistik</TabsTrigger>
                        </TabsList>

                        {/* Overview Tab */}
                        <TabsContent value="overview" className="space-y-4">
                            {/* Adherence Overview */}
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <TrendingUp className="w-5 h-5" />
                                        Tingkat Kepatuhan (7 Hari Terakhir)
                                    </CardTitle>
                                    <CardDescription>
                                        Persentase reminder yang berhasil diselesaikan
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-4">
                                        <div>
                                            <div className="flex items-center justify-between mb-2">
                                                <span className={`text-4xl font-bold ${getAdherenceColor(stats?.adherence_rate_7days || 0)}`}>
                                                    {stats?.adherence_rate_7days.toFixed(1) || 0}%
                                                </span>
                                                <span className={`text-sm font-medium ${getAdherenceColor(stats?.adherence_rate_7days || 0)}`}>
                                                    {getAdherenceLabel(stats?.adherence_rate_7days || 0)}
                                                </span>
                                            </div>
                                            <Progress value={stats?.adherence_rate_7days || 0} className="h-3" />
                                        </div>

                                        <div className="grid grid-cols-3 gap-4 pt-4 border-t">
                                            <div className="text-center">
                                                <CheckCircle2 className={`w-8 h-8 mx-auto mb-2 ${(stats?.adherence_rate_7days || 0) >= 90 ? 'text-green-600' : 'text-gray-300'}`} />
                                                <p className="text-xs text-muted-foreground">≥ 90% Excellent</p>
                                            </div>
                                            <div className="text-center">
                                                <AlertCircle className={`w-8 h-8 mx-auto mb-2 ${(stats?.adherence_rate_7days || 0) >= 70 && (stats?.adherence_rate_7days || 0) < 90 ? 'text-yellow-600' : 'text-gray-300'}`} />
                                                <p className="text-xs text-muted-foreground">70-89% Good</p>
                                            </div>
                                            <div className="text-center">
                                                <XCircle className={`w-8 h-8 mx-auto mb-2 ${(stats?.adherence_rate_7days || 0) < 70 ? 'text-red-600' : 'text-gray-300'}`} />
                                                <p className="text-xs text-muted-foreground">&lt; 70% Need Attention</p>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Upcoming Reminders */}
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <Clock className="w-5 h-5" />
                                        Reminder Menunggu
                                    </CardTitle>
                                    <CardDescription>Obat yang perlu diminum hari ini</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {groupedReminders.pending?.length ? (
                                        <ScrollArea className="h-[400px]">
                                            <div className="space-y-3">
                                                {groupedReminders.pending.map((reminder) => (
                                                    <ReminderCard
                                                        key={reminder.id}
                                                        reminder={reminder}
                                                        onMarkAsTaken={handleMarkAsTaken}
                                                        onMarkAsSkipped={handleMarkAsSkipped}
                                                    />
                                                ))}
                                            </div>
                                        </ScrollArea>
                                    ) : (
                                        <div className="text-center py-8">
                                            <CheckCircle2 className="w-12 h-12 mx-auto text-green-500 mb-2" />
                                            <p className="text-sm text-muted-foreground">
                                                Semua reminder hari ini sudah selesai! 🎉
                                            </p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Reminders Tab */}
                        <TabsContent value="reminders" className="space-y-4">
                            {reminders.length === 0 ? (
                                <Card>
                                    <CardContent className="py-10 text-center">
                                        <Pill className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                                        <p className="text-lg font-medium">Belum ada reminder untuk hari ini</p>
                                        <p className="text-sm text-muted-foreground mt-2 mb-4">
                                            Tambahkan obat dan atur jadwalnya untuk memulai.
                                        </p>
                                        <div className="flex gap-2 justify-center">
                                            <Button onClick={() => setAddMedicationOpen(true)}>
                                                <Pill className="w-4 h-4 mr-2" />
                                                Tambah Obat
                                            </Button>
                                            <Link href="/medications">
                                                <Button variant="outline">
                                                    <Settings className="w-4 h-4 mr-2" />
                                                    Atur Jadwal
                                                </Button>
                                            </Link>
                                        </div>
                                    </CardContent>
                                </Card>
                            ) : (
                                <>
                                    <Tabs defaultValue="all" className="w-full">
                                        <TabsList>
                                            <TabsTrigger value="all">Semua ({reminders.length})</TabsTrigger>
                                            <TabsTrigger value="pending">
                                                Menunggu ({groupedReminders.pending?.length || 0})
                                            </TabsTrigger>
                                            <TabsTrigger value="taken">
                                                Sudah Diminum ({groupedReminders.taken?.length || 0})
                                            </TabsTrigger>
                                        </TabsList>

                                        <TabsContent value="all" className="space-y-4 mt-4">
                                            {reminders.map((reminder) => (
                                                <ReminderCard
                                                    key={reminder.id}
                                                    reminder={reminder}
                                                    onMarkAsTaken={handleMarkAsTaken}
                                                    onMarkAsSkipped={handleMarkAsSkipped}
                                                />
                                            ))}
                                        </TabsContent>

                                        <TabsContent value="pending" className="space-y-4 mt-4">
                                            {groupedReminders.pending?.map((reminder) => (
                                                <ReminderCard
                                                    key={reminder.id}
                                                    reminder={reminder}
                                                    onMarkAsTaken={handleMarkAsTaken}
                                                    onMarkAsSkipped={handleMarkAsSkipped}
                                                />
                                            )) || (
                                                <p className="text-center text-muted-foreground py-8">
                                                    Tidak ada reminder menunggu
                                                </p>
                                            )}
                                        </TabsContent>

                                        <TabsContent value="taken" className="space-y-4 mt-4">
                                            {groupedReminders.taken?.map((reminder) => (
                                                <ReminderCard
                                                    key={reminder.id}
                                                    reminder={reminder}
                                                    onMarkAsTaken={handleMarkAsTaken}
                                                    onMarkAsSkipped={handleMarkAsSkipped}
                                                />
                                            )) || (
                                                <p className="text-center text-muted-foreground py-8">
                                                    Belum ada obat yang diminum
                                                </p>
                                            )}
                                        </TabsContent>
                                    </Tabs>
                                </>
                            )}
                        </TabsContent>

                        {/* Adherence Tab */}
                        <TabsContent value="adherence" className="space-y-4">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Kepatuhan Per Obat (30 Hari Terakhir)</CardTitle>
                                    <CardDescription>
                                        Rincian tingkat kepatuhan untuk setiap obat
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {adherence.length === 0 ? (
                                        <div className="text-center py-8">
                                            <Package className="w-12 h-12 mx-auto text-muted-foreground mb-2" />
                                            <p className="text-sm text-muted-foreground">
                                                Belum ada data kepatuhan. Mulai minum obat sesuai jadwal untuk melihat
                                                statistik.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="space-y-6">
                                            {adherence.map((med) => (
                                                <div key={med.medication_id} className="space-y-2">
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex-1">
                                                            <p className="font-medium text-lg">{med.medication_name}</p>
                                                            <p className="text-sm text-muted-foreground">
                                                                <span className="text-green-600">{med.times_taken} diminum</span>
                                                                {' • '}
                                                                <span className="text-red-600">{med.times_missed} terlewat</span>
                                                                {' • '}
                                                                <span className="text-gray-600">{med.times_skipped} dilewati</span>
                                                            </p>
                                                        </div>
                                                        <span
                                                            className={`text-2xl font-bold ${getAdherenceColor(
                                                                med.adherence_percentage
                                                            )}`}
                                                        >
                                                            {med.adherence_percentage.toFixed(1)}%
                                                        </span>
                                                    </div>
                                                    <Progress value={med.adherence_percentage} className="h-2" />
                                                    {med.adherence_percentage < 70 && (
                                                        <p className="text-xs text-red-600 flex items-center gap-1">
                                                            <AlertCircle className="w-3 h-3" />
                                                            Perlu perhatian - tingkat kepatuhan rendah
                                                        </p>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Tips Card */}
                            <Card className="bg-blue-50 border-blue-200">
                                <CardHeader>
                                    <CardTitle className="text-blue-900 flex items-center gap-2">
                                        <Bell className="w-5 h-5" />
                                        💡 Tips Meningkatkan Kepatuhan
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2 text-sm text-blue-900">
                                    <p>✓ Aktifkan notifikasi untuk reminder tepat waktu</p>
                                    <p>✓ Simpan obat di tempat yang mudah terlihat</p>
                                    <p>✓ Gunakan pill organizer untuk organisasi yang lebih baik</p>
                                    <p>✓ Catat alasan jika melewatkan obat untuk evaluasi dengan dokter</p>
                                    <p>✓ Pastikan stok obat selalu tersedia</p>
                                    <p>✓ Set alarm di HP sebagai backup reminder</p>
                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>
                </div>
            </div>

            <AddMedicationDialog
                open={addMedicationOpen}
                onOpenChange={setAddMedicationOpen}
                onSuccess={fetchAllData}
            />
        </section>
    );
}

// Reminder Card Component
function ReminderCard({
    reminder,
    onMarkAsTaken,
    onMarkAsSkipped,
}: {
    reminder: ReminderWithMedication;
    onMarkAsTaken: (id: string) => void;
    onMarkAsSkipped: (id: string) => void;
}) {
    const medication = reminder.medication;
    const isPending = reminder.status === 'pending';
    const isTaken = reminder.status === 'taken';

    const getStatusBadge = (status: ReminderStatus) => {
        const config: Record<ReminderStatus, { variant: any; label: string }> = {
            pending: { variant: 'default', label: 'Menunggu' },
            sent: { variant: 'secondary', label: 'Dikirim' },
            taken: { variant: 'default', label: 'Sudah Minum' },
            skipped: { variant: 'outline', label: 'Dilewati' },
            missed: { variant: 'destructive', label: 'Terlewat' },
        };

        const { variant, label } = config[status];
        return <Badge variant={variant}>{label}</Badge>;
    };

    return (
        <Card className="transition-all hover:shadow-md">
            <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                        <div
                            className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg"
                            style={{ backgroundColor: medication.color || '#4ECDC4' }}
                        >
                            {medication.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                            <CardTitle className="text-lg">{medication.name}</CardTitle>
                            <CardDescription className="flex items-center gap-2">
                                <Package className="w-3 h-3" />
                                {medication.dosage} {medication.dosage_unit}
                                <Clock className="w-3 h-3 ml-2" />
                                {(() => {
                                    // WORKAROUND: DB stores WIB time as UTC (wrong offset)
                                    // Example: User wants 19:49 WIB, but DB stores as 19:49 UTC
                                    // Solution: Extract time from UTC string directly (ignore timezone conversion)
                                    const timeStr = reminder.reminder_time;
                                    
                                    // If it's already a time string (HH:mm), use it directly
                                    if (timeStr.match(/^\d{2}:\d{2}$/)) {
                                        return `${timeStr} WIB`;
                                    }
                                    
                                    // Extract HH:mm from ISO string directly (treat as WIB)
                                    // Format: "2025-11-21T19:49:00+00:00" → extract "19:49"
                                    const match = timeStr.match(/T(\d{2}):(\d{2})/);
                                    if (match) {
                                        return `${match[1]}:${match[2]} WIB`;
                                    }
                                    
                                    // Fallback to formatInTimeZone
                                    try {
                                        return `${formatInTimeZone(timeStr, 'UTC', 'HH:mm')} WIB`;
                                    } catch (e) {
                                        return timeStr;
                                    }
                                })()}
                            </CardDescription>
                        </div>
                    </div>
                    {getStatusBadge(reminder.status)}
                </div>
            </CardHeader>

            <CardContent className="space-y-3">
                {medication.instructions && (
                    <p className="text-sm text-muted-foreground flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        {medication.instructions}
                    </p>
                )}

                {isTaken && reminder.taken_at && (
                    <div className="p-3 bg-green-50 rounded-lg">
                        <p className="text-sm text-green-700 flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4" />
                            Diminum pada {format(new Date(reminder.taken_at), 'HH:mm')}
                        </p>
                    </div>
                )}

                {reminder.status === 'skipped' && reminder.notes && (
                    <div className="p-3 bg-gray-50 rounded-lg">
                        <p className="text-sm text-gray-700 flex items-start gap-2">
                            <XCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            {reminder.notes}
                        </p>
                    </div>
                )}

                {reminder.status === 'missed' && (
                    <div className="p-3 bg-red-50 rounded-lg">
                        <p className="text-sm text-red-700 flex items-center gap-2">
                            <AlertCircle className="w-4 h-4" />
                            Reminder terlewat
                        </p>
                    </div>
                )}

                {isPending && (
                    <div className="flex gap-2 pt-2">
                        <Button onClick={() => onMarkAsTaken(reminder.id)} className="flex-1" size="sm">
                            <CheckCircle2 className="w-4 h-4 mr-2" />
                            Sudah Minum
                        </Button>
                        <Button
                            onClick={() => onMarkAsSkipped(reminder.id)}
                            variant="outline"
                            className="flex-1"
                            size="sm"
                        >
                            <XCircle className="w-4 h-4 mr-2" />
                            Lewati
                        </Button>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
