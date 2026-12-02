import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import logoLight from "@/assets/logo-light.png";
import { BRAND } from "@/data/site";
import { loginDashboard } from "@/fn/auth";
import { setDashToken } from "@/lib/dash-auth";

export const Route = createFileRoute("/dashboard/login")({
  component: DashboardLogin,
});

function DashboardLogin() {
  const navigate = useNavigate();
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await loginDashboard({ data: { identity, password } });
      if (!res.ok) {
        setError(res.error || "Login failed");
        return;
      }
      setDashToken(res.token);
      void navigate({ to: "/dashboard" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[var(--bg)] px-4">
      <form
        onSubmit={onSubmit}
        className="panel relative w-full max-w-sm p-8 shadow-[0_20px_60px_rgba(12,26,58,0.08)]"
      >
        <div className="flex flex-col items-center text-center">
          <img src={logoLight} alt={BRAND} width={160} height={54} className="h-10 w-auto" />
          <p className="mono mt-5 text-[10px] tracking-[0.16em] text-[var(--blue)] uppercase">
            Staff access
          </p>
          <h1 className="display mt-2 text-2xl font-bold text-[var(--navy)]">Dashboard</h1>
          <p className="muted mt-2 text-sm leading-relaxed">
            Sign in with your admin username or email.
          </p>
        </div>
        <label className="mt-8 block text-[12px] tracking-wide text-[var(--navy)] uppercase">
          Username or email
          <input
            type="text"
            value={identity}
            onChange={(e) => setIdentity(e.target.value)}
            className="field mt-2"
            autoComplete="username"
            required
          />
        </label>
        <label className="mt-4 block text-[12px] tracking-wide text-[var(--navy)] uppercase">
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field mt-2"
            autoComplete="current-password"
            required
          />
        </label>
        {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
        <button type="submit" className="btn mt-6 w-full justify-center" disabled={busy}>
          {busy ? "Checking…" : "Sign in"}
        </button>
        <Link to="/" className="muted mt-5 block text-center text-xs hover:text-[var(--navy)]">
          ← Back to site
        </Link>
      </form>
    </div>
  );
}
