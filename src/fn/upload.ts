import { createServerFn } from "@tanstack/react-start";
import { assertDashToken } from "@/fn/auth";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_BYTES = 5 * 1024 * 1024;

function extFor(contentType: string) {
  switch (contentType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "bin";
  }
}

function safeBaseName(name: string) {
  return (
    name
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "product"
  );
}

export const uploadProductImage = createServerFn({ method: "POST" })
  .validator(
    (data: {
      token: string;
      fileName: string;
      contentType: string;
      base64: string;
    }) => data,
  )
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { getSupabaseAdmin, isSupabaseConfigured, PRODUCT_IMAGES_BUCKET } =
      await import("@/server/supabase");

    if (!isSupabaseConfigured()) {
      throw new Error(
        "Image upload needs Supabase. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, then create the product-images bucket.",
      );
    }
    if (!ALLOWED_TYPES.has(data.contentType)) {
      throw new Error("Use JPEG, PNG, WebP, or GIF.");
    }
    if (!data.base64?.length) throw new Error("Empty file.");

    const buf = Buffer.from(data.base64, "base64");
    if (buf.byteLength > MAX_BYTES) {
      throw new Error("Image must be 5MB or smaller.");
    }

    const path = `${Date.now()}-${safeBaseName(data.fileName)}.${extFor(data.contentType)}`;
    const sb = getSupabaseAdmin();
    const { error } = await sb.storage.from(PRODUCT_IMAGES_BUCKET).upload(path, buf, {
      contentType: data.contentType,
      upsert: false,
    });
    if (error) {
      throw new Error(`Upload failed: ${error.message}`);
    }

    const { data: pub } = sb.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path);
    return { ok: true as const, imageUrl: pub.publicUrl, path };
  });

export const getCmsBackendStatus = createServerFn({ method: "POST" })
  .validator((data: { token: string }) => data)
  .handler(async ({ data }) => {
    assertDashToken(data.token);
    const { isSupabaseConfigured } = await import("@/server/supabase");
    return {
      supabase: isSupabaseConfigured(),
      uploads: isSupabaseConfigured(),
    };
  });
