import { createServerFn } from "@tanstack/react-start";
import { EMAIL } from "@/data/site";
import type { CmsOrderItem } from "@/lib/cms/types";

export type CheckoutInput = {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  startDate: string;
  endDate: string;
  location: string;
  pickupOrDelivery: string;
  shootNotes?: string;
  policyAccepted: boolean;
  items: CmsOrderItem[];
  totalNgn: number;
  callbackUrl: string;
  turnstileToken?: string;
};

function uid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function clean(s: string) {
  return s.trim();
}

function splitName(full: string) {
  const parts = full.trim().split(/\s+/);
  const firstName = parts[0] || "Customer";
  const lastName = parts.slice(1).join(" ") || "Client";
  return { firstName, lastName };
}

export const startCheckoutPayment = createServerFn({ method: "POST" })
  .validator((data: CheckoutInput) => data)
  .handler(async ({ data }) => {
    const { formatOrderEmail, sendNotifyEmail } = await import("@/server/email");
    const { createVitalSwapSession, vitalswapClientEnv, vitalswapConfigured } =
      await import("@/server/vitalswap");
    const { checkCartAvailability, rentalDayCount, todayYmd } =
      await import("@/lib/cms/availability");
    const { readCmsStore, writeCmsStore } = await import("@/server/cms/store");
    type CmsOrder = import("@/lib/cms/types").CmsOrder;

    const { verifyTurnstileToken } = await import("@/server/turnstile");
    const human = await verifyTurnstileToken(data.turnstileToken);
    if (!human.ok) throw new Error(human.reason);

    if (!data.policyAccepted) throw new Error("Please accept the rental policy.");
    if (!vitalswapConfigured()) {
      throw new Error("Online payments are not configured yet. Please request a quote or WhatsApp us.");
    }
    if (!data.items?.length) throw new Error("Your cart is empty.");
    if (!data.totalNgn || data.totalNgn < 100) {
      throw new Error("Order total looks invalid.");
    }

    const name = clean(data.customerName);
    const email = clean(data.customerEmail);
    const phone = clean(data.customerPhone);
    const startDate = clean(data.startDate);
    const endDate = clean(data.endDate);
    if (!name || !email || !phone) throw new Error("Name, email and phone are required.");
    if (!startDate || !endDate) throw new Error("Rental start and end dates are required.");
    if (endDate < startDate) throw new Error("End date must be on or after start date.");
    if (startDate < todayYmd()) throw new Error("Start date cannot be in the past.");
    if (!clean(data.location)) throw new Error("Venue / event location is required.");

    const days = rentalDayCount(startDate, endDate);
    const items = data.items.map((i) => ({ ...i, days }));

    const store = await readCmsStore();
    const availability = checkCartAvailability(store, items, startDate, endDate);
    if (!availability.ok) {
      const short = availability.lines
        .filter((l) => !l.ok)
        .map((l) => `${l.name}: need ${l.requested}, only ${l.available} free`)
        .join("; ");
      throw new Error(`Not enough stock for those dates. ${short}`);
    }

    const { computeBundlePricing } = await import("@/lib/cms/bundle");
    const { readSiteSettings } = await import("@/server/cms/settings");
    const pricingSettings = await readSiteSettings();
    const catName = Object.fromEntries(store.categories.map((c) => [c.id, c.name]));
    const pricedLines = items.map((i) => {
      const product = store.products.find((p) => p.id === i.productId);
      const dayRate =
        product && typeof product.dayRate === "number" ? product.dayRate : i.dayRate;
      return {
        qty: i.qty,
        dayRate,
        days,
        categoryName: product ? catName[product.categoryId] : undefined,
      };
    });
    const bundle = computeBundlePricing({
      lines: pricedLines,
      rentalDays: days,
      perPairPerDayNgn: pricingSettings.bundleDiscountNgn,
    });
    const totalNgn = bundle.totalNgn;
    if (totalNgn < 100) throw new Error("Order total looks invalid.");

    const order: CmsOrder = {
      id: uid("ord"),
      type: "order",
      status: "pending",
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      startDate,
      endDate,
      shootDates: `${startDate} -> ${endDate}`,
      location: clean(data.location),
      pickupOrDelivery: clean(data.pickupOrDelivery) || "Pickup",
      ...(data.shootNotes?.trim() ? { shootNotes: data.shootNotes.trim() } : {}),
      items: items.map((i) => {
        const product = store.products.find((p) => p.id === i.productId);
        return {
          ...i,
          dayRate:
            product && typeof product.dayRate === "number" ? product.dayRate : i.dayRate,
        };
      }),
      totalNgn,
      policyAccepted: true,
      createdAt: new Date().toISOString(),
    };

    const { firstName, lastName } = splitName(name);
    const session = await createVitalSwapSession({
      email,
      firstName,
      lastName,
      amountNgn: order.totalNgn,
      productName: "Amplifiers & Meters rental",
      productDescription: order.items
        .map((i) => `${i.qty}x ${i.name} (${i.days}d)`)
        .join(", ")
        .slice(0, 240),
      meta: order.id,
    });

    order.vitalswapSessionId = session.sessionId;
    store.orders.unshift(order);

    const notifyTo = process.env["ORDERS_NOTIFY_EMAIL"] || EMAIL;
    const mail = await sendNotifyEmail({
      to: notifyTo,
      subject: `[Amplifiers & Meters] Checkout started · ${order.customerName} · ₦${order.totalNgn.toLocaleString("en-NG")}`,
      text: formatOrderEmail(order) + "\n\nStatus: awaiting VitalSwap payment. Stock held as pending.",
      replyTo: order.customerEmail,
    });
    order.emailSent = mail.sent;
    await writeCmsStore(store);

    return {
      ok: true as const,
      orderId: order.id,
      sessionId: session.sessionId,
      isOtp: session.isOtp,
      environment: vitalswapClientEnv(),
      amount: order.totalNgn,
      email: order.customerEmail,
      callbackUrl: data.callbackUrl,
    };
  });

