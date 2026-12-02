import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BRAND, formatDayRate, WHATSAPP_URL } from "@/data/site";
import { createBlankQuote, isInternalHold, listOrders, updateOrderStatus } from "@/fn/catalog";
import type { CmsOrder } from "@/lib/cms/types";
import { getDashToken } from "@/lib/dash-auth";
import { isQuoteDraft } from "@/lib/quote-doc";

export const Route = createFileRoute("/dashboard/orders")({
  component: OrdersPage,
});

type Filter = "all" | "quote" | "pending" | "paid" | "hold" | "cancelled";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "quote", label: "Quotes" },
  { id: "pending", label: "Pending" },
  { id: "paid", label: "Paid" },
  { id: "hold", label: "Internal holds" },
  { id: "cancelled", label: "Cancelled" },
];

function OrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<CmsOrder[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showNewQuote, setShowNewQuote] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newQuote, setNewQuote] = useState({
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    location: "",
  });

  const load = useCallback(async () => {
    const token = getDashToken();
    setOrders(await listOrders({ data: { token } }));
  }, []);

  useEffect(() => {
    void load().catch((e) => setError(e instanceof Error ? e.message : "Load failed"));
  }, [load]);

  async function onCreateQuote(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError("");
    try {
      const token = getDashToken();
      const order = await createBlankQuote({
        data: {
          token,
          customerName: newQuote.customerName,
          customerEmail: newQuote.customerEmail,
          customerPhone: newQuote.customerPhone,
          ...(newQuote.location.trim() ? { location: newQuote.location.trim() } : {}),
        },
      });
      setShowNewQuote(false);
      setNewQuote({ customerName: "", customerEmail: "", customerPhone: "", location: "" });
      await navigate({ to: "/dashboard/quote/$orderId", params: { orderId: order.id } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create quote");
    } finally {
      setCreating(false);
    }
  }

  const visible = useMemo(() => {
    if (!orders) return [];
    if (filter === "all") return orders;
    if (filter === "quote") return orders.filter((o) => o.type === "quote" || o.status === "quote");
    if (filter === "hold") return orders.filter(isInternalHold);
    return orders.filter((o) => o.status === filter && !isInternalHold(o));
  }, [orders, filter]);

  const counts = useMemo(() => {
    const list = orders || [];
    return {
      all: list.length,
      quote: list.filter((o) => o.type === "quote" || o.status === "quote").length,
      pending: list.filter((o) => o.status === "pending" && !isInternalHold(o)).length,
      paid: list.filter((o) => o.status === "paid" && !isInternalHold(o)).length,
      hold: list.filter(isInternalHold).length,
      cancelled: list.filter((o) => o.status === "cancelled").length,
    };
  }, [orders]);

  async function setStatus(id: string, status: CmsOrder["status"]) {
    setBusyId(id);
    setError("");
    try {
      const token = getDashToken();
      await updateOrderStatus({ data: { token, id, status } });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update status");
    } finally {
      setBusyId(null);
    }
  }

  if (!orders && !error) return <p className="muted text-sm">Loading…</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="display text-3xl font-bold text-[var(--navy)]">Orders &amp; quotes</h2>
          <p className="muted mt-2 max-w-xl text-sm leading-relaxed">
            Website quotes and checkouts land here. For WhatsApp or walk-in asks, create a quote
            yourself, price it, then print / PDF. Pending and paid hold stock on the calendar.
          </p>
        </div>
        <button
          type="button"
          className="btn px-3 py-2 text-xs"
          onClick={() => setShowNewQuote((v) => !v)}
        >
          {showNewQuote ? "Cancel" : "New quote / invoice"}
        </button>
      </div>

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

      {showNewQuote ? (
        <form onSubmit={(e) => void onCreateQuote(e)} className="panel space-y-4 p-5">
          <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
            New quote · opens the builder
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase sm:col-span-2">
              Customer name
              <input
                required
                value={newQuote.customerName}
                onChange={(e) => setNewQuote((f) => ({ ...f, customerName: e.target.value }))}
                className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
              />
            </label>
            <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
              Email
              <input
                required
                type="email"
                value={newQuote.customerEmail}
                onChange={(e) => setNewQuote((f) => ({ ...f, customerEmail: e.target.value }))}
                className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
              />
            </label>
            <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
              Phone / WhatsApp
              <input
                required
                value={newQuote.customerPhone}
                onChange={(e) => setNewQuote((f) => ({ ...f, customerPhone: e.target.value }))}
                className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
              />
            </label>
            <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase sm:col-span-2">
              Venue / production location (optional)
              <input
                value={newQuote.location}
                onChange={(e) => setNewQuote((f) => ({ ...f, location: e.target.value }))}
                className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm normal-case tracking-normal"
                placeholder="Venue, city…"
              />
            </label>
          </div>
          <button type="submit" className="btn" disabled={creating}>
            {creating ? "Creating…" : "Create & build quote"}
          </button>
        </form>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`btn btn-ghost px-3 py-2 text-[11px] ${
              filter === f.id ? "border-[var(--blue)] text-[var(--blue)]" : ""
            }`}
          >
            {f.label}
            <span className="muted ml-1.5">{counts[f.id]}</span>
          </button>
        ))}
      </div>

      {!orders || orders.length === 0 ? (
        <div className="panel p-8 text-sm">
          <p className="font-semibold text-[var(--navy)]">No submissions yet.</p>
          <p className="muted mt-2 leading-relaxed">
            Use <span className="font-medium text-[var(--navy)]">New quote / invoice</span> for
            walk-ins, or test the public{" "}
            <a href="/quote" className="text-[var(--blue)] underline">
              /quote
            </a>{" "}
            form.
          </p>
        </div>
      ) : visible.length === 0 ? (
        <p className="muted text-sm">Nothing in this filter.</p>
      ) : (
        <ul className="space-y-4">
          {visible.map((o) => (
            <li key={o.id} className="panel p-5 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="mono text-[10px] tracking-wider uppercase">
                    <span className="text-[var(--blue)]">
                      {isInternalHold(o)
                        ? "internal hold"
                        : isQuoteDraft(o)
                          ? "quote · draft"
                          : o.type}{" "}
                      · {o.status}
                    </span>
                    <span className="muted">
                      {isInternalHold(o)
                        ? " · internal"
                        : o.emailSent
                          ? " · emailed"
                          : " · saved only"}
                    </span>
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-[var(--navy)]">
                    {o.customerName}
                  </h3>
                  <a href={`mailto:${o.customerEmail}`} className="muted hover:text-[var(--navy)]">
                    {o.customerEmail}
                  </a>
                  <p className="muted mt-1">{o.customerPhone}</p>
                  <p className="mono muted mt-1 text-[10px]">{o.id}</p>
                </div>
                <div className="text-right">
                  {o.totalNgn > 0 ? (
                    <div className="mono text-lg font-semibold text-[var(--navy)]">
                      {formatDayRate(o.totalNgn)}
                    </div>
                  ) : (
                    <div className="muted text-xs tracking-wide uppercase">Quote</div>
                  )}
                  <div className="muted text-xs">{new Date(o.createdAt).toLocaleString()}</div>
                </div>
              </div>

              <dl className="muted mt-4 grid gap-1 text-xs sm:grid-cols-2">
                {o.startDate && o.endDate ? (
                  <div>
                    <span className="font-medium text-[var(--navy)]">Rental:</span> {o.startDate} →{" "}
                    {o.endDate}
                  </div>
                ) : o.shootDates ? (
                  <div>
                    <span className="font-medium text-[var(--navy)]">Dates:</span> {o.shootDates}
                  </div>
                ) : null}
                {o.location ? (
                  <div>
                    <span className="font-medium text-[var(--navy)]">Venue / location:</span>{" "}
                    {o.location}
                  </div>
                ) : null}
                {o.pickupOrDelivery ? (
                  <div>
                    <span className="font-medium text-[var(--navy)]">Handoff:</span>{" "}
                    {o.pickupOrDelivery}
                  </div>
                ) : null}
                {o.budgetNote ? (
                  <div className="sm:col-span-2">
                    <span className="font-medium text-[var(--navy)]">Budget / notes:</span>{" "}
                    {o.budgetNote}
                  </div>
                ) : null}
                {holdsStock(o) ? (
                  <div className="font-medium text-[var(--blue)] sm:col-span-2">
                    Holding stock on calendar for this rental window.
                  </div>
                ) : null}
              </dl>

              <ul className="muted mt-4 space-y-1 text-xs">
                {o.items.map((item, i) => (
                  <li key={i}>
                    {item.productId === "custom"
                      ? item.name
                      : `${item.qty}× ${item.name} · ${item.days} day(s) · ${formatDayRate(item.dayRate)}/day`}
                  </li>
                ))}
              </ul>
              {o.shootNotes ? <p className="mt-3 text-sm text-[var(--navy)]">{o.shootNotes}</p> : null}

              <div className="mt-4 flex flex-wrap gap-2">
                {o.type === "quote" || o.status === "quote" ? (
                  <Link
                    to="/dashboard/quote/$orderId"
                    params={{ orderId: o.id }}
                    className="btn px-3 py-2 text-[11px]"
                  >
                    {isQuoteDraft(o) ? "Continue draft" : "Edit / print quote"}
                  </Link>
                ) : null}
                <a
                  href={`mailto:${o.customerEmail}?subject=${encodeURIComponent(`${BRAND} re ${o.id}`)}`}
                  className="btn btn-ghost px-3 py-2 text-[11px]"
                >
                  Reply by email
                </a>
                <a
                  href={whatsAppForOrder(o)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-ghost px-3 py-2 text-[11px]"
                >
                  WhatsApp customer
                </a>
                {(["pending", "paid", "cancelled", "quote"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={busyId === o.id || o.status === s}
                    className={`btn btn-ghost px-3 py-2 text-[11px] ${
                      o.status === s ? "border-[var(--blue)] text-[var(--blue)]" : ""
                    }`}
                    onClick={() => void setStatus(o.id, s)}
                  >
                    {o.status === s ? `Status: ${s}` : `Mark ${s}`}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="muted text-xs leading-relaxed">
        Tip: after a paid rental, use Mark cancelled only if you need to free stock. Refunds stay
        manual in VitalSwap / bank.{" "}
        <a href={WHATSAPP_URL} className="text-[var(--blue)]" target="_blank" rel="noopener noreferrer">
          {BRAND} WhatsApp
        </a>
      </p>
    </div>
  );
}

function holdsStock(o: CmsOrder) {
  return o.status === "pending" || o.status === "paid";
}

function whatsAppForOrder(o: CmsOrder) {
  const digits = o.customerPhone.replace(/\D/g, "");
  const phone =
    digits.length >= 10
      ? digits.startsWith("0")
        ? `234${digits.slice(1)}`
        : digits.startsWith("234")
          ? digits
          : digits
      : "";
  const text = encodeURIComponent(
    `Hi ${o.customerName}, this is ${BRAND} about your ${o.type} ${o.id}.`,
  );
  if (!phone) return WHATSAPP_URL;
  return `https://wa.me/${phone}?text=${text}`;
}
