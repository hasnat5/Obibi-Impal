"use client"

import { Card } from "@/components/ui/card"
import { Lock, BellRing, BotMessageSquare, ShieldCheck, Mic, Type } from "lucide-react"
import { motion } from "framer-motion"

export function FeaturesSection() {
    const features = [
        {
            icon: BellRing,
            title: "Pengingat Obat Otomatis",
            description: "Jadwal minum obat dikirim tepat waktu dengan notifikasi suara, teks, atau getaran.",
        },
        {
            icon: BotMessageSquare,
            title: "Asisten Virtual Berbasis AI",
            description: "Tanyakan apa saja terkait obat, dosis, atau jadwal melalui interaksi suara atau teks.",
        },
        {
            icon: ShieldCheck,
            title: "Analisis Interaksi Obat",
            description: "Sistem memeriksa potensi interaksi berbahaya berdasarkan database klinis resmi.",
        },
        {
            icon: Mic,
            title: "Aksesibilitas Voice-First",
            description: "Dirancang untuk pengguna dengan keterbatasan penglihatan atau mobilitas.",
        },
        {
            icon: Type,
            title: "Mode Ramah Disleksia",
            description: "Font OpenDyslexic, pengaturan warna, dan jarak huruf untuk membantu pengguna membaca lebih nyaman.",
        },
        {
            icon: Lock,
            title: "Keamanan Data End-to-End",
            description: "Enkripsi penuh dan sesuai regulasi data nasional untuk melindungi riwayat medis pengguna.",
        },
    ]

    return (
        <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-32" id="fitur">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="text-center mb-16"
            >
                <h2 className="text-3xl sm:text-5xl font-bold mb-4 text-balance font-display">
                    Solusi Lengkap Pengingat Obat
                </h2>
                <p className="text-lg text-muted-foreground text-balance max-w-2xl mx-auto leading-relaxed">
                    Dirancang untuk menjembatani kesenjangan kesehatan digital.
                </p>
            </motion.div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {features.map((feature, index) => {
                    const Icon = feature.icon
                    return (
                        <motion.div
                            key={feature.title}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            whileHover={{ y: -4 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.4, delay: index * 0.1 }}
                        >
                            <Card className="p-6 bg-card border-border hover:border-primary/50 transition-colors h-full">
                                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                                    <Icon className="h-6 w-6 text-primary" />
                                </div>
                                <h3 className="text-xl font-semibold mb-2 font-display">{feature.title}</h3>
                                <p className="text-muted-foreground leading-relaxed">{feature.description}</p>
                            </Card>
                        </motion.div>
                    )
                })}
            </div>
        </section>
    )
}
