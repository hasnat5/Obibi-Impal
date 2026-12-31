import { FAQSection } from "@/components/landing/faq-section";
import { FeaturesSection } from "@/components/landing/features-section";
import { FeaturesSlideshowSection } from "@/components/landing/features-slideshow-section";
import { HeroSection } from "@/components/landing/hero-section";
import { HowItWorksSection } from "@/components/landing/how-it-works-section";
import { Navigation } from "@/components/landing/navigation";
import { SocialProof } from "@/components/landing/social-proof";
import { TestimonialsSection } from "@/components/landing/testimonials-section";
import Image from "next/image";
import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen">
      <Navigation />
      <main className="mt-16">
        <HeroSection />
        <SocialProof />
        <FeaturesSection />
        <HowItWorksSection />
        <FeaturesSlideshowSection />
        <TestimonialsSection />
        <FAQSection />
      </main>
      <footer className="border-t border-border pt-12 pb-4 mt-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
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
              {/* <h3 className="font-bold mb-4">YourSaaS</h3> */}
              <p className="text-sm text-muted-foreground">
                Bantu pengelolaan obat lebih mudah, aman, dan inklusif untuk lansia & penyandang disabilitas.
              </p>
            </div>
            <div className="md:col-start-4">
              <h4 className="font-semibold mb-4">Product</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <Link href="#fitur" className="hover:text-foreground transition-colors">
                    Fitur
                  </Link>
                </li>
                <li>
                  <Link href="#cara-kerja" className="hover:text-foreground transition-colors">
                    Cara Kerja
                  </Link>
                </li>
                <li>
                  <Link href="#manfaat" className="hover:text-foreground transition-colors">
                    Manfaat
                  </Link>
                </li>
              </ul>
            </div>
            {/* <div>
              <h4 className="font-semibold mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <a href="#" className="hover:text-foreground transition-colors">
                    About
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-foreground transition-colors">
                    Blog
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-foreground transition-colors">
                    Careers
                  </a>
                </li>
              </ul>
            </div> */}
            {/* <div>
              <h4 className="font-semibold mb-4">Legal</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <a href="#" className="hover:text-foreground transition-colors">
                    Privacy
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-foreground transition-colors">
                    Terms
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-foreground transition-colors">
                    Contact
                  </a>
                </li>
              </ul>
            </div> */}
          </div>
          <div className="border-t border-border mt-12 pt-4 text-center text-sm text-muted-foreground">
            ©2025 Obibi. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  )
}
