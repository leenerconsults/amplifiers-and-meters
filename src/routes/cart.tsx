import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef } from "react";
import { AvailabilityMiniCalendar } from "@/components/AvailabilityMiniCalendar";
import { AvailabilityRecovery } from "@/components/AvailabilityRecovery";
import { CartQtyInput } from "@/components/CartQtyInput";
import { Layout } from "@/components/Layout";
import { formatDayRate } from "@/data/site";
import { cartLineTotal, useCart } from "@/lib/cart";
import { useKitAvailability } from "@/lib/use-kit-availability";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [{ title: "Cart - Amplifiers & Meters" }],
  }),
  component: CartPage,
});

function CartPage() {
  const {
    items,
    subtotalNgn,
    discountNgn,
    totalNgn,
    bundle,
    bundleDiscountPerPairPerDay,
    startDate,
    endDate,
    rentalDays,
    setDates,
    setQty,
    removeItem,
    clear,
    reconcileStockCaps,
    applyAvailabilityFixes,
  } = useCart();
  const datesRef = useRef<HTMLDivElement>(null);

  const checkItems = useMemo(
    () => items.map((i) => ({ productId: i.productId, name: i.name, qty: i.qty })),
    [items],
  );
  const calendarItems = useMemo(
    () => items.map((i) => ({ productId: i.productId, qty: i.qty })),
    [items],
  );

  const { ok, lines, dayCount, error } = useKitAvailability(checkItems, startDate, endDate);

  useEffect(() => {
    if (!lines.length) return;
    reconcileStockCaps(lines.map((l) => ({ productId: l.productId, stock: l.stock })));
  }, [lines, reconcileStockCaps]);

  const freeById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of lines) map[line.productId] = line.available;
    return map;
  }, [lines]);

  function clampAll() {
    applyAvailabilityFixes(lines);
  }

  return (
    <Layout>
      <section className="section">
        <div className="container">
          <p className="eyebrow">Cart</p>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <h1 className="display text-[clamp(2.2rem,4.5vw,3.4rem)] font-bold text-[var(--navy)]">
              Your kit
            </h1>
            {items.length ? (
              <button
                type="button"
                className="text-sm text-[var(--muted)] hover:text-[var(--navy)]"
                onClick={clear}
              >
                Clear cart
              </button>
            ) : null}
          </div>

          {!items.length ? (
            <div className="panel mt-10 p-8">
              <p className="font-medium text-[var(--navy)]">Cart is empty.</p>
              <p className="muted mt-2 text-sm">Add gear from the equipment locker.</p>
              <Link to="/rent" className="btn mt-6">
                Browse equipment
              </Link>
            </div>
          ) : (
            <div className="mt-10 grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="space-y-6">
                <div ref={datesRef} className="panel p-5">
                  <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
                    Rental window
                  </div>
                  <div className="mt-4 flex flex-wrap gap-4">
                    <label className="text-sm">
                      Start
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) =>
                          setDates(
                            e.target.value,
                            endDate < e.target.value ? e.target.value : endDate,
                          )
                        }
                        className="mt-1 block border border-[var(--line)] bg-white px-3 py-2"
                      />
                    </label>
                    <label className="text-sm">
                      End
                      <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        onChange={(e) => setDates(startDate, e.target.value)}
                        className="mt-1 block border border-[var(--line)] bg-white px-3 py-2"
                      />
                    </label>
                  </div>
                  <p className="muted mt-3 text-sm">
                    {rentalDays} day{rentalDays === 1 ? "" : "s"} billed · pending + paid bookings
                    hold stock
                  </p>
                  <AvailabilityRecovery
                    ok={ok}
                    lines={lines}
                    dayCount={dayCount}
                    error={error}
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
                  compact
                  items={calendarItems}
                  startDate={startDate}
                  endDate={endDate}
                  onSelectRange={setDates}
                />

                <ul className="divide-y divide-[var(--line)] border border-[var(--line)] bg-white">
                  {items.map((item) => {
                    const free = freeById[item.productId];
                    const maxForDates =
                      typeof free === "number" && free > 0
                        ? Math.min(item.maxQty, free)
                        : item.maxQty;
                    const line = lines.find((l) => l.productId === item.productId);
                    return (
                      <li
                        key={item.productId}
                        className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
                      >
                        <img
                          src={item.imageUrl}
                          alt=""
                          className="h-20 w-full object-cover sm:h-20 sm:w-28"
                        />
                        <div className="min-w-0 flex-1">
                          <h2 className="font-semibold text-[var(--navy)]">{item.name}</h2>
                          <p className="mono muted mt-1 text-xs">
                            {formatDayRate(item.dayRate)} / day × {rentalDays}d
                          </p>
                          {line ? (
                            <p
                              className={`mono mt-1 text-[11px] ${
                                line.ok ? "text-[var(--muted)]" : "text-[var(--danger)]"
                              }`}
                            >
                              {line.available} free · {line.stock} in stock
                              {!line.ok ? ` · need ${line.requested}` : ""}
                            </p>
                          ) : null}
                          <label className="mt-3 flex flex-col gap-2 text-sm sm:flex-row sm:items-center">
                            <span>Qty</span>
                            <CartQtyInput
                              value={item.qty}
                              max={Math.max(1, maxForDates)}
                              onChange={(qty) => setQty(item.productId, qty)}
                            />
                          </label>
                        </div>
                        <div className="text-right">
                          <div className="mono text-sm font-medium text-[var(--navy)]">
                            {formatDayRate(cartLineTotal(item))}
                          </div>
                          <button
                            type="button"
                            className="mt-2 text-xs text-[var(--danger)]"
                            onClick={() => removeItem(item.productId)}
                          >
                            Remove
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <aside className="panel h-fit p-6">
                <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
                  Total
                </div>
                <p className="display mt-2 text-4xl font-bold text-[var(--navy)]">
                  {formatDayRate(totalNgn)}
                </p>
                {discountNgn > 0 ? (
                  <div className="muted mt-3 space-y-1 text-sm">
                    <div className="flex justify-between gap-3">
                      <span>Subtotal</span>
                      <span className="mono">{formatDayRate(subtotalNgn)}</span>
                    </div>
                    <div className="flex justify-between gap-3 text-emerald-700">
                      <span>
                        Package · {bundle.pairs} pair{bundle.pairs === 1 ? "" : "s"} × {rentalDays}d
                      </span>
                      <span className="mono">−{formatDayRate(discountNgn)}</span>
                    </div>
                  </div>
                ) : null}
                {bundleDiscountPerPairPerDay > 0 && !bundle.hasConsole && bundle.hasStagebox ? (
                  <p className="muted mt-3 text-xs leading-relaxed">
                    Add a console for {formatDayRate(bundleDiscountPerPairPerDay)} off per pair per
                    day.
                  </p>
                ) : null}
                {bundleDiscountPerPairPerDay > 0 && bundle.hasConsole && !bundle.hasStagebox ? (
                  <p className="muted mt-3 text-xs leading-relaxed">
                    Add a stagebox for {formatDayRate(bundleDiscountPerPairPerDay)} off per pair per
                    day.
                  </p>
                ) : null}
                <p className="muted mt-2 text-sm leading-relaxed">
                  Day rate × qty × rental days
                  {discountNgn > 0 ? ", minus package discount" : ""}. Large packages can still{" "}
                  <Link to="/quote" className="text-[var(--blue)] underline-offset-2 hover:underline">
                    request a quote
                  </Link>
                  .
                </p>
                {ok === false ? (
                  <p className="mt-4 text-xs leading-relaxed text-[var(--danger)]">
                    Fix availability above before checkout, or quote / WhatsApp if you need the full
                    kit on these dates.
                  </p>
                ) : null}
                {ok === false ? (
                  <span className="btn mt-6 flex w-full cursor-not-allowed justify-center opacity-50">
                    Checkout
                  </span>
                ) : (
                  <Link to="/checkout" className="btn mt-6 flex w-full justify-center">
                    Checkout
                  </Link>
                )}
                <Link to="/rent" className="btn btn-ghost mt-3 flex w-full justify-center">
                  Keep browsing
                </Link>
              </aside>
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
}
