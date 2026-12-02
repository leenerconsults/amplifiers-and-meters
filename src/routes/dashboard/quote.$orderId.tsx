import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { QuoteProforma } from "@/components/QuoteProforma";
import { formatDayRate } from "@/data/site";
import { getDashboardOrder, saveQuotePricing } from "@/fn/catalog";
import type { CmsOrder, CmsProduct } from "@/lib/cms/types";
import { getDashToken } from "@/lib/dash-auth";
import {
  defaultDaysForOrder,
  HANDOFF_OPTIONS,
  isQuoteDraft,
  lineTotalNgn,
  quoteTotalNgn,
} from "@/lib/quote-doc";

export const Route = createFileRoute("/dashboard/quote/$orderId")({
  component: QuoteBuilderPage,
});

type LineDraft = {
  productId: string;
  name: string;
  qty: number;
  dayRate: number;
  days: number;
  suggestedRate?: number;
};

function QuoteBuilderPage() {
  const { orderId } = Route.useParams();
  const [order, setOrder] = useState<CmsOrder | null>(null);
  const [products, setProducts] = useState<CmsProduct[]>([]);
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [location, setLocation] = useState("");
  const [pickupOrDelivery, setPickupOrDelivery] = useState("TBC");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [studioNote, setStudioNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedFlash, setSavedFlash] = useState<"draft" | "final" | null>(null);

  const load = useCallback(async () => {
    const token = getDashToken();
    const res = await getDashboardOrder({ data: { token, id: orderId } });
    setOrder(res.order);
    setProducts(res.products.sort((a, b) => a.name.localeCompare(b.name)));
    const days = defaultDaysForOrder(res.order);
    setCustomerName(res.order.customerName);
    setCustomerEmail(res.order.customerEmail);
    setCustomerPhone(res.order.customerPhone);
    setLocation(res.order.location || "");
    setPickupOrDelivery(
      res.order.pickupOrDelivery === "Draft" || !res.order.pickupOrDelivery
        ? "TBC"
        : res.order.pickupOrDelivery,
    );
    setStartDate(res.order.startDate || "");
    setEndDate(res.order.endDate || "");
    setStudioNote(res.order.budgetNote || "");

    if (
      res.order.items.length &&
      res.order.items.some((i) => i.dayRate > 0 || i.productId !== "custom")
    ) {
      setLines(
        res.order.items.map((i) => {
          const catalog = res.products.find((p) => p.id === i.productId);
          return {
            productId: i.productId,
            name: i.name,
            qty: i.qty,
            dayRate: i.dayRate,
            days: i.days || days,
            ...(catalog ? { suggestedRate: catalog.dayRate } : {}),
          };
        }),
      );
    } else if (res.order.items.length === 1 && res.order.items[0]?.productId === "custom") {
      setLines([
        {
          productId: "custom",
          name: res.order.items[0].name,
          qty: 1,
          dayRate: 0,
          days,
        },
      ]);
    } else {
      setLines([{ productId: "", name: "", qty: 1, dayRate: 0, days }]);
    }
  }, [orderId]);

  useEffect(() => {
    void load().catch((e) => setError(e instanceof Error ? e.message : "Load failed"));
  }, [load]);

  const total = useMemo(
    () => quoteTotalNgn(lines.map((l) => ({ ...l, productId: l.productId || "custom" }))),
    [lines],
  );

  const previewOrder: CmsOrder | null = order
    ? {
        ...order,
        customerName: customerName.trim() || order.customerName,
        customerEmail: customerEmail.trim() || order.customerEmail,
        customerPhone: customerPhone.trim() || order.customerPhone,
        location: location.trim() || order.location,
        pickupOrDelivery: pickupOrDelivery.trim() || order.pickupOrDelivery,
        startDate: startDate || order.startDate,
        endDate: endDate || order.endDate,
        shootDates: startDate && endDate ? `${startDate} → ${endDate}` : order.shootDates,
        budgetNote: studioNote.trim() || order.budgetNote,
        items: lines
          .filter((l) => l.name.trim())
          .map((l) => ({
            productId: l.productId || "custom",
            name: l.name.trim(),
            qty: Math.max(1, l.qty),
            dayRate: Math.max(0, l.dayRate),
            days: Math.max(1, l.days),
          })),
        totalNgn: total,
      }
    : null;

  function setLine(index: number, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function addFromCatalog(productId: string) {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    const days = lines[0]?.days || defaultDaysForOrder(order!);
    setLines((prev) => [
      ...prev.filter((l) => l.name.trim() || l.productId),
      {
        productId: p.id,
        name: p.name,
        qty: 1,
        dayRate: p.dayRate,
        days,
        suggestedRate: p.dayRate,
      },
    ]);
  }

  async function onSave(asDraft: boolean) {
    if (!order) return;
    setBusy(true);
    setError("");
    setSavedFlash(null);
    try {
      const token = getDashToken();
      const items = lines
        .filter((l) => l.name.trim())
        .map((l) => ({
          productId: l.productId || "custom",
          name: l.name.trim(),
          qty: Math.max(1, l.qty),
          dayRate: Math.max(0, Math.floor(l.dayRate)),
          days: Math.max(1, l.days),
        }));
      const saved = await saveQuotePricing({
        data: {
          token,
          id: order.id,
          draft: asDraft,
          customerName,
          customerEmail,
          customerPhone,
          location,
          pickupOrDelivery,
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
          studioNote,
          items,
        },
      });
      setOrder(saved);
      setSavedFlash(asDraft ? "draft" : "final");
      window.setTimeout(() => setSavedFlash(null), 2200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save quote");
    } finally {
      setBusy(false);
    }
  }

  function onPrint() {
    window.print();
  }

  if (!order && !error) {
    return <p className="muted text-sm">Loading quote…</p>;
  }

  if (!order) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-[var(--danger)]">{error || "Quote not found"}</p>
        <Link to="/dashboard/orders" className="btn btn-ghost inline-flex px-3 py-2 text-xs">
          Back to orders
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <Link
            to="/dashboard/orders"
            className="muted text-xs underline-offset-2 hover:text-[var(--navy)] hover:underline"
          >
            ← Orders
          </Link>
          <h2 className="display mt-2 text-3xl font-bold text-[var(--navy)]">Build quote</h2>
          <p className="muted mt-2 max-w-xl text-sm leading-relaxed">
            Add lines and edit rates (catalog rate is only a suggestion). Use{" "}
            <span className="font-medium text-[var(--navy)]">Save draft</span> anytime — finish
            pricing later, then{" "}
            <span className="font-medium text-[var(--navy)]">Save quote</span> and Print / PDF to
            send.
          </p>
          {isQuoteDraft(order) ? (
            <p className="mono mt-2 text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
              Draft · not ready to send
            </p>
          ) : (
            <p className="mono muted mt-2 text-[10px] tracking-[0.14em] uppercase">
              Ready · priced quote saved
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-ghost px-3 py-2 text-xs"
            disabled={busy}
            onClick={() => void onSave(true)}
          >
            {busy ? "Saving…" : savedFlash === "draft" ? "Draft saved" : "Save draft"}
          </button>
          <button
            type="button"
            className="btn btn-ghost px-3 py-2 text-xs"
            disabled={busy}
            onClick={() => void onSave(false)}
          >
            {busy ? "Saving…" : savedFlash === "final" ? "Saved" : "Save quote"}
          </button>
          <button type="button" className="btn px-3 py-2 text-xs" onClick={onPrint}>
            Print / PDF
          </button>
        </div>
      </div>

      {error ? <p className="text-sm text-[var(--danger)] print:hidden">{error}</p> : null}

      <div className="grid gap-8 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="panel space-y-5 p-5 sm:p-6 print:hidden">
          <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
            Price this request · {order.id}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase sm:col-span-2">
              Customer name
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
              />
            </label>
            <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
              Email
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
              />
            </label>
            <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
              Phone
              <input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
              />
            </label>
            <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase sm:col-span-2">
              Venue / production location
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
              />
            </label>
            <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase sm:col-span-2">
              Handoff
              <select
                value={pickupOrDelivery}
                onChange={(e) => setPickupOrDelivery(e.target.value)}
                className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
              >
                {HANDOFF_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
                {!HANDOFF_OPTIONS.includes(pickupOrDelivery as (typeof HANDOFF_OPTIONS)[number]) &&
                pickupOrDelivery ? (
                  <option value={pickupOrDelivery}>{pickupOrDelivery}</option>
                ) : null}
              </select>
            </label>
          </div>

          {order.shootNotes && order.shootNotes !== "Created in dashboard" ? (
            <p className="muted text-xs leading-relaxed">Customer notes: {order.shootNotes}</p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
              From
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
              />
            </label>
            <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
              To
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
              />
            </label>
          </div>

          <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
            Add from catalog
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  addFromCatalog(e.target.value);
                  e.target.value = "";
                }
              }}
              className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
            >
              <option value="">Select gear to add…</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · suggest {formatDayRate(p.dayRate)}/day
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] tracking-wide text-[var(--navy)] uppercase">
                Line items
              </span>
              <button
                type="button"
                className="muted text-xs hover:text-[var(--navy)]"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    {
                      productId: "custom",
                      name: "",
                      qty: 1,
                      dayRate: 0,
                      days: prev[0]?.days || 1,
                    },
                  ])
                }
              >
                + Custom line
              </button>
            </div>

            {lines.map((line, index) => (
              <div key={index} className="space-y-3 border border-[var(--line)] bg-white p-3">
                <input
                  value={line.name}
                  onChange={(e) => setLine(index, { name: e.target.value })}
                  placeholder="Item name"
                  className="w-full border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--navy)]"
                />
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[10px] tracking-wide text-[var(--navy)] uppercase">
                    Qty
                    <input
                      type="number"
                      min={1}
                      value={line.qty}
                      onChange={(e) =>
                        setLine(index, { qty: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="mt-1 w-full border border-[var(--line)] bg-[var(--bg)] px-2 py-2 text-sm normal-case"
                    />
                  </label>
                  <label className="text-[10px] tracking-wide text-[var(--navy)] uppercase">
                    Days
                    <input
                      type="number"
                      min={1}
                      value={line.days}
                      onChange={(e) =>
                        setLine(index, { days: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="mt-1 w-full border border-[var(--line)] bg-[var(--bg)] px-2 py-2 text-sm normal-case"
                    />
                  </label>
                  <label className="text-[10px] tracking-wide text-[var(--navy)] uppercase">
                    Rate / day
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={line.dayRate}
                      onChange={(e) =>
                        setLine(index, { dayRate: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="mt-1 w-full border border-[var(--line)] bg-[var(--bg)] px-2 py-2 text-sm normal-case"
                    />
                  </label>
                </div>
                <div className="muted flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span>
                    {typeof line.suggestedRate === "number" ? (
                      <>
                        Catalog suggests {formatDayRate(line.suggestedRate)}/day
                        {line.dayRate !== line.suggestedRate ? " · you overrode this" : ""}
                      </>
                    ) : (
                      "Custom line — set your price"
                    )}
                  </span>
                  <span className="mono font-medium text-[var(--navy)]">
                    {formatDayRate(lineTotalNgn({ ...line, productId: line.productId || "custom" }))}
                  </span>
                </div>
                {lines.length > 1 ? (
                  <button
                    type="button"
                    className="text-xs text-[var(--danger)]"
                    onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
                  >
                    Remove line
                  </button>
                ) : null}
              </div>
            ))}
          </div>

          <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
            Note on quote (optional)
            <textarea
              value={studioNote}
              onChange={(e) => setStudioNote(e.target.value)}
              rows={2}
              className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
              placeholder="e.g. Package rate for multi-day show…"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
            <p className="mono text-sm text-[var(--navy)]">
              Total <span className="text-lg font-semibold text-[var(--blue)]">{formatDayRate(total)}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-ghost px-3 py-2 text-xs"
                disabled={busy}
                onClick={() => void onSave(true)}
              >
                {busy ? "Saving…" : "Save draft"}
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => void onSave(false)}
              >
                {busy ? "Saving…" : "Save quote"}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <p className="mono muted text-[10px] tracking-[0.14em] uppercase print:hidden">
            Preview · Print / PDF uses this layout
          </p>
          <div className="overflow-hidden border border-[var(--line)] bg-white p-6 sm:p-8 print:border-0 print:p-0">
            {previewOrder && previewOrder.items.length ? (
              <QuoteProforma order={previewOrder} />
            ) : (
              <p className="text-sm text-neutral-500">Add priced lines to preview the quote.</p>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .quote-proforma, .quote-proforma * { visibility: visible !important; }
          .quote-proforma {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 12mm;
          }
        }
      `}</style>
    </div>
  );
}
