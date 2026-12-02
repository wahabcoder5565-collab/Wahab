import type { ListingCondition, PriceVerdict } from "./types";

export const CITIES = [
  "All Cities",
  "Karachi",
  "Lahore",
  "Islamabad",
  "Rawalpindi",
  "Faisalabad",
  "Multan",
  "Peshawar",
] as const;

export const CONDITION_LABELS: Record<ListingCondition, string> = {
  new: "Brand New",
  like_new: "Like New",
  good: "Good",
  fair: "Fair",
  for_parts: "For Parts",
};

export const VERDICT_META: Record<
  PriceVerdict,
  { label: string; badgeClass: string; dotClass: string }
> = {
  great_deal: {
    label: "AI Great Deal",
    badgeClass: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
    dotClass: "bg-emerald-500",
  },
  fair_price: {
    label: "AI Fair Price",
    badgeClass: "bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300",
    dotClass: "bg-sky-500",
  },
  above_market: {
    label: "Above Market",
    badgeClass: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
    dotClass: "bg-amber-500",
  },
};

export function formatPrice(amount: number, currency = "PKR"): string {
  const rounded = Math.round(Number(amount) || 0);
  return `${currency} ${rounded.toLocaleString("en-US")}`;
}

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(isoDate).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function computePriceVerdict(
  price: number,
  min?: number | null,
  max?: number | null
): PriceVerdict | null {
  if (!min || !max || max <= 0) return null;
  if (price <= min * 1.05) return "great_deal";
  if (price <= max) return "fair_price";
  return "above_market";
}
