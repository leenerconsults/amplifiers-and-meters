import {
  DEFAULT_BUNDLE_DISCOUNT_NGN,
  type SitePricingSettings,
} from "@/lib/cms/bundle";
import { getSupabaseAdmin, isSupabaseConfigured } from "../supabase";

const SETTINGS_REL = ["data", "site-settings.json"] as const;
const SETTINGS_KEY = "pricing";

let memorySettings: SitePricingSettings | null = null;

function envFallbackDiscount(): number {
  const raw = process.env["BUNDLE_DISCOUNT_NGN"];
  if (raw !== undefined && raw.trim() !== "") {
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0) return Math.floor(n);
  }
  return DEFAULT_BUNDLE_DISCOUNT_NGN;
}

function normalize(raw: Partial<SitePricingSettings> | null | undefined): SitePricingSettings {
  const n = Number(raw?.bundleDiscountNgn);
  return {
    bundleDiscountNgn:
      Number.isFinite(n) && n >= 0 ? Math.floor(n) : envFallbackDiscount(),
  };
}

async function tryFs() {
  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    return { fs, path };
  } catch {
    return null;
  }
}

export async function readSiteSettings(): Promise<SitePricingSettings> {
  if (isSupabaseConfigured()) {
    try {
      const sb = getSupabaseAdmin();
      const { data, error } = await sb
        .from("site_settings")
        .select("value")
        .eq("key", SETTINGS_KEY)
        .maybeSingle();

      if (!error && data && data.value && typeof data.value === "object") {
        return normalize(data.value as Partial<SitePricingSettings>);
      }
    } catch (e) {
      console.warn("[site-settings] supabase read fallback:", e);
    }
    return { bundleDiscountNgn: envFallbackDiscount() };
  }

  const io = await tryFs();
  if (io) {
    try {
      const file = io.path.join(process.cwd(), ...SETTINGS_REL);
      const raw = await io.fs.readFile(file, "utf8");
      return normalize(JSON.parse(raw) as Partial<SitePricingSettings>);
    } catch {
      /* fallback */
    }
  }
  if (memorySettings) return { ...memorySettings };
  return { bundleDiscountNgn: envFallbackDiscount() };
}

export async function writeSiteSettings(next: SitePricingSettings): Promise<SitePricingSettings> {
  const clean = normalize(next);
  memorySettings = clean;

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdmin();
    const { error } = await sb.from("site_settings").upsert({
      key: SETTINGS_KEY,
      value: clean,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      throw new Error(
        `Could not save settings (${error.message}). Run the site_settings block in supabase/schema.sql first.`,
      );
    }
    return clean;
  }

  const io = await tryFs();
  if (io) {
    try {
      const file = io.path.join(process.cwd(), ...SETTINGS_REL);
      await io.fs.mkdir(io.path.dirname(file), { recursive: true });
      await io.fs.writeFile(file, JSON.stringify(clean, null, 2), "utf8");
    } catch {
      /* keep memorySettings when filesystem is read-only */
    }
  }
  return clean;
}
