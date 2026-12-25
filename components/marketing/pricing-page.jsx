"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MarketingHeader } from "@/components/marketing/marketing-header";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingPricingSection } from "@/components/marketing/marketing-pricing-section";
import { Button } from "@/components/ui/button";
import { appPath } from "@/lib/site-urls";
import { DEMO_PORTAL_HREF } from "@/lib/data/demo-project";
import { useMarketingScrollReveal } from "@/hooks/use-marketing-scroll-reveal";

const APP_SIGN_UP = appPath("/?intent=signup");
const APP_DEMO = appPath(DEMO_PORTAL_HREF);
const FINAL_CTA_IMAGE = "/images/landing/testimonials.webp";

export function PricingPage() {
  const rootRef = useRef(null);

  useMarketingScrollReveal(rootRef);

  return (
    <div ref={rootRef} className="min-h-svh bg-white text-zinc-900">
      <MarketingHeader theme="light" />

      <main>
        <MarketingPricingSection className="pt-36 sm:pt-44" headerAnimateOnLoad />

        <section className="relative overflow-hidden px-4 py-28 sm:px-5 sm:py-40">
          <img
            src={FINAL_CTA_IMAGE}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            draggable={false}
          />
          <div className="absolute inset-0 bg-black/30" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/50 to-black/65" />

          <div className="relative z-10 mx-auto max-w-3xl text-center text-white">
            <h2
              data-split
              className="text-balance text-4xl font-semibold leading-[1.1] tracking-[-0.03em] sm:text-5xl"
            >
              Make your next client project
              <br />
              <span className="text-orange-400">clearer than the last.</span>
            </h2>
            <div
              data-reveal
              className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row"
            >
              <Button
                size="lg"
                asChild
                className="group h-12 rounded-full bg-orange-500 px-10 text-white hover:bg-orange-600"
              >
                <Link href={APP_SIGN_UP}>
                  Try Mably for Free
                  <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="ghost"
                asChild
                className="h-12 rounded-full border border-white/30 bg-white/10 px-8 text-white backdrop-blur-sm hover:bg-white/20 hover:text-white"
              >
                <Link href={APP_DEMO}>Explore the demo workspace</Link>
              </Button>
            </div>
            <p data-reveal className="mt-6 text-sm text-white/60">
              Try Mably for Free · 14-day trial · No card required · From $12/month billed yearly
            </p>
          </div>
        </section>
      </main>

      <MarketingFooter blurb="A calmer client experience for freelancers." noBorder />
    </div>
  );
}
