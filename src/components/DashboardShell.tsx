import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import logoLight from "@/assets/logo-light.png";
import { BRAND } from "@/data/site";
import { getDashboardAuth } from "@/fn/auth";
import { clearStoredDashToken, getStoredDashToken } from "@/lib/dash-auth";

const NAV = [
  { to: "/dashboard", label: "Overview" },
  { to: "/dashboard/products", label: "Products" },
  { to: "/dashboard/categories", label: "Categories" },
  { to: "/dashboard/orders", label: "Orders" },
  { to: "/dashboard/holds", label: "Holds" },
  { to: "/dashboard/calendar", label: "Calendar" },
  { to: "/dashboard/settings", label: "Settings" },
] as const;

export function DashboardShell({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const token = getStoredDashToken();
    if (!token) {
      void navigate({ to: "/dashboard/login" });
      return;
    }
    void getDashboardAuth({ data: { token } }).then((res) => {
      if (!res.authed) {
        clearStoredDashToken();
        void navigate({ to: "/dashboard/login" });
        return;
      }
      setChecked(true);
    });
  }, [navigate]);

  if (!checked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-sm text-[var(--muted)]">
        Checking session…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] print:bg-white">
      <header className="border-b border-[var(--line)] bg-white px-5 py-4 sm:px-8 print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/dashboard" className="flex items-center gap-3">
              <img src={logoLight} alt={BRAND} className="h-7 w-auto" />
            </Link>
            <span className="mono text-[var(--blue)] text-[10px] tracking-[0.16em] uppercase">
              Operations
            </span>
          </div>
          <nav className="flex flex-wrap items-center gap-2 sm:gap-5">
            {NAV.map((n) => {
              const active =
                n.to === "/dashboard"
                  ? pathname === "/dashboard" || pathname === "/dashboard/"
                  : pathname.startsWith(n.to);
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={`text-xs font-medium tracking-[0.08em] uppercase transition-colors ${
                    active
                      ? "border-b border-[var(--blue)] pb-0.5 text-[var(--blue)]"
                      : "text-[var(--muted)] hover:text-[var(--navy)]"
                  }`}
                >
                  {n.label}
                </Link>
              );
            })}
            <Link
              to="/"
              className="text-xs tracking-[0.08em] text-[var(--muted)] uppercase hover:text-[var(--navy)]"
            >
              View site
            </Link>
            <button
              type="button"
              onClick={() => {
                clearStoredDashToken();
                void navigate({ to: "/dashboard/login" });
              }}
              className="cursor-pointer border border-[var(--line)] px-3 py-1.5 text-xs tracking-[0.08em] text-[var(--muted)] uppercase hover:border-[var(--navy)] hover:text-[var(--navy)]"
            >
              Sign out
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 print:max-w-none print:p-0">
        {title ? (
          <h1 className="display mb-8 text-3xl font-bold text-[var(--navy)] print:hidden">
            {title}
          </h1>
        ) : null}
        {children}
      </main>
    </div>
  );
}
