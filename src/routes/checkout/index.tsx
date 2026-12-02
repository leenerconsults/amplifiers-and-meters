import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AvailabilityMiniCalendar } from "@/components/AvailabilityMiniCalendar";
import { AvailabilityRecovery } from "@/components/AvailabilityRecovery";
import { Layout } from "@/components/Layout";
import { TurnstileField } from "@/components/TurnstileField";
import { BRAND, formatDayRate } from "@/data/site";
import { getPaymentConfig, markOrderPaid, startCheckoutPayment } from "@/fn/checkout";
import { useCart } from "@/lib/cart";
import { useKitAvailability } from "@/lib/use-kit-availability";
import { openVitalSwapCheckout } from "@/lib/vitalswap-client";

export const Route = createFileRoute("/checkout/")({
  head: () => ({
    meta: [{ title: "Checkout - Amplifiers & Meters" }],
  }),
  component: CheckoutPage,
});

const fieldClass =
  "mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm text-[var(--navy)]";
const selectClass = `${fieldClass} pr-9`;

function CheckoutPage() {
  const navigate = useNavigate();
  const {
    items,
    subtotalNgn,
    discountNgn,
    totalNgn,
    bundle,
    clear,
    startDate,
    endDate,
    rentalDays,
    setDates,
    removeItem,
    reconcileStockCaps,
    applyAvailabilityFixes,
  } = useCart();
  const [payReady, setPayReady] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileOn, setTurnstileOn] = useState(false);
  const datesRef = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState({
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    location: "",
    pickupOrDelivery: `Pickup with ${BRAND} technician`,
    shootNotes: "",
    policyAccepted: false,
  });

  const checkItems = useMemo(
    () => items.map((i) => ({ productId: i.productId, name: i.name, qty: i.qty })),
    [items],
  );
  const calendarItems = useMemo(
    () => items.map((i) => ({ productId: i.productId, qty: i.qty })),
    [items],
  );

  const { ok, lines, dayCount, error: availError } = useKitAvailability(
    checkItems,
    startDate,
    endDate,
  );

  useEffect(() => {
    if (!lines.length) return;
    reconcileStockCaps(lines.map((l) => ({ productId: l.productId, stock: l.stock })));
  }, [lines, reconcileStockCaps]);

  useEffect(() => {
    void getPaymentConfig()
      .then((c) => setPayReady(c.configured))
      .catch(() => setPayReady(false));
  }, []);

  function clampAll() {
    applyAvailabilityFixes(lines);
  }

  async function onPay(e: React.FormEvent) {
    e.preventDefault();
    if (!items.length || ok === false) return;
    setBusy(true);
    setError("");
    try {
      if (turnstileOn && !turnstileToken) {
        throw new Error("Please complete the human check before paying.");
      }
      const callbackUrl = `${window.location.origin}/checkout/success`;
      const res = await startCheckoutPayment({
        data: {
          customerName: form.customerName,
          customerEmail: form.customerEmail,
          customerPhone: form.customerPhone,
          startDate,
          endDate,
          location: form.location,
          pickupOrDelivery: form.pickupOrDelivery,
          policyAccepted: form.policyAccepted,
          totalNgn,
          callbackUrl,
          items: items.map((i) => ({
            productId: i.productId,
            name: i.name,
            qty: i.qty,
            dayRate: i.dayRate,
            days: i.days,
          })),
          ...(turnstileToken ? { turnstileToken } : {}),
          ...(form.shootNotes.trim() ? { shootNotes: form.shootNotes.trim() } : {}),
        },
      });

      await openVitalSwapCheckout({
        sessionId: res.sessionId,
        isOtp: res.isOtp,
        email: res.email,
        callbackUrl: res.callbackUrl,
        environment: res.environment,
        onSuccess: (data) => {
          const tx =
            typeof data["transaction_id"] === "string"
              ? data["transaction_id"]
              : typeof data["transactionId"] === "string"
                ? data["transactionId"]
                : undefined;
          void markOrderPaid({
            data: {
              orderId: res.orderId,
              ...(tx ? { transactionId: tx } : {}),
            },
          })
            .then(() => {
              clear();
              void navigate({
                to: "/checkout/success",
                search: { orderId: res.orderId },
              });
            })
            .catch((err) => {
              setError(
                err instanceof Error ? err.message : "Payment recorded, but status update failed",
              );
              setBusy(false);
            });
        },
        onError: (err) => {
          setError(err instanceof Error ? err.message : "Payment widget error");
          setBusy(false);
        },
        onClose: () => setBusy(false),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
      setBusy(false);
    }
  }

  if (!items.length) {
    return (
      <Layout>
        <section className="section">
          <div className="container">
            <h1 className="display text-4xl font-bold text-[var(--navy)]">Checkout</h1>
            <p className="muted mt-4">Your cart is empty.</p>
            <Link to="/rent" className="btn mt-6">
              Browse equipment
            </Link>
          </div>
        </section>
      </Layout>
    );
  }

  const payDisabled =
    busy ||
    payReady === false ||
    ok === false ||
    ok === null ||
    (turnstileOn && !turnstileToken);

  return (
    <Layout>
      <section className="section">
        <div className="container">
          <p className="eyebrow">Checkout</p>
          <h1 className="display mt-3 text-[clamp(2.2rem,4.5vw,3.4rem)] font-bold text-[var(--navy)]">
            Pay for your kit
          </h1>
          <p className="muted mt-4 max-w-xl text-sm leading-relaxed">
            Secure payment via VitalSwap. Prefer a human review first?{" "}
            <Link to="/quote" className="text-[var(--blue)] underline-offset-2 hover:underline">
              Request a quote
            </Link>
            .
          </p>

          {payReady === false ? (
            <div className="panel mt-8 flex flex-wrap items-center justify-between gap-4 p-5 text-sm">
              <div>
                <p className="font-semibold text-[var(--navy)]">
                  Online card checkout is paused pending VitalSwap keys.
                </p>
                <p className="muted mt-1 text-xs">
                  Your kit and dates are preserved. Send a quote request for manual invoicing and
                  bank transfer confirmation.
                </p>
              </div>
              <Link to="/quote" className="btn shrink-0 px-4 py-2 text-xs">
                Request a quote instead
              </Link>
            </div>
          ) : null}

          <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
            <form onSubmit={onPay} className="panel p-6 sm:p-8">
              <div ref={datesRef} className="mb-6">
                <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
                  Rental window
                </div>
                <div className="mt-3 grid gap-5 sm:grid-cols-2">
                  <label className="block text-[11px] tracking-wide uppercase">
                    Rental start
                    <input
                      required
                      type="date"
                      className={fieldClass}
                      value={startDate}
                      onChange={(e) =>
                        setDates(
                          e.target.value,
                          endDate < e.target.value ? e.target.value : endDate,
                        )
                      }
                    />
                  </label>
                  <label className="block text-[11px] tracking-wide uppercase">
                    Rental end
                    <input
                      required
                      type="date"
                      min={startDate}
                      className={fieldClass}
                      value={endDate}
                      onChange={(e) => setDates(startDate, e.target.value)}
                    />
                  </label>
                </div>
                <AvailabilityRecovery
                  ok={ok}
                  lines={lines}
                  dayCount={dayCount}
                  error={availError}
                  onClamp={(id) => applyAvailabilityFixes(lines, id)}
                  onRemove={removeItem}
                  onClampAll={clampAll}
                  onFocusDates={() =>
                    datesRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
                  }
                />
              </div>

              <AvailabilityMiniCalendar
                title="Kit calendar"
                items={calendarItems}
                startDate={startDate}
                endDate={endDate}
                onSelectRange={setDates}
              />

              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                <label className="block text-[11px] tracking-wide uppercase sm:col-span-2">
                  Full name
                  <input
                    required
                    className={fieldClass}
                    value={form.customerName}
                    onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
                  />
                </label>
                <label className="block text-[11px] tracking-wide uppercase">
                  Email
                  <input
                    required
                    type="email"
                    className={fieldClass}
                    value={form.customerEmail}
                    onChange={(e) => setForm((f) => ({ ...f, customerEmail: e.target.value }))}
                  />
                </label>
                <label className="block text-[11px] tracking-wide uppercase">
                  Phone
                  <input
                    required
                    type="tel"
                    className={fieldClass}
                    value={form.customerPhone}
                    onChange={(e) => setForm((f) => ({ ...f, customerPhone: e.target.value }))}
                  />
                </label>
                <label className="block text-[11px] tracking-wide uppercase sm:col-span-2">
                  Venue / production location
                  <input
                    required
                    className={fieldClass}
                    value={form.location}
                    onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                  />
                </label>
                <label className="block text-[11px] tracking-wide uppercase sm:col-span-2">
                  Pickup or delivery
                  <select
                    className={selectClass}
                    value={form.pickupOrDelivery}
                    onChange={(e) => setForm((f) => ({ ...f, pickupOrDelivery: e.target.value }))}
                  >
                    <option>{`Pickup with ${BRAND} technician`}</option>
                    <option>Delivery (client covers transport)</option>
                  </select>
                </label>
                <label className="block text-[11px] tracking-wide uppercase sm:col-span-2">
                  Notes (optional)
                  <textarea
                    rows={3}
                    className={fieldClass}
                    value={form.shootNotes}
                    onChange={(e) => setForm((f) => ({ ...f, shootNotes: e.target.value }))}
                  />
                </label>
              </div>

              <label
                className={`mt-6 flex items-start gap-3 border p-4 text-sm leading-relaxed ${
                  form.policyAccepted
                    ? "border-[var(--line)] bg-white"
                    : "border-[var(--danger)]/60 bg-red-50/70"
                }`}
              >
                <input
                  type="checkbox"
                  required
                  className="mt-1 size-4 accent-[var(--danger)]"
                  checked={form.policyAccepted}
                  onChange={(e) => setForm((f) => ({ ...f, policyAccepted: e.target.checked }))}
                />
                <span>
                  <span className="mono mb-1 block text-[10px] tracking-[0.14em] text-[var(--danger)] uppercase">
                    Required · Rental policy
                  </span>
                  I accept the{" "}
                  <Link
                    to="/rental-policy"
                    className="font-semibold text-[var(--danger)] underline underline-offset-2 hover:opacity-90"
                  >
                    rental policy
                  </Link>
                  . This payment is the rental fee only. Any deposit is arranged with {BRAND}{" "}
                  separately.
                </span>
              </label>

              <TurnstileField
                className="mt-6"
                onToken={setTurnstileToken}
                onExpire={() => setTurnstileToken("")}
                onReady={setTurnstileOn}
              />

              {error ? <p className="mt-4 text-sm text-[var(--danger)]">{error}</p> : null}

              <button
                type="submit"
                className="btn mt-8 w-full justify-center"
                disabled={payDisabled}
              >
                {busy
                  ? "Opening payment…"
                  : payReady === false
                    ? "Online payment unavailable"
                    : ok === false
                      ? "Fix availability to pay"
                      : `Pay ${formatDayRate(totalNgn)}`}
              </button>
            </form>

            <aside className="panel h-fit p-6">
              <h2 className="display text-xl font-bold text-[var(--navy)]">Order summary</h2>
              <ul className="mt-4 space-y-3 text-sm">
                {items.map((i) => {
                  const line = lines.find((l) => l.productId === i.productId);
                  return (
                    <li key={i.productId}>
                      <div className="flex justify-between gap-3">
                        <span className="muted">
                          {i.qty}× {i.name} · {rentalDays}d
                        </span>
                        <span className="mono shrink-0 text-[var(--navy)]">
                          {formatDayRate(i.qty * i.dayRate * i.days)}
                        </span>
                      </div>
                      {line ? (
                        <p
                          className={`mono mt-0.5 text-[10px] ${
                            line.ok ? "text-[var(--muted)]" : "text-[var(--danger)]"
                          }`}
                        >
                          {line.available} free · {line.stock} in stock
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              <p className="muted mt-3 text-xs">
                {startDate} → {endDate}
              </p>
              <div className="mt-6 space-y-2 border-t border-[var(--line)] pt-4 text-sm">
                {discountNgn > 0 ? (
                  <>
                    <div className="muted flex justify-between gap-3">
                      <span>Subtotal</span>
                      <span className="mono">{formatDayRate(subtotalNgn)}</span>
                    </div>
                    <div className="flex justify-between gap-3 text-emerald-700">
                      <span>
                        Package · {bundle.pairs} pair{bundle.pairs === 1 ? "" : "s"} × {rentalDays}d
                      </span>
                      <span className="mono">−{formatDayRate(discountNgn)}</span>
                    </div>
                  </>
                ) : null}
                <div className="flex justify-between">
                  <span className="font-medium text-[var(--navy)]">Total</span>
                  <span className="mono text-lg font-semibold text-[var(--navy)]">
                    {formatDayRate(totalNgn)}
                  </span>
                </div>
              </div>
              <Link to="/cart" className="muted mt-4 inline-block text-sm hover:text-[var(--navy)]">
                Edit cart
              </Link>
            </aside>
          </div>
        </div>
      </section>
    </Layout>
  );
}
