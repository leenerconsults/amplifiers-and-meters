import { createServerFn } from "@tanstack/react-start";
import { assertDashToken } from "@/fn/auth";
import type { CmsCategory, CmsOrder, CmsProduct } from "@/lib/cms/types";

function uid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const getPublicCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const { readCmsStore } = await import("@/server/cms/store");
  const store = await readCmsStore();
  const categories = [...store.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const products = store.products.filter((p) => p.active);
  return { categories, products, updatedAt: store.updatedAt };
});

export const getDashboardCatalog = createServerFn({ method: "POST" })
  .validator((data: { token: string }) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readCmsStore } = await import("@/server/cms/store");
    return readCmsStore();
  });

export const upsertCategory = createServerFn({ method: "POST" })
  .validator((data: { token: string; id?: string; name: string; sortOrder?: number }) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readCmsStore, writeCmsStore } = await import("@/server/cms/store");
    const store = await readCmsStore();
    if (data.id) {
      const cat = store.categories.find((c) => c.id === data.id);
      if (!cat) throw new Error("Category not found");
      cat.name = data.name.trim();
      if (typeof data.sortOrder === "number") cat.sortOrder = data.sortOrder;
    } else {
      const cat: CmsCategory = {
        id: uid("cat"),
        name: data.name.trim(),
        sortOrder: data.sortOrder ?? store.categories.length,
      };
      store.categories.push(cat);
    }
    await writeCmsStore(store);
    return store;
  });

export const deleteCategory = createServerFn({ method: "POST" })
  .validator((data: { token: string; id: string }) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readCmsStore, writeCmsStore } = await import("@/server/cms/store");
    const store = await readCmsStore();
    const inUse = store.products.some((p) => p.categoryId === data.id);
    if (inUse) throw new Error("Move or delete products in this category first");
    store.categories = store.categories.filter((c) => c.id !== data.id);
    await writeCmsStore(store);
    return store;
  });

export const upsertProduct = createServerFn({ method: "POST" })
  .validator(
    (data: {
      token: string;
      id?: string;
      name: string;
      categoryId: string;
      dayRate: number;
      quantity: number;
      imageUrl: string;
      active: boolean;
      notes?: string;
    }) => data,
  )
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readCmsStore, writeCmsStore } = await import("@/server/cms/store");
    const store = await readCmsStore();
    const now = new Date().toISOString();
    if (data.id) {
      const prod = store.products.find((p) => p.id === data.id);
      if (!prod) throw new Error("Product not found");
      prod.name = data.name.trim();
      prod.categoryId = data.categoryId;
      prod.dayRate = Number(data.dayRate);
      prod.quantity = Math.max(0, Math.floor(Number(data.quantity)));
      prod.imageUrl = data.imageUrl.trim();
      prod.active = data.active;
      prod.updatedAt = now;
      const notes = data.notes?.trim();
      if (notes) prod.notes = notes;
      else delete prod.notes;
    } else {
      const notes = data.notes?.trim();
      const prod: CmsProduct = {
        id: uid("prod"),
        name: data.name.trim(),
        categoryId: data.categoryId,
        dayRate: Number(data.dayRate),
        quantity: Math.max(0, Math.floor(Number(data.quantity))),
        imageUrl: data.imageUrl.trim(),
        active: data.active,
        updatedAt: now,
        ...(notes ? { notes } : {}),
      };
      store.products.push(prod);
    }
    await writeCmsStore(store);
    return store;
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .validator((data: { token: string; id: string }) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readCmsStore, writeCmsStore } = await import("@/server/cms/store");
    const store = await readCmsStore();
    store.products = store.products.filter((p) => p.id !== data.id);
    await writeCmsStore(store);
    return store;
  });

export const listOrders = createServerFn({ method: "POST" })
  .validator((data: { token: string }) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readCmsStore } = await import("@/server/cms/store");
    const store = await readCmsStore();
    return [...store.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });

