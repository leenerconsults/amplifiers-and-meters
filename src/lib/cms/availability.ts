import type { CmsOrder, CmsProduct, CmsStore } from "@/lib/cms/types";

/** Inclusive list of YYYY-MM-DD between start and end. */
export function eachDayInclusive(startDate: string, endDate: string): string[] {
  const start = parseYmd(startDate);
  const end = parseYmd(endDate);
  if (!start || !end || end < start) return [];
  const days: string[] = [];
  const cur = new Date(start);
  while (cur <= end) {
    days.push(formatYmd(cur));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

export function rentalDayCount(startDate: string, endDate: string): number {
  return Math.max(1, eachDayInclusive(startDate, endDate).length);
}

export function parseYmd(ymd: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

export function formatYmd(d: Date): string {
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}

/** Local calendar date (matches `<input type="date">` in the browser). */
export function todayYmd(): string {
  const d = new Date();
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}

export function freeUnitsOnDay(
  store: CmsStore,
  productId: string,
  day: string,
  excludeOrderId?: string,
): { stock: number; free: number } {
  const product = store.products.find((p) => p.id === productId);
  const stock = product?.quantity ?? 0;
  const booked = bookedQtyForProductOnDay(store, productId, day, excludeOrderId);
  return { stock, free: Math.max(0, stock - booked) };
}

export type DayAvailabilityTone = "ok" | "limited" | "unavailable" | "past";

export type MonthDayAvailability = {
  date: string;
  tone: DayAvailabilityTone;
  /** Worst-case free units across requested items that day. */
  freeMin: number;
};

export function monthAvailabilityForItems(
  store: CmsStore,
  items: { productId: string; qty: number }[],
  year: number,
  monthIndex0: number,
  excludeOrderId?: string,
): MonthDayAvailability[] {
  const today = todayYmd();
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const browseSingle = items.length === 1;
  const out: MonthDayAvailability[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${year}-${String(monthIndex0 + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    if (date < today) {
      out.push({ date, tone: "past", freeMin: 0 });
      continue;
    }

    let freeMin = Infinity;
    let tone: DayAvailabilityTone = "ok";

    for (const item of items) {
      const requested = Math.max(1, item.qty);
      const { stock, free } = freeUnitsOnDay(store, item.productId, date, excludeOrderId);
      freeMin = Math.min(freeMin, free);

      if (free <= 0) {
        tone = "unavailable";
        break;
      }
      if (free < requested) {
        tone = "limited";
      } else if (browseSingle && free < stock && tone === "ok") {
        tone = "limited";
      }
    }

    if (!items.length) {
      freeMin = 0;
      tone = "unavailable";
    } else if (freeMin === Infinity) {
      freeMin = 0;
    }

    out.push({ date, tone, freeMin });
  }

  return out;
}

/** Orders that hold stock for calendar purposes. */
export function orderHoldsStock(order: CmsOrder): boolean {
  return order.status === "pending" || order.status === "paid";
}

export function orderOverlapsDay(order: CmsOrder, day: string): boolean {
  if (!order.startDate || !order.endDate) return false;
  return day >= order.startDate && day <= order.endDate;
}

export function bookedQtyForProductOnDay(
  store: CmsStore,
  productId: string,
  day: string,
  excludeOrderId?: string,
): number {
  let booked = 0;
  for (const order of store.orders) {
    if (excludeOrderId && order.id === excludeOrderId) continue;
    if (!orderHoldsStock(order)) continue;
    if (!orderOverlapsDay(order, day)) continue;
    for (const item of order.items) {
      if (item.productId === productId) booked += item.qty;
    }
  }
  return booked;
}

export type AvailabilityLine = {
  productId: string;
  name: string;
  stock: number;
  /** Minimum free units across the date range. */
  available: number;
  ok: boolean;
  requested: number;
};

export function checkCartAvailability(
  store: CmsStore,
  items: { productId: string; name: string; qty: number }[],
  startDate: string,
  endDate: string,
  excludeOrderId?: string,
): { ok: boolean; lines: AvailabilityLine[]; days: string[] } {
  const days = eachDayInclusive(startDate, endDate);
  if (!days.length) {
    return { ok: false, lines: [], days: [] };
  }

  const productById = new Map(store.products.map((p) => [p.id, p]));
  const lines: AvailabilityLine[] = items.map((item) => {
    const product: CmsProduct | undefined = productById.get(item.productId);
    const stock = product?.quantity ?? 0;
    let minFree = stock;
    for (const day of days) {
      const booked = bookedQtyForProductOnDay(store, item.productId, day, excludeOrderId);
      minFree = Math.min(minFree, Math.max(0, stock - booked));
    }
    return {
      productId: item.productId,
      name: item.name,
      stock,
      available: minFree,
      requested: item.qty,
      ok: item.qty <= minFree,
    };
  });

  return { ok: lines.every((l) => l.ok), lines, days };
}

export type CalendarBooking = {
  orderId: string;
  customerName: string;
  status: CmsOrder["status"];
  startDate: string;
  endDate: string;
  items: { name: string; qty: number }[];
};

export function bookingsForMonth(store: CmsStore, year: number, monthIndex0: number): CalendarBooking[] {
  const monthStart = formatYmd(new Date(Date.UTC(year, monthIndex0, 1)));
  const monthEnd = formatYmd(new Date(Date.UTC(year, monthIndex0 + 1, 0)));
  const out: CalendarBooking[] = [];
  for (const order of store.orders) {
    if (!orderHoldsStock(order) || !order.startDate || !order.endDate) continue;
    if (order.endDate < monthStart || order.startDate > monthEnd) continue;
    out.push({
      orderId: order.id,
      customerName: order.customerName,
      status: order.status,
      startDate: order.startDate,
      endDate: order.endDate,
      items: order.items.map((i) => ({ name: i.name, qty: i.qty })),
    });
  }
  return out.sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export function bookingsTouchingDay(bookings: CalendarBooking[], day: string): CalendarBooking[] {
  return bookings.filter((b) => day >= b.startDate && day <= b.endDate);
}
