"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NumberOdometer } from "@/components/number-odometer";
import { cn } from "@/lib/utils";
import { MARKETING_PRICING_PLANS } from "@/lib/marketing/pricing-plans";
import { appPath } from "@/lib/site-urls";

const APP_SIGN_UP = appPath("/?intent=signup");

/**
 * Pricing cards — same block as the homepage #pricing section.
 * @param {{ id?: string; className?: string; showHeader?: boolean; headerAnimateOnLoad?: boolean }} props
 */
export function MarketingPricingSection({
  id = "pricing",
  className,
  showHeader = true,
  headerAnimateOnLoad = false,
}) {
  const [interval, setInterval] = useState("year");
  const isYearly = interval === "year";

  return (
    <section
      id={id}
      className={cn("relative scroll-mt-24 px-4 py-24 sm:px-5 sm:py-32", className)}
    >
      <div className="relative mx-auto max-w-5xl">
        {showHeader ? (
          <div
            className="mx-auto mb-10 max-w-2xl text-center sm:mb-12"
            {...(headerAnimateOnLoad ? { "data-animate-on-load": true } : {})}
          >
            <p
              data-reveal
              className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-400"
            >
              Pricing
            </p>
            <h2
              data-split
              className="mt-3 text-balance text-3xl font-semibold tracking-[-0.03em] text-zinc-900 sm:text-4xl lg:text-[2.75rem]"
            >
              Simple pricing for solo freelancers
              <span className="font-normal text-zinc-400"> and growing agencies.</span>
            </h2>
            <p
              data-reveal
              className="mt-4 text-base leading-relaxed text-zinc-500 sm:mt-5 sm:text-lg"
            >
              Every plan includes unlimited projects, free client invites, and a 14-day free trial — no card required.
            </p>
          </div>
        ) : null}

        <div className="mb-10 flex justify-center sm:mb-12">
          <div
            role="group"
            aria-label="Billing interval"
            className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-50 p-1"
          >
            <button
              type="button"
              onClick={() => setInterval("month")}
              className={cn(
                "rounded-full px-5 py-2 text-sm font-medium transition-colors cursor-pointer",
                !isYearly
                  ? "bg-white text-zinc-900 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-900"
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setInterval("year")}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors cursor-pointer",
                isYearly
                  ? "bg-white text-zinc-900 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-900"
              )}
            >
              Yearly
              <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-600">
                Save 35%
              </span>
            </button>
          </div>
        </div>

        <div
          data-reveal-group
          className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-2 lg:items-stretch"
        >
          {MARKETING_PRICING_PLANS.map((plan) => {
            const currentPrice = isYearly ? plan.yearlyMonthlyPrice : plan.monthlyPrice;
            const initialNumericPrice = Number(plan.yearlyMonthlyPrice.replace(/[^0-9.]/g, "")) || 0;

            return (
              <div
                key={plan.name}
                data-reveal-item
                className={cn(
                  "relative flex flex-col rounded-[1.75rem] p-8 sm:p-9",
                  plan.highlight
                    ? "bg-orange-500 text-white shadow-[0_24px_60px_-20px_rgba(249,115,22,0.55)]"
                    : "border border-zinc-100 bg-white text-zinc-900 shadow-[0_12px_40px_-24px_rgba(0,0,0,0.12)]"
                )}
              >
                {plan.badge ? (
                  <span className="absolute right-5 top-5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-orange-600 shadow-sm ring-1 ring-white/80">
                    {plan.badge}
                  </span>
                ) : null}

                <div>
                  <div className="flex items-baseline gap-2.5">
                    <h3 className="text-2xl font-semibold tracking-[-0.02em] sm:text-[1.75rem]">
                      {plan.name}
                    </h3>
                    {plan.audience ? (
                      <span
                        className={cn(
                          "text-xs font-medium",
                          plan.highlight ? "text-white/75" : "text-zinc-400"
                        )}
                      >
                        {plan.audience}
                      </span>
                    ) : null}
                  </div>
                  <p
                    className={cn(
                      "mt-2 text-sm leading-relaxed",
                      plan.highlight ? "text-white/75" : "text-zinc-500"
                    )}
                  >
                    {plan.description}
                  </p>
                </div>

                <div className="mt-8 flex items-baseline gap-2">
                  <span
                    className={cn(
                      "overflow-hidden text-2xl font-medium line-through transition-all duration-300 sm:text-3xl",
                      plan.highlight ? "text-white/50" : "text-zinc-400",
                      isYearly ? "max-w-[5rem] opacity-100" : "max-w-0 opacity-0 -mr-2"
                    )}
                    aria-hidden={!isYearly}
                  >
                    {plan.monthlyPrice}
                  </span>
                  <span className="text-5xl font-semibold tracking-tight sm:text-[3.25rem]">
                    <NumberOdometer
                      value={currentPrice}
                      startValue={initialNumericPrice}
                      duration={0.95}
                    />
                  </span>
                  <span
                    className={cn(
                      "text-sm font-medium",
                      plan.highlight ? "text-white/70" : "text-zinc-500"
                    )}
                  >
                    {plan.period}
                  </span>
                </div>

                <p
                  key={interval}
                  className={cn(
                    "mt-3 text-sm leading-relaxed animate-in fade-in slide-in-from-bottom-1 duration-300",
                    plan.highlight ? "text-white/75" : "text-zinc-500"
                  )}
                >
                  {isYearly
                    ? `Billed ${plan.yearlyTotalPrice}/year · ${plan.note}`
                    : plan.note}
                </p>

                <ul className="mt-8 flex-1 space-y-3.5">
                  {plan.features.map((feature) => {
                    const isSeatFeature = plan.key === "pro" && feature.includes("$10/mo");
                    return (
                      <li key={feature} className="flex items-start gap-3 text-[15px] leading-snug">
                        <Check
                          className={cn(
                            "mt-0.5 h-4 w-4 shrink-0",
                            plan.highlight ? "text-white" : "text-zinc-900"
                          )}
                          strokeWidth={2.5}
                        />
                        <span className={plan.highlight ? "text-white/90" : "text-zinc-700"}>
                          {isSeatFeature ? (
                            <>
                              3 seats included (extra at{" "}
                              <NumberOdometer
                                value={isYearly ? "$8" : "$10"}
                                startValue={8}
                                duration={0.85}
                                className="font-medium"
                              />
                              /mo each)
                            </>
                          ) : (
                            feature
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <Button
                  size="lg"
                  asChild
                  className={cn(
                    "mt-10 h-12 w-full rounded-full text-[15px] font-semibold",
                    plan.highlight
                      ? "bg-white text-orange-600 hover:bg-orange-50"
                      : "bg-orange-500 text-white hover:bg-orange-600"
                  )}
                >
                  <Link href={APP_SIGN_UP}>
                    {plan.cta}
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
