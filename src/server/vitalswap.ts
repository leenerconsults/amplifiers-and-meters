/**
 * VitalSwap Checkout helpers.
 * Docs: https://vitalswap.gitbook.io/vitalswap-api
 */

export type VitalSwapSessionInput = {
  email: string;
  firstName: string;
  lastName: string;
  amountNgn: number;
  productName: string;
  productDescription: string;
  meta: string;
};

export type VitalSwapSessionResult = {
  sessionId: string;
  isOtp: boolean;
  amount: string;
  raw: unknown;
};

function baseUrl() {
  const mode = (process.env["VITALSWAP_MODE"] || "sandbox").toLowerCase();
  return mode === "production"
    ? "https://vitalswap.com/one/api_v2"
    : "https://vitalswap.com/test/api_v2";
}

export function vitalswapConfigured() {
  return Boolean(process.env["VITALSWAP_API_KEY"] && process.env["VITALSWAP_USER_ID"]);
}

export async function createVitalSwapSession(
  input: VitalSwapSessionInput,
): Promise<VitalSwapSessionResult> {
  const apiKey = process.env["VITALSWAP_API_KEY"];
  if (!apiKey) throw new Error("VITALSWAP_API_KEY is not set");

  const params = new URLSearchParams({
    user_identifier: input.email,
    transaction_type: "checkout",
    transaction_amount: String(Math.round(input.amountNgn)),
    currency_iso: "NGN",
    first_name: input.firstName,
    last_name: input.lastName,
    product_name: input.productName,
    product_description: input.productDescription,
    meta: input.meta,
  });

  const url = `${baseUrl()}/vapiex/session?${params.toString()}`;
  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
  });

  const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const message = raw["message"];
    throw new Error(
      typeof message === "string" ? message : `VitalSwap session failed (${res.status})`,
    );
  }

  const sessionId = String(raw["session_id"] ?? raw["sessionId"] ?? "");
  if (!sessionId) throw new Error("VitalSwap response missing session_id");

  return {
    sessionId,
    isOtp: Boolean(raw["isOtpSent"] ?? raw["isOtp"] ?? raw["is_otp"]),
    amount: String(raw["amount"] ?? input.amountNgn),
    raw,
  };
}

export function vitalswapClientEnv() {
  return (process.env["VITALSWAP_MODE"] || "sandbox").toLowerCase() === "production"
    ? "production"
    : "sandbox";
}
