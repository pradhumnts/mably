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
import { Check, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  EARLY_OFFER_COPY,
  EARLY_OFFER_DISCOUNT_PERCENT,
  EARLY_OFFER_PLANS,
  foundingPriceForPlan,
} from "@/lib/billing/early-offer";
import {
  GROWTH_LIBRARY_MAX_FILE_LABEL,
  GROWTH_LIBRARY_TOTAL_LABEL,
  PRO_LIBRARY_MAX_FILE_LABEL,
  PRO_LIBRARY_TOTAL_LABEL,
} from "@/lib/billing/library-storage-policy";
import { startPolarCheckout } from "@/lib/client/start-polar-checkout";
import { cn } from "@/lib/utils";

export const POLAR_PLAN_STARTER_FEATURES = [
  "14-day free trial — no card required",
  "1 active project",
  "Full client portal",
  "Invite multiple clients (free)",
  "Team seats $9 each when they join (billed after trial)",
  "Files & links library",
  "Project chat",
  "Activity feed",
  "1 GB storage · up to 10 MB per file",
  "Milestones & payment links",
  "Email notifications",
  "Client CRM",
];

export const POLAR_PLAN_GROWTH_FEATURES = [
  "Everything in Starter",
  "Unlimited projects",
  "Team seats $19 each when they join (billed after trial)",
  `${GROWTH_LIBRARY_TOTAL_LABEL} storage · up to ${GROWTH_LIBRARY_MAX_FILE_LABEL} per file`,
  "Hide Powered by tag",
  "Priority support",
];

export const POLAR_PLAN_PRO_FEATURES = [
  "Everything in Growth",
  "Team seats $29 each when they join (billed after trial)",
  `${PRO_LIBRARY_TOTAL_LABEL} storage · up to ${PRO_LIBRARY_MAX_FILE_LABEL} per file`,
  "White-label portals & branded emails",
  "Highest priority support",
];

function planPricing(planKey, useFounding) {
  const plan = EARLY_OFFER_PLANS.find((p) => p.key === planKey) ?? EARLY_OFFER_PLANS[0];
  const founding = foundingPriceForPlan(plan);
  const discountPercent =
    typeof plan.foundingPriceMonthly === "number" && founding.listPrice > 0
      ? Math.round((1 - founding.discounted / founding.listPrice) * 100)
      : EARLY_OFFER_DISCOUNT_PERCENT;
  return {
    listPrice: founding.listPrice,
    displayPrice: useFounding ? founding.display : String(founding.listPrice),
    foundingDiscountPercent: discountPercent,
  };
}

/**
 * @param {{
 *   title: string;
 *   description: string;
 *   listPrice: number;
 *   displayPrice: string;
 *   founding?: boolean;
 *   foundingDiscountPercent?: number;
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
  listPrice,
  displayPrice,
  founding = false,
  foundingDiscountPercent = EARLY_OFFER_DISCOUNT_PERCENT,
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
        founding && "overflow-visible",
        highlighted
          ? "relative border-orange-500/50 bg-gradient-to-b from-orange-50/80 via-card to-card shadow-md dark:from-orange-950/25 dark:via-card dark:to-card"
          : "border-border/80"
      )}
    >
      <CardHeader className={founding ? "gap-2.5" : undefined}>
        {founding ? (
          <div className="flex justify-center md:justify-start">
            <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-orange-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
              <Sparkles className="h-3 w-3 shrink-0" aria-hidden />
              Early pricing
            </span>
          </div>
        ) : null}
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <div className="pt-2">
          {founding ? (
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-lg text-muted-foreground line-through decoration-muted-foreground/50">
                ${listPrice}/mo
              </span>
              <span className="text-3xl font-bold tracking-tight text-foreground">
                ${displayPrice}
                <span className="text-base font-semibold text-muted-foreground">/mo</span>
              </span>
            </div>
          ) : (
            <p className="text-3xl font-bold tracking-tight">
              ${displayPrice}
              <span className="text-base font-semibold text-muted-foreground">/mo</span>
            </p>
          )}
          {founding ? (
            <p className="mt-1 text-xs font-medium text-orange-600 dark:text-orange-400">
              {foundingDiscountPercent}% off locked in forever
            </p>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <ul className="space-y-2 text-sm">
          {features.map((f) => (
            <li key={f} className="flex gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
        <Button className="mt-auto w-full" onClick={onClick} disabled={disabled}>
          {cta}
        </Button>
      </CardContent>
    </Card>
  );
}

/**
 * @typedef {{
 *   configured: boolean;
 *   available: boolean;
 *   claimed: number;
 *   remaining: number;
 *   limit: number;
 * }} FoundingPricingState
 */

/**
 * @param {{
 *   polarConfigured: boolean;
 *   currentPlanKey?: string | null;
 *   className?: string;
 *   useUpgradeCtas?: boolean;
 *   foundingPricing?: FoundingPricingState | null;
 *   preferFoundingCheckout?: boolean;
 *   defaultPlan?: "starter" | "growth" | "pro" | null;
 * }} props
 */
