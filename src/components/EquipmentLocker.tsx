import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  CATEGORY_IMAGES,
  EQUIPMENT_CATEGORIES,
  formatDayRate,
  resolveProductImage,
} from "@/data/site";
import { checkAvailability } from "@/fn/calendar";
import { getPublicCatalog } from "@/fn/catalog";
import { useCart } from "@/lib/cart";
import { AvailabilityMiniCalendar } from "./AvailabilityMiniCalendar";
import { Reveal } from "./Reveal";

type DisplayItem = {
  id: string;
  name: string;
  category: string;
  dayRate: number;
  imageUrl: string;
  quantity?: number;
  notes?: string;
};

function matchesQuery(item: DisplayItem, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = `${item.name} ${item.category} ${item.notes || ""}`.toLowerCase();
  return q.split(/\s+/).every((token) => hay.includes(token));
}

export function EquipmentLocker() {
  const { addItem, startDate, endDate, setDates, rentalDays } = useCart();
  const [addedId, setAddedId] = useState<string | null>(null);
  const [freeById, setFreeById] = useState<Record<string, number>>({});
  const [stockById, setStockById] = useState<Record<string, number>>({});
  const [calendarFor, setCalendarFor] = useState<string | null>(null);
  const [categories, setCategories] = useState<string[]>(
    EQUIPMENT_CATEGORIES.map((c) => c.name),
  );
  const [items, setItems] = useState<DisplayItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState<string>("All");
  const [query, setQuery] = useState("");

  useEffect(() => {
    void getPublicCatalog()
      .then((catalog) => {
        const cats = catalog.categories.map((c) => c.name);
        const catName = Object.fromEntries(catalog.categories.map((c) => [c.id, c.name]));
        if (cats.length) setCategories(cats);
        const loadedItems = catalog.products.map((p) => {
          const category = catName[p.categoryId] || "Other";
          return {
            id: p.id,
            name: p.name,
            category,
            dayRate: p.dayRate,
            imageUrl: resolveProductImage(p.imageUrl, category),
            quantity: p.quantity,
            ...(p.notes ? { notes: p.notes } : {}),
          };
        });
        setItems(loadedItems);
        setActive("All");
      })
      .catch(() => {
        /* fallback to categories list */
      })
      .finally(() => setLoaded(true));
  }, []);

  const searching = query.trim().length > 0;
  const tabs = useMemo(() => ["All", ...categories], [categories]);

  const filtered = useMemo(() => {
    const list = searching || active === "All" ? items : items.filter((g) => g.category === active);
    return list.filter((g) => matchesQuery(g, query));
  }, [items, active, query, searching]);

  const filteredKey = useMemo(() => filtered.map((g) => g.id).join("|"), [filtered]);

  useEffect(() => {
    if (!startDate || !endDate || !filtered.length) {
      setFreeById({});
      setStockById({});
      return;
    }
    let cancelled = false;
    void checkAvailability({
      data: {
        startDate,
        endDate,
        items: filtered.map((g) => ({
          productId: g.id,
          name: g.name,
          qty: 1,
        })),
      },
    })
      .then((res) => {
        if (cancelled) return;
        const freeMap: Record<string, number> = {};
        const stockMap: Record<string, number> = {};
        for (const line of res.lines) {
          freeMap[line.productId] = line.available;
          stockMap[line.productId] = line.stock;
        }
        setFreeById(freeMap);
        setStockById(stockMap);
      })
      .catch(() => {
        if (!cancelled) {
          setFreeById({});
          setStockById({});
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- filteredKey encodes visible ids
  }, [filteredKey, startDate, endDate]);

  if (!loaded) {
    return (
      <section className="section">
        <div className="container">
          <div className="panel p-8">
            <p className="mono text-xs tracking-[0.14em] text-[var(--blue)] uppercase">
              Loading equipment
            </p>
            <p className="muted mt-2 text-sm">Fetching live locker availability…</p>
          </div>
        </div>
      </section>
    );
  }

  if (!items.length) {
    return (
      <>
        <section className="section">
          <div className="container">
            <div className="grid-hair grid-sync-3">
              {EQUIPMENT_CATEGORIES.map((c, idx) => (
                <Reveal key={c.slug} delay={(idx % 3) * 70}>
                  <Link
                    to="/contact"
                    search={{ category: c.name }}
                    className="lift-card"
                    style={{
                      padding: "2rem",
                      display: "grid",
                      gap: "0.75rem",
                      height: "100%",
                    }}
                  >
                    <span className="eyebrow">0{idx + 1}</span>
                    <h2 className="display" style={{ fontSize: "1.4rem" }}>
                      {c.name}
                    </h2>
                    <p className="muted" style={{ margin: 0 }}>
                      {c.blurb}
                    </p>
                    <span
                      className="mono"
                      style={{ color: "var(--blue)", fontSize: "0.72rem", marginTop: "0.5rem" }}
                    >
                      Enquire →
                    </span>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="section-tight">
          <div className="container">
            <div
              className="panel"
              style={{
                padding: "2.25rem",
                display: "flex",
                flexWrap: "wrap",
                gap: "1rem",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <h2 className="display" style={{ fontSize: "1.6rem" }}>
                  Have your list ready?
                </h2>
                <p className="muted" style={{ margin: "0.4rem 0 0" }}>
                  Send your dates, venue and audio requirements for a tailored quote.
                </p>
              </div>
              <Link className="btn" to="/quote">
                Request a quote
              </Link>
            </div>
          </div>
        </section>
      </>
    );
  }

  const heroLabel = searching
    ? filtered.length
      ? "Search"
      : "No matches"
    : active === "All"
      ? "All Equipment"
      : active;
  const heroImage =
    filtered[0]?.imageUrl || CATEGORY_IMAGES[active] || CATEGORY_IMAGES["Consoles"];
  const calendarItem = calendarFor ? items.find((g) => g.id === calendarFor) : null;

  return (
    <section className="section">
      <div className="container">
        <div className="panel mb-6 flex flex-wrap items-end gap-4 p-4 sm:mb-8 sm:p-5">
          <label className="flex min-w-[min(100%,220px)] flex-1 flex-col gap-1.5 text-xs">
            <span className="mono text-[var(--muted)] tracking-[0.1em] uppercase">Search</span>
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCalendarFor(null);
              }}
              placeholder="Name, category, keywords…"
              className="border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--text)]"
              aria-label="Search equipment"
            />
          </label>
          <div className="flex flex-wrap items-end gap-4">
            <p className="mono text-[var(--muted)] w-full text-[10px] tracking-[0.14em] uppercase sm:w-auto sm:pb-2.5">
              Check availability
            </p>
            <label className="flex flex-col gap-1.5 text-xs">
              <span className="mono text-[var(--muted)] tracking-[0.1em] uppercase">From</span>
              <input
                type="date"
                className="border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--text)]"
                value={startDate}
                onChange={(e) =>
                  setDates(e.target.value, endDate < e.target.value ? e.target.value : endDate)
                }
                aria-label="Check availability from"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs">
              <span className="mono text-[var(--muted)] tracking-[0.1em] uppercase">To</span>
              <input
                type="date"
                className="border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--text)]"
                min={startDate}
                value={endDate}
                onChange={(e) => setDates(startDate, e.target.value)}
                aria-label="Check availability to"
              />
            </label>
            <p className="text-[var(--muted)] pb-2 text-xs">
              {rentalDays} day{rentalDays === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        <div
          className={`mb-6 flex flex-wrap gap-2 pb-2 ${searching ? "opacity-50" : ""}`}
          role="tablist"
          aria-label="Equipment categories"
        >
          {tabs.map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={!searching && active === t}
              disabled={searching}
              onClick={() => {
                setActive(t);
                setQuery("");
                setCalendarFor(null);
              }}
              className={`am-tab shrink-0 ${!searching && active === t ? "am-tab-active" : ""}`}
            >
              {t}
            </button>
          ))}
        </div>

        {searching ? (
          <p className="text-[var(--muted)] mono mb-4 text-[11px] tracking-[0.08em] uppercase">
            {filtered.length} match{filtered.length === 1 ? "" : "es"} for “{query.trim()}” ·{" "}
            <button
              type="button"
              className="text-[var(--blue)] underline underline-offset-2"
              onClick={() => setQuery("")}
            >
              Clear
            </button>
          </p>
        ) : null}

        <div className="media-frame mb-8 h-[190px] w-full sm:h-[260px]">
          <img
            src={heroImage}
            alt={`${heroLabel} equipment at Amplifiers & Meters`}
            width={1024}
            height={768}
            loading="lazy"
            className="ken h-full w-full object-cover"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(to top, rgba(12, 26, 58, 0.72), rgba(12, 26, 58, 0.15) 65%)",
            }}
          />
          <span className="mono absolute bottom-4 left-5 text-xs tracking-[0.16em] text-white uppercase">
            {heroLabel}
          </span>
        </div>

        {calendarItem ? (
          <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-black/25 p-4">
            <div
              className="pointer-events-auto"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <AvailabilityMiniCalendar
                compact
                solid
                title={calendarItem.name}
                items={[{ productId: calendarItem.id, qty: 1 }]}
                startDate={startDate}
                endDate={endDate}
                onSelectRange={setDates}
                onClose={() => setCalendarFor(null)}
              />
            </div>
          </div>
        ) : null}

        {!filtered.length ? (
          <div className="panel p-8">
            <p className="font-semibold text-[var(--navy)]">No equipment matches that search.</p>
            <p className="muted mt-2 text-sm">
              Try another keyword, or clear search and browse by category.
            </p>
            {searching ? (
              <button type="button" className="btn mt-6" onClick={() => setQuery("")}>
                Clear search
              </button>
            ) : null}
          </div>
        ) : (
          <div className="grid-hair grid-sync-4">
            {filtered.map((g) => {
              const freeRaw = freeById[g.id];
              const stockRaw = stockById[g.id];
              const freeN = typeof freeRaw === "number" ? freeRaw : undefined;
              const stock =
                typeof stockRaw === "number"
                  ? stockRaw
                  : typeof g.quantity === "number"
                    ? g.quantity
                    : undefined;
              const canAdd = (freeN ?? stock ?? 1) >= 1;
              const showCal = calendarFor === g.id;
              return (
                <article key={g.id} className="lift-card group relative flex flex-col">
                  <Link
                    to="/product/$productId"
                    params={{ productId: g.id }}
                    className="flex flex-1 flex-col outline-none"
                  >
                    <div className="relative h-[150px] overflow-hidden bg-[var(--panel-2)]">
                      <img
                        src={g.imageUrl}
                        alt={g.name}
                        width={1024}
                        height={768}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="flex flex-1 flex-col gap-2.5 px-5 pt-5 pb-3">
                      <span className="eyebrow">{g.category}</span>
                      <h3 className="display text-lg font-bold text-[var(--navy)] group-hover:text-[var(--blue)]">
                        {g.name}
                      </h3>
                      <p className="mt-auto text-base font-semibold text-[var(--navy)]">
                        {formatDayRate(g.dayRate)}
                        <span className="muted text-xs font-normal"> / day</span>
                      </p>
                      <p
                        className={`text-xs ${
                          freeN !== undefined && freeN < 1
                            ? "font-medium text-[var(--danger)]"
                            : "text-[var(--muted)]"
                        }`}
                      >
                        {freeN !== undefined && stock !== undefined
                          ? freeN < 1
                            ? `Fully booked · ${stock} in stock`
                            : `${freeN} free · ${stock} in stock`
                          : stock !== undefined
                            ? `${stock} in stock`
                            : "Availability on request"}
                      </p>
                    </div>
                  </Link>
                  <div className="flex flex-col gap-2 px-5 pb-5">
                    <button
                      type="button"
                      className="btn w-full justify-center px-4 py-2.5 text-xs"
                      disabled={!canAdd}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const cap = Math.max(1, stock ?? freeN ?? 1);
                        addItem({
                          productId: g.id,
                          name: g.name,
                          dayRate: g.dayRate,
                          imageUrl: g.imageUrl,
                          maxQty: cap,
                          categoryName: g.category,
                        });
                        setAddedId(g.id);
                        window.setTimeout(
                          () => setAddedId((id) => (id === g.id ? null : id)),
                          1600,
                        );
                      }}
                    >
                      {addedId === g.id ? "Added" : "Add to cart"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost w-full justify-center px-4 py-2 text-xs"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setCalendarFor((id) => (id === g.id ? null : g.id));
                      }}
                    >
                      {showCal ? "Hide calendar" : "See calendar"}
                    </button>
                    <Link
                      to="/quote"
                      className="btn btn-ghost w-full justify-center px-4 py-2 text-xs"
                      aria-label={`Request a quote for ${g.name}`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      Get a quote
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
