"use client"

import { motion } from "framer-motion"
import Image from "next/image"

export function SocialProof() {
    const companies = [
        { name: "Block71", logo: "/assets/img/logo/block71_logo.png", width: 60, height: 30 },
        { name: "BTP", logo: "/assets/img/logo/btp-logo.webp", width: 80, height: 40 },
        { name: "Markas BDG", logo: "/assets/img/logo/markasbdg-logo.jpg", width: 60, height: 30 },
    ]

    return (
        <section className="border-y border-border bg-secondary/30 py-12">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-16">
                    {/* Left side: Trust text */}
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5 }}
                        className="text-center lg:text-left"
                    >
                        <p className="text-lg text-muted-foreground">
                            Dipercaya oleh pasien, dan keluarga.
                        </p>
                    </motion.div>

                    {/* Right side: Company logos in a horizontal row */}
                    <div className="flex items-center gap-8 md:gap-12 flex-wrap justify-center lg:justify-end flex-1">
                        {companies.map((company, index) => (
                            <motion.div
                                key={company.name}
                                initial={{ opacity: 0, y: 10 }}
                                whileInView={{ opacity: 0.6, y: 0 }}
                                whileHover={{ opacity: 1, scale: 1.05 }}
                                viewport={{ once: true }}
                                transition={{ duration: 0.3, delay: index * 0.1 }}
                                className="relative grayscale hover:grayscale-0 transition-all duration-300"
                                style={{ minWidth: company.width }}
                            >
                                <Image
                                    src={company.logo}
                                    alt={`${company.name} logo`}
                                    width={company.width}
                                    height={company.height}
                                    className="object-contain"
                                />
                            </motion.div>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    )
}
