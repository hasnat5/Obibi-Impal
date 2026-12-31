"use client"

import { motion } from "motion/react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../ui/accordion"

const faqs = [
    {
        question: "Apa itu Obibi?",
        answer:
            "Obibi adalah aplikasi pengingat obat berbasis Agentic AI untuk membantu lansia, pasien kronis, dan penyandang disabilitas mematuhi jadwal pengobatan dengan lebih mudah.",
    },
    {
        question: "Apakah aplikasi ini aman untuk data medis saya?",
        answer:
            "Ya. Semua data dienkripsi end-to-end dan dikelola sesuai regulasi perlindungan data pribadi di Indonesia.",
    },
    {
        question: "Bagaimana cara kerja pengingat obatnya?",
        answer:
            "AI menyesuaikan jadwal berdasarkan data obat yang kamu masukkan dan memberikan notifikasi melalui suara, teks, atau getaran.",
    },
    {
        question: "Bisakah aplikasi dipakai oleh pengguna dengan keterbatasan penglihatan?",
        answer:
            "Bisa. Ada fitur voice-first seperti text-to-speech dan speech-to-text, kontras warna, serta tampilan besar yang memudahkan navigasi.",
    },
    {
        question: "Apakah aplikasi memeriksa interaksi antarobat?",
        answer:
            "Ya. Sistem menggunakan RAG untuk membandingkan data obat dengan database resmi dan literatur klinis terkini.",
    },
    {
        question: "Bisa dipakai offline?",
        answer:
            "Pengingat tetap berfungsi offline, namun analisis AI dan sinkronisasi data membutuhkan koneksi internet.",
    },
]

export function FAQSection() {
    return (
        <section className="py-20" id="faq">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                    viewport={{ once: true }}
                    className="flex flex-col items-center justify-center max-w-[640px] mx-auto mb-12"
                >
                    <div className="flex justify-center">
                        <div className="border border-border py-1 px-4 rounded-lg text-sm text-muted-foreground">FAQ</div>
                    </div>

                    <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight mt-5 text-center">
                        Pertanyaan yang Sering Diajukan
                    </h2>
                    <p className="text-center mt-5 text-muted-foreground">Informasi lengkap seputar penggunaan Obibi.</p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    viewport={{ once: true }}
                    className="max-w-3xl mx-auto"
                >
                    <Accordion type="single" collapsible className="w-full">
                        {faqs.map((faq, index) => (
                            <AccordionItem key={index} value={`item-${index}`}>
                                <AccordionTrigger className="text-left font-display text-lg">{faq.question}</AccordionTrigger>
                                <AccordionContent className="text-muted-foreground">{faq.answer}</AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                </motion.div>
            </div>
        </section>
    )
}
