import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BRAND } from "@/data/site";
import {
  createInternalHold,
  getDashboardCatalog,
  isInternalHold,
  listOrders,
  updateInternalHold,
  updateOrderStatus,
} from "@/fn/catalog";
import { todayYmd } from "@/lib/cms/availability";
import type { CmsOrder, CmsProduct } from "@/lib/cms/types";
import { getDashToken } from "@/lib/dash-auth";

export const Route = createFileRoute("/dashboard/holds")({
  component: HoldsPage,
});

type LineDraft = { productId: string; qty: number };

function emptyLine(): LineDraft {
  return { productId: "", qty: 1 };
}

function HoldsPage() {
  const [products, setProducts] = useState<CmsProduct[]>([]);
  const [holds, setHolds] = useState<CmsOrder[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [label, setLabel] = useState(`${BRAND} — internal use`);
  const [startDate, setStartDate] = useState(todayYmd());
  const [endDate, setEndDate] = useState(todayYmd());
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);

  const load = useCallback(async () => {
    const token = getDashToken();
    const [catalog, orders] = await Promise.all([
      getDashboardCatalog({ data: { token } }),
      listOrders({ data: { token } }),
    ]);
    setProducts(
      catalog.products.filter((p) => p.active).sort((a, b) => a.name.localeCompare(b.name)),
    );
    setHolds(orders.filter(isInternalHold).filter((o) => o.status !== "cancelled"));
  }, []);

  useEffect(() => {
    void load().catch((e) => setError(e instanceof Error ? e.message : "Load failed"));
  }, [load]);

  const activeHolds = useMemo(
    () => holds.filter((o) => o.status === "pending" || o.status === "paid"),
    [holds],
  );

  function resetForm() {
    setEditingId(null);
    setLabel(`${BRAND} — internal use`);
    setStartDate(todayYmd());
    setEndDate(todayYmd());
    setNote("");
    setLines([emptyLine()]);
  }

  function beginEdit(o: CmsOrder) {
    setEditingId(o.id);
    setLabel(o.customerName);
    setStartDate(o.startDate || todayYmd());
    setEndDate(o.endDate || o.startDate || todayYmd());
    setNote(o.shootNotes || "");
    setLines(
      o.items.length
        ? o.items.map((i) => ({ productId: i.productId, qty: i.qty }))
        : [emptyLine()],
    );
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setLine(index: number, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const token = getDashToken();
      const items = lines
        .filter((l) => l.productId)
        .map((l) => ({ productId: l.productId, qty: Math.max(1, l.qty) }));
      const payload = {
        token,
        label,
        startDate,
        endDate,
        ...(note.trim() ? { note: note.trim() } : {}),
        items,
      };
      if (editingId) {
        await updateInternalHold({ data: { ...payload, id: editingId } });
      } else {
        await createInternalHold({ data: payload });
      }
      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save hold");
    } finally {
      setBusy(false);
    }
  }

  async function release(id: string) {
    setBusyId(id);
    setError("");
    try {
      const token = getDashToken();
      await updateOrderStatus({ data: { token, id, status: "cancelled" } });
      if (editingId === id) resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not release hold");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="display text-3xl font-bold text-[var(--navy)]">Internal holds</h2>
        <p className="muted mt-2 max-w-xl text-sm leading-relaxed">
          Reserve gear for your own crew, show, or bench maintenance. Edit a hold anytime to change
          dates, quantity, or gear. Release when you are done.
        </p>
      </div>

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

      <form onSubmit={onSubmit} className="panel space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
            {editingId ? "Edit hold" : "New hold"}
          </div>
          {editingId ? (
            <button
              type="button"
              className="muted text-xs hover:text-[var(--navy)]"
              onClick={resetForm}
            >
              Cancel edit
            </button>
          ) : null}
        </div>

        <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
          Label
          <input
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
            placeholder="e.g. Conference crew — Victoria Island"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
            Start
            <input
              type="date"
              required
              value={startDate}
              min={todayYmd()}
              onChange={(e) => {
                const v = e.target.value;
                setStartDate(v);
                if (endDate < v) setEndDate(v);
              }}
              className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
            />
          </label>
          <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
            End
            <input
              type="date"
              required
              value={endDate}
              min={startDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
            />
          </label>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] tracking-wide text-[var(--navy)] uppercase">Gear</span>
            <button
              type="button"
              className="muted text-xs hover:text-[var(--navy)]"
              onClick={() => setLines((prev) => [...prev, emptyLine()])}
            >
              + Add line
            </button>
          </div>
          {lines.map((line, index) => (
            <div key={index} className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <select
                required
                value={line.productId}
                onChange={(e) => setLine(index, { productId: e.target.value })}
                className="min-w-0 flex-1 border border-[var(--line)] bg-white px-3 py-2.5 text-sm text-[var(--navy)]"
              >
                <option value="">Select product…</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · stock {p.quantity}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={line.qty}
                onChange={(e) => setLine(index, { qty: Math.max(1, Number(e.target.value) || 1) })}
                className="w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm text-[var(--navy)] sm:w-24"
                aria-label="Quantity"
              />
              {lines.length > 1 ? (
                <button
                  type="button"
                  className="text-xs text-[var(--danger)]"
                  onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
                >
                  Remove
                </button>
              ) : null}
            </div>
          ))}
        </div>

        <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
          Note (optional)
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
            placeholder="Why this kit is reserved…"
          />
        </label>

        <button type="submit" className="btn" disabled={busy}>
          {busy ? "Saving…" : editingId ? "Save changes" : "Hold gear"}
        </button>
      </form>

      <div className="space-y-4">
        <h3 className="display text-xl font-bold text-[var(--navy)]">Active holds</h3>
        {!activeHolds.length ? (
          <p className="muted text-sm">No active internal holds.</p>
        ) : (
          <ul className="space-y-3">
            {activeHolds.map((o) => (
              <li key={o.id} className="panel p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="mono text-[10px] tracking-wider text-[var(--blue)] uppercase">
                      Holding stock · {o.status}
                      {editingId === o.id ? " · editing" : ""}
                    </div>
                    <h4 className="mt-1 font-semibold text-[var(--navy)]">{o.customerName}</h4>
                    <p className="muted mt-1 text-xs">
                      {o.startDate} → {o.endDate}
                    </p>
                    {o.shootNotes ? (
                      <p className="muted mt-2 text-xs leading-relaxed">{o.shootNotes}</p>
                    ) : null}
                    <ul className="muted mt-3 space-y-1 text-xs">
                      {o.items.map((item, i) => (
                        <li key={`${o.id}-${i}`}>
                          {item.qty}× {item.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-ghost px-3 py-2 text-xs"
                      onClick={() => beginEdit(o)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost px-3 py-2 text-xs"
                      disabled={busyId === o.id}
                      onClick={() => void release(o.id)}
                    >
                      {busyId === o.id ? "…" : "Release"}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="muted text-xs">
          Holds also appear on{" "}
          <Link to="/dashboard/calendar" className="text-[var(--blue)] underline-offset-2 hover:underline">
            Calendar
          </Link>{" "}
          and under Orders as paid ₦0 bookings.
        </p>
      </div>
    </div>
  );
}
