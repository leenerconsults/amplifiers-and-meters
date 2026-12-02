/**
 * Site pricing settings & optional bundle discount support.
 * Default bundle discount is 0 so no unconfigured discount is assumed for A&M.
 */

export const DEFAULT_BUNDLE_DISCOUNT_NGN = 0;

export type SitePricingSettings = {
  /** Discount per matched pair per rental day (NGN). 0 disables bundle discounts. */
  bundleDiscountNgn: number;
};

export type BundleInputLine = {
  qty: number;
  dayRate: number;
  categoryName?: string;
  days: number;
};

export type BundleBreakdown = {
  subtotalNgn: number;
  pairedUnits: number;
  pairs: number;
  hasConsole: boolean;
  hasStagebox: boolean;
  perPairPerDayNgn: number;
  discountNgn: number;
  totalNgn: number;
};

function isConsoleCategory(cat?: string) {
  return Boolean(cat && /\bconsole/i.test(cat));
}

function isStageboxCategory(cat?: string) {
  return Boolean(cat && /\bstagebox/i.test(cat));
}

export function computeBundlePricing(params: {
  lines: BundleInputLine[];
  rentalDays: number;
  perPairPerDayNgn?: number;
}): BundleBreakdown {
  const days = Math.max(1, Math.floor(params.rentalDays || 1));
  const perPairPerDay = Math.max(
    0,
    Math.floor(params.perPairPerDayNgn ?? DEFAULT_BUNDLE_DISCOUNT_NGN),
  );

  let subtotal = 0;
  let consoleUnits = 0;
  let stageboxUnits = 0;

  for (const line of params.lines) {
    const qty = Math.max(0, Math.floor(line.qty || 0));
    const lineDays = Math.max(1, Math.floor(line.days || days));
    subtotal += qty * Math.max(0, Number(line.dayRate) || 0) * lineDays;
    if (isConsoleCategory(line.categoryName)) consoleUnits += qty;
    else if (isStageboxCategory(line.categoryName)) stageboxUnits += qty;
  }

  const pairedUnits = Math.min(consoleUnits, stageboxUnits);
  const rawDiscount = pairedUnits * perPairPerDay * days;
  const discount = Math.min(subtotal, rawDiscount);

  return {
    subtotalNgn: subtotal,
    pairedUnits,
    pairs: pairedUnits,
    hasConsole: consoleUnits > 0,
    hasStagebox: stageboxUnits > 0,
    perPairPerDayNgn: perPairPerDay,
    discountNgn: discount,
    totalNgn: Math.max(0, subtotal - discount),
  };
}
