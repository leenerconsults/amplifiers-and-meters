import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { getDashToken } from "@/lib/dash-auth";

export const Route = createFileRoute("/dashboard")({
  component: DashboardLayout,
});

function DashboardLayout() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isLogin = pathname === "/dashboard/login";
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    const token = getDashToken();
    setAuthed(Boolean(token));
    setReady(true);
    if (!token && !isLogin) {
      void navigate({ to: "/dashboard/login" });
    }
  }, [navigate, isLogin, pathname]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-sm text-[var(--muted)]">
        Loading…
      </div>
    );
  }

  if (isLogin) {
    return <Outlet />;
  }

  if (!authed) {
    return null;
  }

  return (
    <DashboardShell>
      <Outlet />
    </DashboardShell>
  );
}
