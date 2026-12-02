import { EMAIL } from "@/data/site";
import type { CmsOrder } from "@/lib/cms/types";

export type SendMailInput = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo: string;
};

export type SendMailResult =
  | { sent: true; id?: string }
  | { sent: false; reason: string };

/**
 * Sends via Resend when RESEND_API_KEY is set.
 * Forms still save to the dashboard if email is not configured.
 */
export async function sendNotifyEmail(input: SendMailInput): Promise<SendMailResult> {
  const apiKey = process.env["RESEND_API_KEY"];
  const from =
    process.env["RESEND_FROM_EMAIL"] || `Amplifiers & Meters <${EMAIL}>`;

  if (!apiKey) {
    console.info("[email] RESEND_API_KEY missing — skipping send:", input.subject);
    return { sent: false, reason: "Email not configured (set RESEND_API_KEY)" };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: input.subject,
      text: input.text,
      html:
        input.html ||
        `<pre style="font-family:sans-serif;white-space:pre-wrap">${escapeHtml(input.text)}</pre>`,
      reply_to: input.replyTo,
    }),
  });

  const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg = typeof raw["message"] === "string" ? raw["message"] : `Resend error ${res.status}`;
    console.error("[email]", msg);
    return { sent: false, reason: msg };
  }

  return { sent: true, ...(typeof raw["id"] === "string" ? { id: raw["id"] } : {}) };
}

function escapeHtml(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function formatOrderEmail(order: CmsOrder) {
  const lines = [
    `New Amplifiers & Meters ${order.type.toUpperCase()}`,
    `ID: ${order.id}`,
    `Status: ${order.status}`,
    ``,
    `Name: ${order.customerName}`,
    `Email: ${order.customerEmail}`,
    `Phone: ${order.customerPhone}`,
    order.startDate && order.endDate
      ? `Rental window: ${order.startDate} -> ${order.endDate}`
      : null,
    order.shootDates ? `Show / event dates note: ${order.shootDates}` : null,
    order.location ? `Venue / destination: ${order.location}` : null,
    order.pickupOrDelivery ? `Handoff / delivery: ${order.pickupOrDelivery}` : null,
    order.budgetNote ? `Budget / requirements: ${order.budgetNote}` : null,
    order.shootNotes ? `Notes: ${order.shootNotes}` : null,
    `Policy accepted: ${order.policyAccepted ? "yes" : "no"}`,
    ``,
    `Items:`,
    ...(order.items.length
      ? order.items.map(
          (i) =>
            `- ${i.qty}x ${i.name} · ${i.days} day(s) · ₦${i.dayRate.toLocaleString("en-NG")}/day`,
        )
      : ["- (kit details in notes / free text)"]),
    ``,
    `Estimated total: ₦${order.totalNgn.toLocaleString("en-NG")}`,
    ``,
    `Reply to this email to message the customer directly.`,
  ].filter((l): l is string => l != null);

  return lines.join("\n");
}
