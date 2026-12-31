"use client"

import { motion } from "framer-motion"
import { CreditCard, TrendingUp, Zap, Brain, Activity, CheckCircle2, ArrowUpRight, BarChart3, AlarmClock, LucideLink, Bot } from "lucide-react"
import { Card } from "@/components/ui/card"
import Image from "next/image"

export function HowItWorksSection() {
    const steps = [
        {
            icon: AlarmClock,
            title: "Pengingat Obat Tepat Waktu",
            description:
                "Pengingat obat yang terjadwal dan selalu tepat waktu.",
            visual: (
                // <div className="h-[280px] flex items-center justify-center">
                //     <Card className="w-full p-6 bg-gradient-to-br from-primary/20 to-primary/5 border-primary/20">
                //         <div className="space-y-4">
                //             <div className="flex items-center justify-between">
                //                 <div className="flex items-center gap-3">
                //                     <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                //                         <CreditCard className="w-5 h-5 text-primary" />
                //                     </div>
                //                     <div>
                //                         <p className="font-semibold">Enterprise Plan</p>
                //                         <p className="text-sm text-muted-foreground">Premium Access</p>
                //                     </div>
                //                 </div>
                //                 <p className="font-bold text-lg">$45,000</p>
                //             </div>
                //             <div className="space-y-2">
                //                 <div className="flex items-center justify-between p-3 bg-background/50 rounded-lg">
                //                     <span className="text-sm">Monthly</span>
                //                     <span className="text-sm font-medium">$3,750 / month</span>
                //                 </div>
                //                 <div className="flex items-center justify-between p-3 bg-background/50 rounded-lg">
                //                     <span className="text-sm">Quarterly</span>
                //                     <span className="text-sm font-medium">$11,250 / quarter</span>
                //                 </div>
                //             </div>
                //         </div>
                //     </Card>
                // </div>
                <Image
                    src="/assets/mockup/pengingat_obat.png"
                    alt="Cek Interaksi Antar Obat"
                    width={4000}
                    height={2800}
                    className="rounded-lg shadow-lg"
                />
            ),
        },
        {
            icon: LucideLink,
            title: "Cek Interaksi Antar Obat",
            description:
                "Mendeteksi potensi interaksi obat dan mencegah efek berbahaya.",
            visual: (
                <Image
                    src="/assets/mockup/cek_interaksi.png"
                    alt="Cek Interaksi Antar Obat"
                    width={4000}
                    height={2800}
                    className="rounded-lg shadow-lg"
                />


            ),
        },
        {
            icon: Bot,
            title: "AI Agent Assistant",
            description:
                "Tanya kesehatan & kelola  jadwal obat secara otomatis.",
            visual: (
                <Image
                    src="/assets/mockup/medibot.png"
                    alt="Cek Interaksi Antar Obat"
                    width={4000}
                    height={2800}
                    className="rounded-lg shadow-lg"
                />
            ),
        },
    ]

    return (
        <section className="py-20 bg-background" id="cara-kerja">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5 }}
                    className="text-center mb-16"
                >
                    <h2 className="text-4xl md:text-5xl font-bold font-display mb-4">Cara Kerja Obibi</h2>
                    <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                        Tiga langkah sederhana memastikan pengelolaan obat yang personal, adaptif, dan aman.
                    </p>
                </motion.div>

                <div className="grid md:grid-cols-3 gap-8">
                    {steps.map((step, index) => (
                        <motion.div
                            key={index}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.5, delay: index * 0.1 }}
                            className="flex flex-col"
                        >
                            <div className="mb-6">{step.visual}</div>
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                                    <step.icon className="w-5 h-5 text-primary" />
                                </div>
                                <h3 className="text-xl font-bold font-display">{step.title}</h3>
                            </div>
                            <p className="text-muted-foreground leading-relaxed">{step.description}</p>
                        </motion.div>
                    ))}
                </div>
            </div>
        </section>
    )
}