export function PolarPlanPickerContent({
  polarConfigured,
  currentPlanKey = null,
  className = "",
  useUpgradeCtas = false,
  foundingPricing = null,
  preferFoundingCheckout = false,
  defaultPlan = null,
}) {
  const [checkoutLoading, setCheckoutLoading] = useState(null);

  const useFounding =
    Boolean(foundingPricing?.configured && foundingPricing?.available) && !useUpgradeCtas;

  const startCheckout = useCallback(
    async (plan) => {
      setCheckoutLoading(plan);
      try {
        await startPolarCheckout({ plan, founding: useFounding });
      } catch (e) {
        toast.error(e?.message ?? "Checkout failed");
      } finally {
        setCheckoutLoading(null);
      }
    },
    [useFounding]
  );

  const starterIsCurrent = currentPlanKey === "starter";
  const growthIsCurrent = currentPlanKey === "growth";
  const proIsCurrent = currentPlanKey === "pro";
  const checkoutInFlight = checkoutLoading !== null;

  const foundingCtaSuffix = useFounding ? " (early pricing)" : "";

  const starterCta =
    checkoutLoading === "starter"
      ? "Redirecting…"
      : starterIsCurrent
        ? "Current plan"
        : useUpgradeCtas
          ? "Upgrade to Starter"
          : `Try Mably for Free — Starter${foundingCtaSuffix}`;
  const growthCta =
    checkoutLoading === "growth"
      ? "Redirecting…"
      : growthIsCurrent
        ? "Current plan"
        : useUpgradeCtas
          ? "Upgrade to Growth"
          : `Try Mably for Free — Growth${foundingCtaSuffix}`;
  const proCta =
    checkoutLoading === "pro"
      ? "Redirecting…"
      : proIsCurrent
        ? "Current plan"
        : useUpgradeCtas
          ? "Upgrade to Pro"
          : `Try Mably for Free — Pro${foundingCtaSuffix}`;

  const starterPrices = planPricing("starter", useFounding);
  const growthPrices = planPricing("growth", useFounding);
  const proPrices = planPricing("pro", useFounding);

  return (
    <div className={cn("space-y-4", className)}>
      {useFounding && foundingPricing ? (
        <div className="rounded-lg border border-orange-200/80 bg-gradient-to-r from-orange-50/90 via-white to-violet-50/50 px-4 py-3 dark:border-orange-500/25 dark:from-orange-950/30 dark:via-card dark:to-violet-950/20">
          <p className="text-sm font-medium text-foreground">{EARLY_OFFER_COPY.settingsFoundingBanner}</p>
        </div>
      ) : foundingPricing?.configured && !foundingPricing.available ? (
        <div className="rounded-lg border border-border/80 bg-muted/40 px-4 py-3">
          <p className="text-sm text-muted-foreground">{EARLY_OFFER_COPY.settingsCohortFull}</p>
        </div>
      ) : null}

      <div
        className={cn(
          "grid gap-6 md:grid-cols-3",
          useFounding && "pt-1",
          defaultPlan === "pro" && "md:[&>*:last-child]:ring-2 md:[&>*:last-child]:ring-orange-500/40",
          defaultPlan === "growth" && "md:[&>*:nth-child(2)]:ring-2 md:[&>*:nth-child(2)]:ring-orange-500/40",
          defaultPlan === "starter" && "md:[&>*:first-child]:ring-2 md:[&>*:first-child]:ring-orange-500/40"
        )}
      >
        <PlanCard
          title="Starter"
          description={useFounding ? "Early pricing · 1 active project" : "$9/mo · try the workflow"}
          listPrice={starterPrices.listPrice}
          displayPrice={starterPrices.displayPrice}
          founding={useFounding}
          foundingDiscountPercent={starterPrices.foundingDiscountPercent}
          features={POLAR_PLAN_STARTER_FEATURES}
          cta={starterCta}
          onClick={() => void startCheckout("starter")}
          disabled={!polarConfigured || checkoutInFlight || starterIsCurrent}
        />
        <PlanCard
          title="Growth"
          description={useFounding ? "Early pricing · unlimited projects" : "$19/mo · full workspace"}
          listPrice={growthPrices.listPrice}
          displayPrice={growthPrices.displayPrice}
          founding={useFounding}
          foundingDiscountPercent={growthPrices.foundingDiscountPercent}
          features={POLAR_PLAN_GROWTH_FEATURES}
          cta={growthCta}
          onClick={() => void startCheckout("growth")}
          disabled={!polarConfigured || checkoutInFlight || growthIsCurrent}
          highlighted
        />
        <PlanCard
          title="Pro"
          description={useFounding ? "Early pricing · max storage" : "$29/mo · for busy studios"}
          listPrice={proPrices.listPrice}
          displayPrice={proPrices.displayPrice}
          founding={useFounding}
          foundingDiscountPercent={proPrices.foundingDiscountPercent}
          features={POLAR_PLAN_PRO_FEATURES}
          cta={proCta}
          onClick={() => void startCheckout("pro")}
          disabled={!polarConfigured || checkoutInFlight || proIsCurrent}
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
  foundingPricing = null,
  preferFoundingCheckout = false,
  defaultPlan = null,
  title = "Choose your plan",
  description,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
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
          foundingPricing={foundingPricing}
          preferFoundingCheckout={preferFoundingCheckout}
          defaultPlan={defaultPlan}
        />
      </DialogContent>
    </Dialog>
  );
}
