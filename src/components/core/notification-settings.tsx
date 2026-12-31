'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Bell, BellOff, TestTube } from 'lucide-react';
import { useMedicationReminders } from '@/hooks/use-medication-reminders';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function NotificationSettings() {
  const {
    isPermissionGranted,
    reminders,
    requestPermission,
    showTestNotification,
  } = useMedicationReminders();

  const handleToggleNotifications = async () => {
    if (!isPermissionGranted) {
      await requestPermission();
    } else {
      // Buka pengaturan browser untuk disable
      alert(
        'Untuk menonaktifkan notifikasi, silakan ubah pengaturan di browser Anda.\n\nChrome: Settings > Privacy and security > Site settings > Notifications\nFirefox: Settings > Privacy & Security > Permissions > Notifications'
      );
    }
  };

  const handleTestNotification = async () => {
    if (!isPermissionGranted) {
      alert('Aktifkan notifikasi terlebih dahulu');
      return;
    }
    await showTestNotification();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Pengaturan Notifikasi
        </CardTitle>
        <CardDescription>
          Kelola notifikasi pengingat minum obat Anda
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Permission Status */}
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <Label htmlFor="notifications" className="text-base">
              Notifikasi Desktop
            </Label>
            <p className="text-sm text-muted-foreground">
              Terima pengingat untuk minum obat tepat waktu
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge
              variant={isPermissionGranted ? 'default' : 'secondary'}
              className="gap-1"
            >
              {isPermissionGranted ? (
                <>
                  <Bell className="h-3 w-3" />
                  Aktif
                </>
              ) : (
                <>
                  <BellOff className="h-3 w-3" />
                  Nonaktif
                </>
              )}
            </Badge>
            <Switch
              id="notifications"
              checked={isPermissionGranted}
              onCheckedChange={handleToggleNotifications}
            />
          </div>
        </div>

        {/* Info Alert */}
        {!isPermissionGranted && (
          <Alert>
            <Bell className="h-4 w-4" />
            <AlertDescription>
              Aktifkan notifikasi agar tidak melewatkan jadwal minum obat Anda.
              Anda akan menerima pengingat otomatis sesuai jadwal yang telah
              ditentukan.
            </AlertDescription>
          </Alert>
        )}

        {/* Active Reminders Count */}
        {isPermissionGranted && (
          <div className="rounded-lg border bg-muted/50 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Reminder Aktif</p>
                <p className="text-xs text-muted-foreground">
                  Dalam 24 jam ke depan
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold">{reminders.length}</p>
                <p className="text-xs text-muted-foreground">pengingat</p>
              </div>
            </div>
          </div>
        )}

        {/* Test Notification */}
        <div className="pt-4 border-t">
          <Button
            onClick={handleTestNotification}
            variant="outline"
            disabled={!isPermissionGranted}
            className="w-full"
          >
            <TestTube className="mr-2 h-4 w-4" />
            Test Notifikasi
          </Button>
          <p className="text-xs text-muted-foreground text-center mt-2">
            Kirim notifikasi test untuk memastikan fitur berjalan dengan baik
          </p>
        </div>

        {/* Instructions */}
        <div className="space-y-2 pt-4 border-t">
          <p className="text-sm font-medium">Cara Kerja Notifikasi:</p>
          <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
            <li>Notifikasi muncul otomatis sesuai jadwal obat</li>
            <li>Klik notifikasi untuk langsung ke halaman medications</li>
            <li>Notifikasi tetap muncul meskipun browser tertutup (jika didukung)</li>
            <li>Anda bisa menonaktifkan kapan saja di pengaturan browser</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
