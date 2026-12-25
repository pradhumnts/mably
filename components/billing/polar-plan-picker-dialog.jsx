"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Check } from "lucide-react";
import { toast } from "sonner";
import {
  GROWTH_LIBRARY_TOTAL_LABEL,
  PRO_LIBRARY_TOTAL_LABEL,
} from "@/lib/billing/library-storage-policy";
import { NumberOdometer } from "@/components/number-odometer";
import { startPolarCheckout } from "@/lib/client/start-polar-checkout";
import { cn } from "@/lib/utils";

export const POLAR_PLAN_GROWTH_FEATURES = [
  "14-day free trial",
  "1 seat",
  `${GROWTH_LIBRARY_TOTAL_LABEL} storage (no per-file cap)`,
  "Unlimited projects",
  "Free client invites",
  "Files, approvals, chat & feedback",
  "Client CRM",
  "Reply by email",
  "Priority support",
];

export const POLAR_PLAN_AGENCY_FEATURES = [
  "Everything in Growth",
  "3 seats included (extra at $10/mo each)",
  `${PRO_LIBRARY_TOTAL_LABEL} storage (no per-file cap)`,
  "White-label portal & branded emails",
  "Custom domain",
  'Hide "Powered by" badge',
  "Highest priority support",
];

/**
 * @param {{
 *   title: string;
 *   description: string;
 *   monthlyPrice: number;
 *   yearlyMonthlyPrice: number;
 *   yearlyTotalPrice: number;
 *   isYearly: boolean;
 *   features: string[];
 *   cta: string;
 *   disabled: boolean;
 *   onClick: () => void;
 *   highlighted?: boolean;
 * }} props
 */
