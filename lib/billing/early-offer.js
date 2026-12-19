import { GROWTH_LIBRARY_TOTAL_LABEL } from "@/lib/billing/library-storage-policy";
import { DEMO_PORTAL_HREF } from "@/lib/data/demo-project";

/** Routes where the early-pricing offer may appear (freelancer home / main entry). */
export const EARLY_OFFER_MAIN_PATHS = ["/projects"];

/** Demo project portal entry (same as the projects list demo card). */
export const EARLY_OFFER_DEMO_PORTAL_HREF = DEMO_PORTAL_HREF;

/** When set, the offer modal does not auto-open on visit/refresh; sticky CTA still works. */
export const EARLY_OFFER_SUPPRESS_AUTO_OPEN_KEY = "mably:early-offer:never";

export const EARLY_OFFER_DISCOUNT_PERCENT = 75;

/** Max freelancers who can claim founding pricing (copy only for now). */
export const EARLY_OFFER_FOUNDING_CUSTOMER_LIMIT = 50;

/** @type {const} */
export const EARLY_OFFER_COPY = {
  headline: "EARLY PRICING · 50 SPOTS",
  foundingNote:
    "The first 50 signups get 75% off for life. You're in that window, but not for long. Claim it now so you don't pay full price later.",
  planBarLabel: "LOCK IN BEFORE IT'S GONE",
  planPickerIntro: "Claim your plan before spots run out.",
  claimCta: "Try Mably for Free",
  footerNote: "14-day free trial · Limited founding spots · Cancel anytime",
  exploreDemoPortal: "Explore a demo project portal",
  dialogTitle: "Early pricing for founding members",
  stickyCtaLabel: "Try Mably for Free",
  stickyCtaSub: "14-day trial · Early pricing · 50 spots",
  settingsFoundingBanner:
    "Early pricing — 75% off locked in forever after your 14-day free trial. Only for the first 50 founding members; when spots are gone, list pricing applies to new signups.",
  settingsCohortFull:
    "Founding pricing is full. New subscriptions are at standard list price; existing founding members keep their rate. Everyone still gets a 14-day free trial.",
};

/** Theme for the early-offer popup and sticky CTA. */
export function getEarlyOfferLayoutTheme() {
  return "dark";
}

/** @type {const} */
export const EARLY_OFFER_PLANS = [
  {
    key: "starter",
    label: "Starter",
    description: "1 active project · full client portal",
    listPriceMonthly: 9,
    features: [
      "14-day free trial",
      "Files & links",
      "Invite multiple clients",
      "Team seats $9 each after trial",
      "Project chat",
      "1 GB storage",
    ],
  },
  {
    key: "growth",
    label: "Growth",
    description: "Unlimited projects · more storage",
    listPriceMonthly: 19,
    features: [
      "Everything in Starter",
      "Team seats $19 each after trial",
      `${GROWTH_LIBRARY_TOTAL_LABEL} storage`,
      "Priority support",
    ],
    recommended: true,
  },
  {
    key: "pro",
    label: "Pro",
    description: "Highest storage · priority everything",
    listPriceMonthly: 29,
    /** Pro founding is 50% off ($14.50), not the global 75% early-offer cut. */
    foundingPriceMonthly: 14.5,
    features: [
      "Everything in Growth",
      "Team seats $29 each after trial",
      "100 GB storage",
      "White-label portals & branded emails",
      "Highest priority support",
    ],
  },
];

/**
 * @param {number} discounted
 * @returns {string}
 */
function formatOfferDisplay(discounted) {
  const rounded = Math.round(Number(discounted) * 100) / 100;
  return rounded % 1 === 0
    ? String(Math.round(rounded))
    : rounded.toFixed(2).replace(/\.?0+$/, "");
}

/**
 * @param {number} listPrice
 * @param {number} [percent]
 */
export function earlyOfferPrice(listPrice, percent = EARLY_OFFER_DISCOUNT_PERCENT) {
  const discounted = listPrice * (1 - percent / 100);
  const rounded = Math.round(discounted * 100) / 100;
  return { listPrice, discounted: rounded, display: formatOfferDisplay(rounded) };
}

/**
 * Founding / early price for a plan definition (supports per-plan foundingPriceMonthly).
 * @param {{ listPriceMonthly: number; foundingPriceMonthly?: number } | null | undefined} plan
 */
export function foundingPriceForPlan(plan) {
  const listPrice = Number(plan?.listPriceMonthly);
  const safeList = Number.isFinite(listPrice) ? listPrice : 0;
  if (typeof plan?.foundingPriceMonthly === "number") {
    const discounted = Math.round(plan.foundingPriceMonthly * 100) / 100;
    return { listPrice: safeList, discounted, display: formatOfferDisplay(discounted) };
  }
  return earlyOfferPrice(safeList);
}

/**
 * @param {string} pathname
 */
export function isEarlyOfferMainPath(pathname) {
  const path = String(pathname || "").split("?")[0];
  return EARLY_OFFER_MAIN_PATHS.includes(path);
}

/**
 * @returns {boolean}
 */
export function isEarlyOfferAutoOpenSuppressed() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(EARLY_OFFER_SUPPRESS_AUTO_OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

export function suppressEarlyOfferAutoOpen() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EARLY_OFFER_SUPPRESS_AUTO_OPEN_KEY, "1");
  } catch {
    /* ignore quota / private mode */
  }
}
