"use client"

import Link from "next/link"
// import { ShinyButton } from "@/components/ui/shiny-button"
import { motion } from "framer-motion"
import { Button } from "../ui/button"
import Image from "next/image"

export function Navigation() {
    return (
        <motion.nav
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 fixed w-full top-0 z-50"
        >
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex h-16 items-center justify-between">
                    <div className="flex items-center gap-8">
                        {/* <Link href="/" className="text-xl font-bold font-display">
                            YourSaaS
                        </Link> */}
                        <Link href="/">
                            <Image
                                className="h-10 w-fit"
                                src="/assets/img/logo/obibi.svg"
                                alt="Obibi Logo"
                                width={4340}
                                height={1200}
                                priority
                                unoptimized
                            />
                        </Link>
                        <div className="hidden md:flex items-center gap-6">
                            <Link href="#fitur" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                Fitur
                            </Link>
                            <Link href="#cara-kerja" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                Cara Kerja
                            </Link>
                            <Link href="#manfaat" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                Manfaat
                            </Link>
                            <Link href="#testimonial" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                Testimonial
                            </Link>
                            <Link href="#faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                FAQ
                            </Link>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <Button asChild>
                            <Link href="/login">Mulai Sekarang</Link>
                        </Button>
                    </div>
                </div>
            </div>
        </motion.nav>
    )
}