function PlanCard({
  title,
  description,
  monthlyPrice,
  yearlyMonthlyPrice,
  yearlyTotalPrice,
  isYearly,
  features,
  cta,
  disabled,
  onClick,
  highlighted = false,
}) {
  return (
    <Card
      className={cn(
        "flex flex-col",
        highlighted
          ? "relative border-orange-500/50 bg-gradient-to-b from-orange-50/80 via-card to-card shadow-md dark:from-orange-950/25 dark:via-card dark:to-card"
          : "border-border/80"
      )}
    >
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <div className="pt-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <span
              className={cn(
                "overflow-hidden text-lg text-muted-foreground line-through decoration-muted-foreground/50 transition-all duration-300",
                isYearly ? "max-w-[5rem] opacity-100" : "max-w-0 opacity-0 -mr-2"
              )}
              aria-hidden={!isYearly}
            >
              ${monthlyPrice}/mo
            </span>
            <span className="inline-flex items-baseline text-3xl font-bold tracking-tight text-foreground">
              <NumberOdometer
                value={`$${isYearly ? yearlyMonthlyPrice : monthlyPrice}`}
                startValue={yearlyMonthlyPrice}
                duration={0.95}
              />
              <span className="text-base font-semibold text-muted-foreground">/mo</span>
            </span>
          </div>
          <p
            key={isYearly ? "year" : "month"}
            className="mt-1 text-xs text-muted-foreground animate-in fade-in slide-in-from-bottom-1 duration-300"
          >
            {isYearly
              ? `Billed $${yearlyTotalPrice}/year (save 35%)`
              : "Billed monthly · Cancel anytime"}
          </p>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <ul className="space-y-2 text-sm">
          {features.map((f) => {
            const isSeatFeature = f.includes("$10/mo");
            return (
              <li key={f} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
                <span>
                  {isSeatFeature ? (
                    <>
                      3 seats included (extra at{" "}
                      <NumberOdometer
                        value={isYearly ? "$8" : "$10"}
                        startValue={8}
                        duration={0.85}
                      />
                      /mo each)
                    </>
                  ) : (
                    f
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <Button className="mt-auto w-full" onClick={onClick} disabled={disabled}>
          {cta}
        </Button>
      </CardContent>
    </Card>
  );
}

/**
 * @param {{
 *   polarConfigured: boolean;
 *   currentPlanKey?: string | null;
 *   className?: string;
 *   useUpgradeCtas?: boolean;
 *   defaultPlan?: "growth" | "pro" | null;
 * }} props
 */
export function PolarPlanPickerContent({
  polarConfigured,
  currentPlanKey = null,
  className = "",
  useUpgradeCtas = false,
  defaultPlan = null,
}) {
  const [interval, setInterval] = useState("year");
  const [checkoutLoading, setCheckoutLoading] = useState(null);
  const isYearly = interval === "year";

  const startCheckout = useCallback(
    async (plan) => {
      setCheckoutLoading(plan);
      try {
        await startPolarCheckout({ plan, interval });
      } catch (e) {
        toast.error(e?.message ?? "Checkout failed");
      } finally {
        setCheckoutLoading(null);
      }
    },
    [interval]
  );

  const growthIsCurrent = currentPlanKey === "growth";
  const agencyIsCurrent = currentPlanKey === "pro";
  const checkoutInFlight = checkoutLoading !== null;

  const growthCta =
    checkoutLoading === "growth"
      ? "Redirecting…"
      : growthIsCurrent
        ? "Current plan"
        : useUpgradeCtas
          ? "Switch to Growth"
          : "Try Mably for Free — Growth";

  const agencyCta =
    checkoutLoading === "pro"
      ? "Redirecting…"
      : agencyIsCurrent
        ? "Current plan"
        : useUpgradeCtas
          ? "Upgrade to Agency"
          : "Try Mably for Free — Agency";

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex justify-center">
        <div
          role="group"
          aria-label="Billing interval"
          className="inline-flex items-center rounded-full border border-border bg-muted/50 p-1"
        >
          <button
            type="button"
            onClick={() => setInterval("month")}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer",
              !isYearly
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setInterval("year")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer",
              isYearly
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Yearly
            <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[11px] font-semibold text-orange-600 dark:text-orange-400">
              Save 35%
            </span>
          </button>
        </div>
      </div>

      <div
        className={cn(
          "grid gap-6 md:grid-cols-2",
          defaultPlan === "pro" && "md:[&>*:last-child]:ring-2 md:[&>*:last-child]:ring-orange-500/40",
          defaultPlan === "growth" && "md:[&>*:first-child]:ring-2 md:[&>*:first-child]:ring-orange-500/40"
        )}
      >
        <PlanCard
          title="Growth"
          description="For freelancers · 1 seat"
          monthlyPrice={19}
          yearlyMonthlyPrice={12}
          yearlyTotalPrice={144}
          isYearly={isYearly}
          features={POLAR_PLAN_GROWTH_FEATURES}
          cta={growthCta}
          onClick={() => void startCheckout("growth")}
          disabled={!polarConfigured || checkoutInFlight || growthIsCurrent}
        />
        <PlanCard
          title="Agency"
          description="For teams · 3 seats included"
          monthlyPrice={39}
          yearlyMonthlyPrice={25}
          yearlyTotalPrice={300}
          isYearly={isYearly}
          features={POLAR_PLAN_AGENCY_FEATURES}
          cta={agencyCta}
          onClick={() => void startCheckout("pro")}
          disabled={!polarConfigured || checkoutInFlight || agencyIsCurrent}
          highlighted
        />
      </div>
    </div>
  );
}

export function PolarPlanPickerDialog({
  open,
  onOpenChange,
  polarConfigured,
  currentPlanKey = null,
  useUpgradeCtas = false,
  defaultPlan = null,
  title = "Choose your plan",
  description,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            typeof description === "string" ? (
              <DialogDescription>{description}</DialogDescription>
            ) : (
              <DialogDescription asChild>{description}</DialogDescription>
            )
          ) : null}
        </DialogHeader>
        <PolarPlanPickerContent
          polarConfigured={polarConfigured}
          currentPlanKey={currentPlanKey}
          useUpgradeCtas={useUpgradeCtas}
          defaultPlan={defaultPlan}
        />
      </DialogContent>
    </Dialog>
  );
}
