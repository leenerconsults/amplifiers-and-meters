import type { CmsOrder, CmsOrderItem } from "@/lib/cms/types";

export function lineTotalNgn(item: CmsOrderItem) {
  return item.qty * item.dayRate * item.days;
}

export function quoteTotalNgn(items: CmsOrderItem[]) {
  return items.reduce((sum, i) => sum + lineTotalNgn(i), 0);
}

export function quoteHasPricedLines(order: CmsOrder) {
  return order.items.some((i) => i.dayRate > 0 && i.name.trim()) && order.totalNgn > 0;
}

/** Incomplete quote still being built (no SQL status needed). */
export function isQuoteDraft(order: CmsOrder) {
  if (order.type !== "quote" && order.status !== "quote") return false;
  return !quoteHasPricedLines(order);
}

export const HANDOFF_OPTIONS = [
  "TBC",
  "Pickup with A&M representative",
  "Delivery (client covers transport)",
  "Not sure yet",
] as const;

export function defaultDaysForOrder(order: CmsOrder) {
  if (order.startDate && order.endDate && order.endDate >= order.startDate) {
    const a = new Date(order.startDate + "T00:00:00Z");
    const b = new Date(order.endDate + "T00:00:00Z");
    return Math.max(1, Math.round((b.getTime() - a.getTime()) / 86400000) + 1);
  }
  return 1;
}
