'use client'
import React, { useEffect, useState } from 'react';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    User,
    Bell,
    Shield,
    Moon,
    Globe,
    Smartphone,
    Mail,
    Lock,
    Trash2,
    Save,
    CaseSensitive,
    Type
} from 'lucide-react';
import { toast } from 'sonner';
import { NotificationSettings } from '@/components/core/notification-settings';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { User as UserData } from '@supabase/supabase-js';
import { useFontSettings } from '@/contexts/FontContext';

export default function SettingsPage() {
    const [darkMode, setDarkMode] = useState(false);
    const [emailNotifications, setEmailNotifications] = useState(true);
    const [pushNotifications, setPushNotifications] = useState(true);
    const { fontDyslexic, setFontDyslexic } = useFontSettings();
    const [medicationReminders, setMedicationReminders] = useState(true);
    const [appointmentReminders, setAppointmentReminders] = useState(true);

    const [user, setUser] = useState<UserData | null>(null);

    useEffect(() => {
        const supabase = createClient();

        const getUser = async () => {
            const { data, error } = await supabase.auth.getUser();
            if (error || !data?.user) {
                redirect('/login');
            } else {
                setUser(data.user);
            }
        };

        getUser();
    }, []);

    const handleSave = () => {
        toast.success('Settings saved successfully!');
    };

    return (
        <section className="h-full flex flex-col mx-auto w-full overflow-hidden">
            {/* Header */}
            <header className="flex h-16 shrink-0 items-center gap-2 justify-between px-4 relative border-b">
                <div className="flex items-center gap-2">
                    <SidebarTrigger className="-ml-1" />
                    <Separator orientation="vertical" className="mr-2 h-4" />
                    <h3 className="font-bold text-xl">Settings</h3>
                </div>
            </header>

            {/* Main Content */}
            <div className="flex-1 overflow-y-auto p-6">
                <div className="max-w-4xl mx-auto space-y-6">
                    <Tabs defaultValue="profile" className="w-full">
                        {/* <TabsList className="grid w-full grid-cols-4"> */}
                        <TabsList className="grid w-full grid-cols-3">
                            <TabsTrigger value="profile">Profile</TabsTrigger>
                            <TabsTrigger value="notifications">Notifications</TabsTrigger>
                            <TabsTrigger value="appearance">Appearance</TabsTrigger>
                        </TabsList>

                        {/* Profile Settings */}
                        <TabsContent value="profile" className="space-y-4">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <User className="w-5 h-5" />
                                        Personal Information
                                    </CardTitle>
                                    <CardDescription>
                                        This is your personal information details
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {user && (
                                        <div className='flex gap-4 items-center'>
                                            <Image
                                                alt='profile picture'
                                                width={1200}
                                                height={1200}
                                                src={user.user_metadata.picture}
                                                className="rounded-full size-16"
                                                loading="lazy"></Image>
                                            <div>
                                                <p className='text-lg'>{user.user_metadata.full_name}</p>
                                                <p>{user.email}</p>
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <Shield className="w-5 h-5" />
                                        Medical Information
                                    </CardTitle>
                                    <CardDescription>
                                        Keep your medical information up to date
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="bloodType">Blood Type</Label>
                                        <Select>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select blood type" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="a+">A+</SelectItem>
                                                <SelectItem value="a-">A-</SelectItem>
                                                <SelectItem value="b+">B+</SelectItem>
                                                <SelectItem value="b-">B-</SelectItem>
                                                <SelectItem value="ab+">AB+</SelectItem>
                                                <SelectItem value="ab-">AB-</SelectItem>
                                                <SelectItem value="o+">O+</SelectItem>
                                                <SelectItem value="o-">O-</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="allergies">Allergies</Label>
                                        <Input
                                            id="allergies"
                                            placeholder="List any allergies (comma separated)"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="emergencyContact">Emergency Contact</Label>
                                        <Input
                                            id="emergencyContact"
                                            placeholder="Emergency contact name and phone"
                                        />
                                    </div>

                                    <Button onClick={handleSave} className="w-full md:w-auto">
                                        <Save className="w-4 h-4 mr-2" />
                                        Save Medical Info
                                    </Button>
                                </CardContent>
                            </Card> */}
                        </TabsContent>

                        {/* Notifications Settings */}
                        <TabsContent value="notifications" className="space-y-4">
                            {/* Desktop Notifications */}
                            <NotificationSettings />

                            {/* Other Notification Preferences */}
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <Bell className="w-5 h-5" />
                                        Other Notification Preferences
                                    </CardTitle>
                                    <CardDescription>
                                        Manage additional notification channels
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-6">
                                    <div className="flex items-center justify-between">
                                        <div className="space-y-0.5">
                                            <Label htmlFor="email-notifications" className="text-base">
                                                Email Notifications
                                            </Label>
                                            <p className="text-sm text-muted-foreground">
                                                Receive notifications via email
                                            </p>
                                        </div>
                                        <Switch
                                            id="email-notifications"
                                            checked={emailNotifications}
                                            onCheckedChange={setEmailNotifications}
                                        />
                                    </div>

                                    <Separator />

                                    <div className="flex items-center justify-between">
                                        <div className="space-y-0.5">
                                            <Label htmlFor="appointment-reminders" className="text-base">
                                                Appointment Reminders
                                            </Label>
                                            <p className="text-sm text-muted-foreground">
                                                Get reminded about upcoming appointments
                                            </p>
                                        </div>
                                        <Switch
                                            id="appointment-reminders"
                                            checked={appointmentReminders}
                                            onCheckedChange={setAppointmentReminders}
                                        />
                                    </div>

                                    <Button onClick={handleSave} className="w-full md:w-auto">
                                        <Save className="w-4 h-4 mr-2" />
                                        Save Preferences
                                    </Button>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Appearance Settings */}
                        <TabsContent value="appearance" className="space-y-4">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <Type className="w-5 h-5" />
                                        Font
                                    </CardTitle>
                                    <CardDescription>
                                        Customize how the app looks
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-6">


                                    <div className="flex items-center justify-between">
                                        <div className="space-y-0.5">
                                            <Label htmlFor="font-dyslexic" className="text-base">
                                                Dyslexia Mode
                                            </Label>
                                            <p className="text-sm text-muted-foreground">
                                                Enable font and color adjustments for dyslexia
                                            </p>
                                        </div>
                                        <Switch
                                            id="font-dyslexic"
                                            checked={fontDyslexic}
                                            onCheckedChange={setFontDyslexic}
                                        />
                                    </div>

                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>
                </div>
            </div>
        </section>
    );
}