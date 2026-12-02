import { createServerFn } from "@tanstack/react-start";

function dashUsername() {
  return (process.env["DASHBOARD_USERNAME"] || "Super Admin").trim();
}

function dashEmail() {
  return (process.env["DASHBOARD_EMAIL"] || "").trim().toLowerCase();
}

function dashPassword() {
  return process.env["DASHBOARD_PASSWORD"] || "change-me";
}

function expectedToken() {
  const explicit = process.env["DASHBOARD_TOKEN"]?.trim();
  if (explicit) return explicit;
  const secret = process.env["DASHBOARD_SESSION_SECRET"] || "am-dev-secret";
  const password = dashPassword();
  const user = dashUsername();
  return `ok:${user}:${password.length}:${secret.slice(0, 16)}`;
}

function identityMatches(identity: string) {
  const raw = identity.trim();
  if (!raw) return false;
  const lower = raw.toLowerCase();
  if (lower === dashUsername().toLowerCase()) return true;
  const email = dashEmail();
  if (email && lower === email) return true;
  return false;
}

export function assertDashToken(token: string | undefined | null) {
  if (!token || token !== expectedToken()) {
    throw new Error("Unauthorized");
  }
}

export const getDashboardAuth = createServerFn({ method: "POST" })
  .validator((data: { token?: string }) => data)
  .handler(async ({ data }) => {
    return { authed: Boolean(data.token && data.token === expectedToken()) };
  });

export const loginDashboard = createServerFn({ method: "POST" })
  .validator((data: { identity: string; password: string }) => data)
  .handler(async ({ data }) => {
    if (!identityMatches(data.identity) || data.password !== dashPassword()) {
      return { ok: false as const, error: "Wrong username or password" };
    }
    return { ok: true as const, token: expectedToken() };
  });
