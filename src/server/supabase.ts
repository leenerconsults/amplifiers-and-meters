import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null = null;

export const PRODUCT_IMAGES_BUCKET = "product-images";

export function isSupabaseConfigured() {
  return Boolean(
    process.env["SUPABASE_URL"]?.trim() &&
      process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim(),
  );
}

/** Lazy server-only Supabase admin client (service role). */
export function getSupabaseAdmin(): SupabaseClient {
  const url = process.env["SUPABASE_URL"]?.trim();
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
  if (!url || !key) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");
  }
  if (!cached) {
    cached = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}
