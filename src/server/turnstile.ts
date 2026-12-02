export function turnstileSiteKey(): string | null {
  const k =
    process.env["TURNSTILE_SITE_KEY"]?.trim() ||
    process.env["VITE_TURNSTILE_SITE_KEY"]?.trim();
  return k || null;
}

export function turnstileSecretKey(): string | null {
  const s = process.env["TURNSTILE_SECRET_KEY"]?.trim();
  return s || null;
}

export function turnstileEnabled(): boolean {
  return Boolean(turnstileSiteKey() && turnstileSecretKey());
}

export async function verifyTurnstileToken(
  token?: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const secret = turnstileSecretKey();
  const site = turnstileSiteKey();
  if (!secret || !site) return { ok: true };

  const trimmed = token?.trim();
  if (!trimmed) {
    return { ok: false, reason: "Please complete the human verification check." };
  }

  const body = new URLSearchParams({ secret, response: trimmed });
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const data = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    "error-codes"?: string[];
  };

  if (!res.ok || !data.success) {
    console.warn("[turnstile] verify failed:", data["error-codes"] || res.status);
    return { ok: false, reason: "Verification expired or failed. Please try the check again." };
  }

  return { ok: true };
}