export const updateOrderStatus = createServerFn({ method: "POST" })
  .validator((data: { token: string; id: string; status: CmsOrder["status"] }) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readCmsStore, writeCmsStore } = await import("@/server/cms/store");
    const store = await readCmsStore();
    const order = store.orders.find((o) => o.id === data.id);
    if (!order) throw new Error("Order not found");
    order.status = data.status;
    await writeCmsStore(store);
    return order;
  });

export const INTERNAL_HOLD_EMAIL = "internal-hold@amplifiersandmeters.com";

export type InternalHoldInput = {
  token: string;
  label: string;
  startDate: string;
  endDate: string;
  note?: string;
  items: { productId: string; qty: number }[];
};

export function isInternalHold(order: CmsOrder) {
  return (
    order.customerEmail === INTERNAL_HOLD_EMAIL ||
    order.pickupOrDelivery === "Internal hold" ||
    order.pickupOrDelivery === "Studio hold" ||
    order.budgetNote === "internal-hold" ||
    order.budgetNote === "studio-hold"
  );
}

export const createInternalHold = createServerFn({ method: "POST" })
  .validator((data: InternalHoldInput) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readCmsStore, writeCmsStore } = await import("@/server/cms/store");
    const { checkCartAvailability, rentalDayCount, todayYmd } = await import(
      "@/lib/cms/availability"
    );

    const startDate = data.startDate.trim();
    const endDate = data.endDate.trim();
    if (!startDate || !endDate) throw new Error("Start and end dates are required.");
    if (endDate < startDate) throw new Error("End date must be on or after start date.");
    if (startDate < todayYmd()) throw new Error("Start date cannot be in the past.");
    if (!data.items?.length) throw new Error("Pick at least one product.");

    const store = await readCmsStore();
    const days = rentalDayCount(startDate, endDate);
    const lines = data.items.map((row) => {
      const product = store.products.find((p) => p.id === row.productId);
      if (!product) throw new Error(`Product not found: ${row.productId}`);
      const qty = Math.max(1, Math.floor(Number(row.qty) || 1));
      return {
        productId: product.id,
        name: product.name,
        qty,
        dayRate: product.dayRate,
        days,
      };
    });

    const availability = checkCartAvailability(
      store,
      lines.map((l) => ({ productId: l.productId, name: l.name, qty: l.qty })),
      startDate,
      endDate,
    );
    if (!availability.ok) {
      const short = availability.lines
        .filter((l) => !l.ok)
        .map((l) => `${l.name}: need ${l.requested}, only ${l.available} free`)
        .join("; ");
      throw new Error(`Not enough free stock for those dates. ${short}`);
    }

    const label = data.label.trim() || "A&M — internal production hold";
    const order: CmsOrder = {
      id: uid("hold"),
      type: "order",
      status: "paid",
      customerName: label,
      customerEmail: INTERNAL_HOLD_EMAIL,
      customerPhone: "n/a",
      startDate,
      endDate,
      shootDates: `${startDate} -> ${endDate}`,
      location: "Internal",
      pickupOrDelivery: "Internal hold",
      ...(data.note?.trim() ? { shootNotes: data.note.trim() } : {}),
      budgetNote: "internal-hold",
      items: lines,
      totalNgn: 0,
      policyAccepted: true,
      createdAt: new Date().toISOString(),
      emailSent: false,
    };

    store.orders.unshift(order);
    await writeCmsStore(store);
    return order;
  });

export type UpdateInternalHoldInput = InternalHoldInput & { id: string };

