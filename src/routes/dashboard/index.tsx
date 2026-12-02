import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Package,
  Tags,
} from "lucide-react";
import { useEffect, useState } from "react";
import { BRAND } from "@/data/site";
import { getDashboardCatalog, getVitalSwapStatus } from "@/fn/catalog";
import type { CmsStore } from "@/lib/cms/types";
import { getDashToken } from "@/lib/dash-auth";

export const Route = createFileRoute("/dashboard/")({
  component: DashboardHome,
});

type Status = {
  configured: boolean;
  mode: string;
  cmsBackend?: "supabase" | "file";
  supabase?: boolean;
  resendConfigured?: boolean;
  turnstileConfigured?: boolean;
  bankConfigured?: boolean;
  whatsappConfigured?: boolean;
  usingDefaultAdmin?: boolean;
};

function DashboardHome() {
  const [store, setStore] = useState<CmsStore | null>(null);
  const [vs, setVs] = useState<Status | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = getDashToken();
    void (async () => {
      try {
        const [catalog, status] = await Promise.all([
          getDashboardCatalog({ data: { token } }),
          getVitalSwapStatus({ data: { token } }),
        ]);
        setStore(catalog);
        setVs(status);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load");
      }
    })();
  }, []);

  if (error) return <p className="text-sm text-[var(--danger)]">{error}</p>;
  if (!store) return <p className="muted text-sm">Loading catalog…</p>;

  const pending = store.orders.filter((o) => o.status === "pending").length;
  const paid = store.orders.filter((o) => o.status === "paid").length;
  const quotes = store.orders.filter((o) => o.type === "quote" || o.status === "quote").length;

  const cards = [
    {
      label: "Products",
      value: store.products.length,
      to: "/dashboard/products" as const,
      icon: Package,
      hint: "Active locker inventory",
    },
    {
      label: "Categories",
      value: store.categories.length,
      to: "/dashboard/categories" as const,
      icon: Tags,
      hint: "Equipment categories",
    },
    {
      label: "Orders & quotes",
      value: store.orders.length,
      to: "/dashboard/orders" as const,
      icon: ClipboardList,
      hint: `${pending} pending · ${paid} paid · ${quotes} quotes`,
    },
    {
      label: "Calendar holds",
      value: store.orders.filter((o) => o.status === "pending" || o.status === "paid").length,
      to: "/dashboard/calendar" as const,
      icon: CalendarDays,
      hint: "Pending + paid stock windows",
    },
  ];

  const vsLive = vs?.configured && vs.mode === "production";
  const vsSandbox = vs?.configured && vs.mode !== "production";

  return (
    <div className="space-y-8">
      <div className="max-w-2xl lg:hidden">
        <h2 className="display text-2xl font-bold text-[var(--navy)]">Overview</h2>
        <p className="muted mt-2 text-sm leading-relaxed">
          Catalog, bookings and payments for {BRAND}.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.to}
              className="panel group block p-5 transition-colors hover:border-[var(--blue)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
                  {c.label}
                </div>
                <Icon
                  className="size-4 text-[var(--muted)] transition-colors group-hover:text-[var(--navy)]"
                  strokeWidth={1.75}
                />
              </div>
              <div className="display mt-4 text-4xl font-bold text-[var(--navy)]">{c.value}</div>
              <p className="muted mt-2 text-xs leading-relaxed">{c.hint}</p>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-6">
          <div className="flex items-center gap-2">
            {vs?.supabase ? (
              <CheckCircle2 className="size-4 text-emerald-600" strokeWidth={1.75} />
            ) : (
              <AlertTriangle className="size-4 text-amber-600" strokeWidth={1.75} />
            )}
            <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
              CMS storage
            </div>
          </div>
          <p className="mt-3 text-sm font-semibold text-[var(--navy)]">
            {vs?.supabase
              ? "Supabase connected"
              : "Local / ephemeral storage. Set Supabase env vars for production"}
          </p>
          <p className="muted mt-2 text-sm leading-relaxed">
            Backend mode: <span className="font-medium text-[var(--navy)]">{vs?.cmsBackend || "…"}</span>.
            Schema + <code className="text-[var(--navy)]">product-images</code> bucket required for
            durable catalog and uploads.
          </p>
        </div>

        <div className="panel p-6">
          <div className="flex items-center gap-2">
            {vsLive ? (
              <CheckCircle2 className="size-4 text-emerald-600" strokeWidth={1.75} />
            ) : (
              <AlertTriangle className="size-4 text-amber-600" strokeWidth={1.75} />
            )}
            <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
              VitalSwap
            </div>
          </div>
          <p className="mt-3 text-sm font-semibold text-[var(--navy)]">
            {!vs?.configured
              ? "Not configured. Missing API key / User ID"
              : vsLive
                ? "Live keys · production mode"
                : `Keys loaded · mode: ${vs.mode} (sandbox API)`}
          </p>
          <p className="muted mt-2 text-sm leading-relaxed">
            {vsSandbox
              ? "Live merchant keys need VITALSWAP_MODE=production in production. Sandbox mode calls the test API."
              : "Checkout creates a server session, then opens the VitalSwap widget on /checkout."}
          </p>
        </div>

        <div className="panel p-6">
          <div className="flex items-center gap-2">
            {vs?.resendConfigured ? (
              <CheckCircle2 className="size-4 text-emerald-600" strokeWidth={1.75} />
            ) : (
              <AlertTriangle className="size-4 text-amber-600" strokeWidth={1.75} />
            )}
            <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
              Email &amp; bot protection
            </div>
          </div>
          <p className="mt-3 text-sm font-semibold text-[var(--navy)]">
            {vs?.resendConfigured ? "Resend configured" : "Email alerts paused (RESEND_API_KEY unset)"}
          </p>
          <p className="muted mt-2 text-sm leading-relaxed">
            Quotes and bookings still save to the dashboard. Turnstile CAPTCHA:{" "}
            <span className="font-medium text-[var(--navy)]">
              {vs?.turnstileConfigured ? "active" : "not set (honeypot active)"}
            </span>
            .
          </p>
        </div>

        <div className="panel p-6">
          <div className="flex items-center gap-2">
            {vs?.bankConfigured && !vs?.usingDefaultAdmin ? (
              <CheckCircle2 className="size-4 text-emerald-600" strokeWidth={1.75} />
            ) : (
              <AlertTriangle className="size-4 text-amber-600" strokeWidth={1.75} />
            )}
            <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
              Bank &amp; admin access
            </div>
          </div>
          <p className="mt-3 text-sm font-semibold text-[var(--navy)]">
            {vs?.bankConfigured
              ? "Bank transfer details loaded"
              : "Bank details showing TBC placeholder"}
          </p>
          <p className="muted mt-2 text-sm leading-relaxed">
            {vs?.usingDefaultAdmin
              ? "Admin password is still the local dev default (change-me). Override DASHBOARD_PASSWORD and DASHBOARD_SESSION_SECRET before going live."
              : "Custom admin password configured."}
          </p>
        </div>
      </div>
    </div>
  );
}
