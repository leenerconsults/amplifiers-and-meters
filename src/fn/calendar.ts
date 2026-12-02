import { createServerFn } from "@tanstack/react-start";
import { assertDashToken } from "@/fn/auth";

export const checkAvailability = createServerFn({ method: "POST" })
  .validator(
    (data: {
      startDate: string;
      endDate: string;
      items: { productId: string; name: string; qty: number }[];
      excludeOrderId?: string;
    }) => data,
  )
  .handler(async ({ data }) => {
    const { checkCartAvailability, todayYmd } = await import("@/lib/cms/availability");
    const { readCmsStore } = await import("@/server/cms/store");
    if (!data.startDate || !data.endDate) {
      throw new Error("Start and end dates are required.");
    }
    if (data.endDate < data.startDate) {
      throw new Error("End date must be on or after start date.");
    }
    if (data.startDate < todayYmd()) {
      throw new Error("Start date cannot be in the past.");
    }
    const store = await readCmsStore();
    return checkCartAvailability(
      store,
      data.items,
      data.startDate,
      data.endDate,
      data.excludeOrderId,
    );
  });

export const getProductAvailability = createServerFn({ method: "POST" })
  .validator((data: { productId: string; startDate: string; endDate: string }) => data)
  .handler(async ({ data }) => {
    const { checkCartAvailability } = await import("@/lib/cms/availability");
    const { readCmsStore } = await import("@/server/cms/store");
    const store = await readCmsStore();
    const product = store.products.find((p) => p.id === data.productId);
    const result = checkCartAvailability(
      store,
      [{ productId: data.productId, name: product?.name || data.productId, qty: 1 }],
      data.startDate,
      data.endDate,
    );
    const line = result.lines[0];
    return {
      available: line?.available ?? 0,
      stock: line?.stock ?? 0,
      ok: (line?.available ?? 0) > 0,
      days: result.days.length,
    };
  });

export const getMonthAvailability = createServerFn({ method: "POST" })
  .validator(
    (data: {
      year: number;
      month: number;
      items: { productId: string; qty: number }[];
    }) => data,
  )
  .handler(async ({ data }) => {
    const { monthAvailabilityForItems, todayYmd } = await import("@/lib/cms/availability");
    const { readCmsStore } = await import("@/server/cms/store");
    if (!data.year || data.month < 1 || data.month > 12) {
      throw new Error("Invalid month.");
    }
    if (!data.items?.length) {
      throw new Error("At least one item is required.");
    }
    const store = await readCmsStore();
    const days = monthAvailabilityForItems(
      store,
      data.items.map((i) => ({
        productId: i.productId,
        qty: Math.max(1, Math.floor(i.qty) || 1),
      })),
      data.year,
      data.month - 1,
    );
    return {
      year: data.year,
      month: data.month,
      today: todayYmd(),
      days,
    };
  });

export const getDashboardCalendar = createServerFn({ method: "POST" })
  .validator((data: { token: string; year: number; month: number }) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { bookingsForMonth } = await import("@/lib/cms/availability");
    const { readCmsStore } = await import("@/server/cms/store");
    const store = await readCmsStore();
    const monthIndex0 = data.month - 1;
    const bookings = bookingsForMonth(store, data.year, monthIndex0);
    return {
      year: data.year,
      month: data.month,
      bookings,
      products: store.products.map((p) => ({
        id: p.id,
        name: p.name,
        quantity: p.quantity,
      })),
    };
  });