export const updateInternalHold = createServerFn({ method: "POST" })
  .validator((data: UpdateInternalHoldInput) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readCmsStore, writeCmsStore } = await import("@/server/cms/store");
    const { checkCartAvailability, rentalDayCount, todayYmd } = await import(
      "@/lib/cms/availability"
    );

    const startDate = data.startDate.trim();
    const endDate = data.endDate.trim();
    if (!startDate || !endDate) throw new Error("Start and end dates are required.");
    if (endDate < startDate) throw new Error("End date must be on or after start date.");
    if (startDate < todayYmd()) throw new Error("Start date cannot be in the past.");
    if (!data.items?.length) throw new Error("Pick at least one product.");

    const store = await readCmsStore();
    const order = store.orders.find((o) => o.id === data.id);
    if (!order || !isInternalHold(order)) throw new Error("Hold not found");
    if (order.status === "cancelled") {
      throw new Error("This hold was released. Create a new one.");
    }

    const days = rentalDayCount(startDate, endDate);
    const lines = data.items.map((row) => {
      const product = store.products.find((p) => p.id === row.productId);
      if (!product) throw new Error(`Product not found: ${row.productId}`);
      const qty = Math.max(1, Math.floor(Number(row.qty) || 1));
      return {
        productId: product.id,
        name: product.name,
        qty,
        dayRate: product.dayRate,
        days,
      };
    });

    const availability = checkCartAvailability(
      store,
      lines.map((l) => ({ productId: l.productId, name: l.name, qty: l.qty })),
      startDate,
      endDate,
      data.id,
    );
    if (!availability.ok) {
      const short = availability.lines
        .filter((l) => !l.ok)
        .map((l) => `${l.name}: need ${l.requested}, only ${l.available} free`)
        .join("; ");
      throw new Error(`Not enough free stock for those dates. ${short}`);
    }

    order.customerName = data.label.trim() || order.customerName;
    order.startDate = startDate;
    order.endDate = endDate;
    order.shootDates = `${startDate} -> ${endDate}`;
    order.items = lines;
    if (data.note?.trim()) order.shootNotes = data.note.trim();
    else delete order.shootNotes;
    order.status = "paid";

    await writeCmsStore(store);
    return order;
  });

export const getDashboardOrder = createServerFn({ method: "POST" })
  .validator((data: { token: string; id: string }) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readCmsStore } = await import("@/server/cms/store");
    const store = await readCmsStore();
    const order = store.orders.find((o) => o.id === data.id);
    if (!order) throw new Error("Order not found");
    return { order, products: store.products.filter((p) => p.active) };
  });

export type SaveQuotePricingInput = {
  token: string;
  id: string;
  draft?: boolean;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  location?: string;
  pickupOrDelivery?: string;
  startDate?: string;
  endDate?: string;
  studioNote?: string;
  items: {
    productId: string;
    name: string;
    qty: number;
    dayRate: number;
    days: number;
  }[];
};

export type CreateBlankQuoteInput = {
  token: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  location?: string;
};

export const createBlankQuote = createServerFn({ method: "POST" })
  .validator((data: CreateBlankQuoteInput) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readCmsStore, writeCmsStore } = await import("@/server/cms/store");
    const name = data.customerName.trim();
    const email = data.customerEmail.trim();
    const phone = data.customerPhone.trim();
    if (!name) throw new Error("Customer name is required.");
    if (!email) throw new Error("Customer email is required.");
    if (!phone) throw new Error("Customer phone is required.");

    const order: CmsOrder = {
      id: uid("quote"),
      type: "quote",
      status: "quote",
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      ...(data.location?.trim() ? { location: data.location.trim() } : {}),
      pickupOrDelivery: "TBC",
      items: [],
      totalNgn: 0,
      policyAccepted: true,
      createdAt: new Date().toISOString(),
      emailSent: false,
      shootNotes: "Created in dashboard",
    };

    const store = await readCmsStore();
    store.orders.unshift(order);
    await writeCmsStore(store);
    return order;
  });

