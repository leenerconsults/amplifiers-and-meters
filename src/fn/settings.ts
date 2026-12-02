import { createServerFn } from "@tanstack/react-start";
import { assertDashToken } from "./auth";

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