export const markOrderPaid = createServerFn({ method: "POST" })
  .validator((data: { orderId: string; transactionId?: string }) => data)
  .handler(async ({ data }) => {
    const { formatOrderEmail, sendNotifyEmail } = await import("@/server/email");
    const { readCmsStore, writeCmsStore } = await import("@/server/cms/store");
    const store = await readCmsStore();
    const order = store.orders.find((o) => o.id === data.orderId);
    if (!order) throw new Error("Order not found");
    order.status = "paid";
    await writeCmsStore(store);

    const notifyTo = process.env["ORDERS_NOTIFY_EMAIL"] || EMAIL;
    await sendNotifyEmail({
      to: notifyTo,
      subject: `[Amplifiers & Meters] PAID · ${order.customerName} · ₦${order.totalNgn.toLocaleString("en-NG")}`,
      text:
        formatOrderEmail(order) +
        (data.transactionId
          ? `\n\nTransaction: ${data.transactionId}`
          : "\n\nMarked paid via VitalSwap callback."),
      replyTo: order.customerEmail,
    });

    return { ok: true as const, order };
  });

export const getPaymentConfig = createServerFn({ method: "GET" }).handler(async () => {
  const { vitalswapConfigured, vitalswapClientEnv } = await import("@/server/vitalswap");
  return {
    configured: vitalswapConfigured(),
    mode: vitalswapClientEnv(),
  };
});

export const getTurnstileConfig = createServerFn({ method: "GET" }).handler(async () => {
  const siteKey =
    process.env["TURNSTILE_SITE_KEY"]?.trim() ||
    process.env["VITE_TURNSTILE_SITE_KEY"]?.trim() ||
    "";
  const secretSet = Boolean(process.env["TURNSTILE_SECRET_KEY"]?.trim());
  return {
    siteKey,
    enabled: Boolean(siteKey),
    enforced: secretSet,
  };
});