export const saveQuotePricing = createServerFn({ method: "POST" })
  .validator((data: SaveQuotePricingInput) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readCmsStore, writeCmsStore } = await import("@/server/cms/store");
    const store = await readCmsStore();
    const order = store.orders.find((o) => o.id === data.id);
    if (!order) throw new Error("Quote not found");
    if (order.type !== "quote" && order.status !== "quote") {
      throw new Error("Only quote requests can be priced here.");
    }

    const asDraft = Boolean(data.draft);
    const items = (data.items || [])
      .map((row) => {
        const name = row.name.trim();
        if (!name) return null;
        const qty = Math.max(1, Math.floor(Number(row.qty) || 1));
        const days = Math.max(1, Math.floor(Number(row.days) || 1));
        const dayRate = Math.max(0, Math.floor(Number(row.dayRate) || 0));
        return {
          productId: row.productId?.trim() || "custom",
          name,
          qty,
          dayRate,
          days,
        };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row));

    if (!asDraft) {
      if (!items.length) {
        throw new Error("Add at least one line item before saving the final quote.");
      }
      if (!items.some((i) => i.dayRate > 0)) {
        throw new Error("Set at least one day rate before saving the final quote (or Save draft).");
      }
    }

    const totalNgn = items.reduce((sum, i) => sum + i.qty * i.dayRate * i.days, 0);
    order.items = items;
    order.totalNgn = totalNgn;
    order.status = "quote";
    order.type = "quote";

    if (data.customerName?.trim()) order.customerName = data.customerName.trim();
    if (data.customerEmail?.trim()) order.customerEmail = data.customerEmail.trim();
    if (data.customerPhone?.trim()) order.customerPhone = data.customerPhone.trim();
    if (typeof data.location === "string") {
      const loc = data.location.trim();
      if (loc) order.location = loc;
    }
    if (typeof data.pickupOrDelivery === "string" && data.pickupOrDelivery.trim()) {
      order.pickupOrDelivery = data.pickupOrDelivery.trim();
    }

    const startDate = data.startDate?.trim();
    const endDate = data.endDate?.trim();
    if (startDate && endDate) {
      if (endDate < startDate) throw new Error("End date must be on or after start date.");
      order.startDate = startDate;
      order.endDate = endDate;
      order.shootDates = `${startDate} -> ${endDate}`;
    } else if (startDate || endDate) {
      if (startDate) order.startDate = startDate;
      if (endDate) order.endDate = endDate;
    }
    if (typeof data.studioNote === "string") {
      const note = data.studioNote.trim();
      if (note) order.budgetNote = note;
      else if (asDraft) delete order.budgetNote;
    }

    await writeCmsStore(store);
    return order;
  });

export const getVitalSwapStatus = createServerFn({ method: "POST" })
  .validator((data: { token: string }) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { vitalswapConfigured, vitalswapClientEnv } = await import("@/server/vitalswap");
    const { isSupabaseConfigured } = await import("@/server/supabase");
    const { cmsBackendMode } = await import("@/server/cms/store");
    return {
      configured: vitalswapConfigured(),
      mode: vitalswapClientEnv(),
      userIdSet: Boolean(process.env["VITALSWAP_USER_ID"]),
      cmsBackend: cmsBackendMode(),
      supabase: isSupabaseConfigured(),
      resendConfigured: Boolean(process.env["RESEND_API_KEY"]?.trim()),
      turnstileConfigured: Boolean(
        process.env["TURNSTILE_SITE_KEY"]?.trim() || process.env["VITE_TURNSTILE_SITE_KEY"]?.trim(),
      ),
      bankConfigured: Boolean(
        (process.env["BANK_NAME"]?.trim() || process.env["VITE_BANK_NAME"]?.trim()) &&
          (process.env["BANK_ACCOUNT_NAME"]?.trim() ||
            process.env["VITE_BANK_ACCOUNT_NAME"]?.trim()) &&
          (process.env["BANK_ACCOUNT_NUMBER"]?.trim() ||
            process.env["VITE_BANK_ACCOUNT_NUMBER"]?.trim()),
      ),
      whatsappConfigured: Boolean(
        process.env["WHATSAPP_NUMBER"]?.trim() || process.env["VITE_WHATSAPP_NUMBER"]?.trim(),
      ),
      usingDefaultAdmin:
        !process.env["DASHBOARD_PASSWORD"] || process.env["DASHBOARD_PASSWORD"] === "change-me",
    };
  });
