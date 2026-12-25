import {
  getCanonicalMarketingUrl,
  getSocialShareMetadata,
} from "@/lib/marketing/social-share-metadata";
import { PricingPage } from "@/components/marketing/pricing-page";

const title = "Pricing";
const description =
  "Simple, honest pricing for Mably — one branded client portal for files, feedback, and approvals. Growth from $12/mo, Agency from $25/mo billed yearly. 14-day free trial, no card required.";
const pageUrl = `${getCanonicalMarketingUrl()}/pricing`;

export const metadata = {
  title,
  description,
  ...getSocialShareMetadata({ title, description, url: pageUrl }),
};

export default function PricingRoute() {
  return <PricingPage />;
}
