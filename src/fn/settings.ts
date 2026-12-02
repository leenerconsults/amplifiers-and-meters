import { createServerFn } from "@tanstack/react-start";
import {
  BANK_TRANSFER_DETAILS,
  type BankTransferDetails,
  EMAIL,
  PHONE_DISPLAY,
  SITE_URL,
  WHATSAPP,
} from "@/data/site";
import { assertDashToken } from "./auth";

export const getPublicBusinessConfig = createServerFn({ method: "GET" }).handler(async () => {
  const bankName =
    process.env["BANK_NAME"]?.trim() || process.env["VITE_BANK_NAME"]?.trim() || "";
  const accountName =
    process.env["BANK_ACCOUNT_NAME"]?.trim() ||
    process.env["VITE_BANK_ACCOUNT_NAME"]?.trim() ||
    "";
  const accountNumber =
    process.env["BANK_ACCOUNT_NUMBER"]?.trim() ||
    process.env["VITE_BANK_ACCOUNT_NUMBER"]?.trim() ||
    "";
  const bankConfigured = Boolean(bankName && accountName && accountNumber);

  const bank: BankTransferDetails = bankConfigured
    ? {
        configured: true,
        bankName,
        accountName,
        accountNumber,
        note: BANK_TRANSFER_DETAILS.note,
      }
    : BANK_TRANSFER_DETAILS;

  const whatsapp =
    process.env["WHATSAPP_NUMBER"]?.trim() ||
    process.env["VITE_WHATSAPP_NUMBER"]?.trim() ||
    WHATSAPP;
  const email =
    process.env["CONTACT_EMAIL"]?.trim() ||
    process.env["VITE_CONTACT_EMAIL"]?.trim() ||
    EMAIL;
  const phoneDisplay =
    process.env["PHONE_DISPLAY"]?.trim() ||
    process.env["VITE_PHONE_DISPLAY"]?.trim() ||
    PHONE_DISPLAY;
  const siteUrl =
    process.env["SITE_URL"]?.trim() ||
    process.env["VITE_SITE_URL"]?.trim() ||
    SITE_URL;

  return {
    bank,
    email,
    phoneDisplay,
    whatsapp,
    siteUrl,
  };
});

export const getPublicPricingSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { readSiteSettings } = await import("@/server/cms/settings");
  return readSiteSettings();
});

export const getDashboardSettings = createServerFn({ method: "POST" })
  .validator((data: { token?: string }) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { readSiteSettings } = await import("@/server/cms/settings");
    return readSiteSettings();
  });

export const saveDashboardSettings = createServerFn({ method: "POST" })
  .validator((data: { token?: string; bundleDiscountNgn: number }) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { writeSiteSettings } = await import("@/server/cms/settings");
    return writeSiteSettings({
      bundleDiscountNgn: Number(data.bundleDiscountNgn),
    });
  });
