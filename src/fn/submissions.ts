import { createServerFn } from "@tanstack/react-start";
import { EMAIL } from "@/data/site";
import type { CmsOrder, CmsOrderItem } from "@/lib/cms/types";

export type SubmissionInput = {
  type: "quote" | "order";
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shootDates: string;
  location: string;
  pickupOrDelivery: string;
  budgetNote?: string;
  shootNotes?: string;
  gearList?: string;
  policyAccepted: boolean;
  items?: CmsOrderItem[];
  totalNgn?: number;
  turnstileToken?: string;
  companyWebsite?: string;
};

function uid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function clean(s: string) {
  return s.trim();
}

export const submitRentalRequest = createServerFn({ method: "POST" })
  .validator((data: SubmissionInput) => data)
  .handler(async ({ data }) => {
    const { formatOrderEmail, sendNotifyEmail } = await import("@/server/email");
    const { readCmsStore, writeCmsStore } = await import("@/server/cms/store");
    const { verifyTurnstileToken } = await import("@/server/turnstile");

    if (clean(data.companyWebsite || "")) {
      return {
        ok: true as const,
        id: uid("quote"),
        emailSent: false,
        emailNote: undefined,
      };
    }

    const human = await verifyTurnstileToken(data.turnstileToken);
    if (!human.ok) throw new Error(human.reason);

    if (!data.policyAccepted) {
      throw new Error("Please accept the rental policy to continue.");
    }
    const name = clean(data.customerName);
    const email = clean(data.customerEmail);
    const phone = clean(data.customerPhone);
    if (!name || !email || !phone) {
      throw new Error("Name, email and phone are required.");
    }
    if (!clean(data.shootDates) || !clean(data.location)) {
      throw new Error("Event dates and venue / location are required.");
    }
    const gear = clean(data.gearList || "");
    if (!data.items?.length && gear.length < 8) {
      throw new Error("Please describe the audio gear you need (at least a short kit list).");
    }

    const items: CmsOrderItem[] = data.items?.length
      ? data.items
      : data.gearList?.trim()
        ? [
            {
              productId: "custom",
              name: data.gearList.trim(),
              qty: 1,
              dayRate: 0,
              days: 1,
            },
          ]
        : [];

    const order: CmsOrder = {
      id: uid(data.type === "quote" ? "quote" : "ord"),
      type: data.type,
      status: data.type === "quote" ? "quote" : "pending",
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      shootDates: clean(data.shootDates),
      location: clean(data.location),
      pickupOrDelivery: clean(data.pickupOrDelivery) || "Pickup",
      ...(data.budgetNote?.trim() ? { budgetNote: data.budgetNote.trim() } : {}),
      ...(data.shootNotes?.trim() ? { shootNotes: data.shootNotes.trim() } : {}),
      items,
      totalNgn: Number(data.totalNgn) || 0,
      policyAccepted: true,
      createdAt: new Date().toISOString(),
    };

    const store = await readCmsStore();
    store.orders.unshift(order);

    const notifyTo = process.env["ORDERS_NOTIFY_EMAIL"] || EMAIL;
    const body = formatOrderEmail(order);
    const mail = await sendNotifyEmail({
      to: notifyTo,
      subject: `[Amplifiers & Meters] New ${order.type} from ${order.customerName}`,
      text: body,
      replyTo: order.customerEmail,
    });

    order.emailSent = mail.sent;
    await writeCmsStore(store);

    return {
      ok: true as const,
      id: order.id,
      emailSent: mail.sent,
      emailNote: mail.sent ? undefined : "reason" in mail ? mail.reason : undefined,
    };
  });
