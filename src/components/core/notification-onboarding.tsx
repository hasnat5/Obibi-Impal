'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Bell, BellOff } from 'lucide-react';
import { NotificationService } from '@/lib/services/notification.service';
import { ServiceWorkerService } from '@/lib/services/service-worker.service';

export function NotificationOnboarding() {
  const [showDialog, setShowDialog] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    // Mark as mounted (client-side only)
    setIsMounted(true);
    console.log('✅ NotificationOnboarding component mounted');

    // Expose untuk debugging di browser console
    if (typeof window !== 'undefined') {
      (window as any).NotificationService = NotificationService;
      (window as any).ServiceWorkerService = ServiceWorkerService;
      (window as any).showNotificationDialog = () => {
        console.log('🔔 Force showing dialog');
        setShowDialog(true);
      };
      console.log('💡 Debug: Run showNotificationDialog() to force show dialog');
    }
  }, []);

  useEffect(() => {
    if (!isMounted) {
      console.log('⏳ Waiting for component to mount...');
      return;
    }

    console.log('🔍 Starting onboarding check...');

    // Cek apakah perlu show onboarding
    const isSupported = NotificationService.isSupported();
    const hasBeenAsked = NotificationService.hasBeenAsked();
    const permissionStatus = NotificationService.getPermissionStatus();

    console.log('🔔 Notification Onboarding Check:', {
      isSupported,
      hasBeenAsked,
      permissionStatus,
      isMounted,
    });

    // Show dialog jika:
    // 1. Browser support notifications
    // 2. User belum pernah ditanya ATAU permission masih default
    const shouldShow =
      isSupported &&
      (!hasBeenAsked || permissionStatus === 'default');

    console.log('🔔 Should show onboarding?', shouldShow);

    if (shouldShow) {
      // Delay 1 detik agar tidak terlalu abrupt
      const timer = setTimeout(() => {
        console.log('🔔 Showing onboarding dialog NOW');
        setShowDialog(true);
      }, 1000);

      return () => clearTimeout(timer);
    } else if (permissionStatus === 'granted') {
      // User sudah granted, tapi mungkin service worker belum register
      console.log('✅ Permission already granted, ensuring service worker is registered...');
      
      ServiceWorkerService.register().then(async (registration) => {
        if (registration) {
          console.log('✅ Service Worker registered');
          
          // Check if already subscribed
          const isSubscribed = await ServiceWorkerService.isSubscribed();
          console.log('📱 Push subscription status:', isSubscribed);
          
          if (!isSubscribed) {
            console.log('📱 Subscribing to push notifications...');
            await ServiceWorkerService.subscribeToPush();
            console.log('✅ Subscribed to push notifications');
          }
          
          await ServiceWorkerService.requestPeriodicSync();
        }
      }).catch(error => {
        console.error('❌ Error setting up service worker:', error);
      });
    } else {
      console.log('❌ Not showing onboarding because:', {
        isSupported: isSupported ? '✅' : '❌ Browser tidak support',
        hasBeenAsked: !hasBeenAsked ? '✅' : '❌ User sudah pernah ditanya',
        permissionStatus: permissionStatus === 'default' ? '✅' : `❌ Permission: ${permissionStatus}`,
      });
    }
  }, [isMounted]);

  const handleAllow = async () => {
    setIsLoading(true);
    try {
      const permission = await NotificationService.requestPermission();
      
      if (permission === 'granted') {
        // Register service worker for background notifications
        await ServiceWorkerService.register();
        await ServiceWorkerService.subscribeToPush();
        await ServiceWorkerService.requestPeriodicSync();
        
        // Show test notification
        await NotificationService.showNotification(
          '🎉 Notifikasi Berhasil Diaktifkan!',
          {
            body: 'Anda akan menerima pengingat walau aplikasi ditutup.',
          }
        );
      }
    } catch (error) {
      console.error('Error requesting permission:', error);
    } finally {
      setIsLoading(false);
      setShowDialog(false);
    }
  };

  const handleSkip = () => {
    NotificationService.markAsAsked();
    setShowDialog(false);
  };

  // Client-side only rendering
  if (!isMounted) {
    console.log('⏸️ Component not mounted yet, skipping render');
    return null;
  }

  console.log('🎨 Rendering NotificationOnboarding, showDialog:', showDialog);

  if (!showDialog) {
    console.log('🚫 Dialog hidden, not rendering');
    return null;
  }

  console.log('✅ Rendering dialog!');

  return (
    <Dialog open={showDialog} onOpenChange={setShowDialog}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <Bell className="h-8 w-8 text-primary" />
          </div>
          <DialogTitle className="text-center text-xl">
            Aktifkan Notifikasi
          </DialogTitle>
          <DialogDescription className="text-center">
            Izinkan <span className="font-semibold text-primary">Obibi</span>{' '}
            mengirimkan notifikasi untuk mengingatkan Anda minum obat tepat
            waktu.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-4">
          <div className="flex items-start gap-3 rounded-lg border p-3">
            <Bell className="mt-0.5 h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="text-sm font-medium">Reminder Tepat Waktu</p>
              <p className="text-xs text-muted-foreground">
                Dapatkan pengingat otomatis sesuai jadwal obat Anda
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg border p-3">
            <Bell className="mt-0.5 h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="text-sm font-medium">Tidak Ada Email</p>
              <p className="text-xs text-muted-foreground">
                Notifikasi langsung ke desktop, tidak spam email
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg border p-3">
            <BellOff className="mt-0.5 h-5 w-5 text-muted-foreground" />
            <div className="flex-1">
              <p className="text-sm font-medium">Bisa Dimatikan Kapan Saja</p>
              <p className="text-xs text-muted-foreground">
                Anda dapat menonaktifkan notifikasi di pengaturan browser
              </p>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            onClick={handleAllow}
            disabled={isLoading}
            className="w-full"
            size="lg"
          >
            <Bell className="mr-2 h-4 w-4" />
            Izinkan Notifikasi
          </Button>
          <Button
            onClick={handleSkip}
            variant="ghost"
            disabled={isLoading}
            className="w-full"
          >
            Lewati untuk Sekarang
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
