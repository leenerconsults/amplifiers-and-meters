import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AvailabilityMiniCalendar } from "@/components/AvailabilityMiniCalendar";
import { Layout } from "@/components/Layout";
import { CATEGORY_IMAGES, formatDayRate, resolveProductImage } from "@/data/site";
import { checkAvailability } from "@/fn/calendar";
import { getPublicCatalog } from "@/fn/catalog";
import { useCart } from "@/lib/cart";

export const Route = createFileRoute("/product/$productId")({
  head: ({ params }) => ({
    meta: [{ title: `${params?.productId || "Equipment"} - Amplifiers & Meters` }],
  }),
  component: ProductDetailPage,
});

type ProductView = {
  id: string;
  name: string;
  category: string;
  dayRate: number;
  imageUrl: string;
  quantity: number;
  notes?: string;
};

function ProductDetailPage() {
  const { productId } = Route.useParams();
  const { addItem, startDate, endDate, setDates, rentalDays } = useCart();
  const [product, setProduct] = useState<ProductView | null>(null);
  const [loading, setLoading] = useState(true);
  const [added, setAdded] = useState(false);
  const [showCal, setShowCal] = useState(false);
  const [freeN, setFreeN] = useState<number | undefined>();
  const [stock, setStock] = useState<number | undefined>();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void getPublicCatalog()
      .then((catalog) => {
        if (cancelled) return;
        const catName = Object.fromEntries(catalog.categories.map((c) => [c.id, c.name]));
        const found = catalog.products.find((p) => p.id === productId);
        if (found) {
          const category = catName[found.categoryId] || "Other";
          setProduct({
            id: found.id,
            name: found.name,
            category,
            dayRate: found.dayRate,
            imageUrl: resolveProductImage(found.imageUrl, category),
            quantity: found.quantity,
            ...(found.notes ? { notes: found.notes } : {}),
          });
          return;
        }
        setProduct(null);
      })
      .catch(() => {
        if (!cancelled) setProduct(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  useEffect(() => {
    if (!product || !startDate || !endDate) {
      setFreeN(undefined);
      setStock(undefined);
      return;
    }
    let cancelled = false;
    void checkAvailability({
      data: {
        startDate,
        endDate,
        items: [{ productId: product.id, name: product.name, qty: 1 }],
      },
    })
      .then((res) => {
        if (cancelled) return;
        const line = res.lines[0];
        setFreeN(line?.available);
        setStock(line?.stock ?? product.quantity);
      })
      .catch(() => {
        if (!cancelled) {
          setFreeN(undefined);
          setStock(product.quantity);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [product, startDate, endDate]);

  const canAdd = (freeN ?? stock ?? product?.quantity ?? 1) >= 1;
  const heroFallback =
    (product?.category && CATEGORY_IMAGES[product.category]) || CATEGORY_IMAGES["Consoles"];
  const title = useMemo(() => product?.name || "Equipment", [product]);

  if (loading) {
    return (
      <Layout>
        <section className="section">
          <div className="container">
            <p className="muted text-sm">Loading…</p>
          </div>
        </section>
      </Layout>
    );
  }

  if (!product) {
    return (
      <Layout>
        <section className="section">
          <div className="container">
            <p className="eyebrow">Equipment</p>
            <h1 className="display mt-4 text-3xl font-bold text-[var(--navy)]">Item not found</h1>
            <p className="muted mt-3 text-sm">This product is inactive or no longer listed.</p>
            <Link to="/rent" className="btn mt-7">
              Back to equipment
            </Link>
          </div>
        </section>
      </Layout>
    );
  }

  return (
    <Layout>
      <section className="section">
        <div className="container">
          <Link to="/rent" className="text-sm text-[var(--muted)] hover:text-[var(--navy)]">
            ← All equipment
          </Link>

          <div className="mt-8 grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
            <div className="media-frame aspect-[4/3] w-full overflow-hidden">
              <img
                src={product.imageUrl || heroFallback}
                alt={product.name}
                width={1200}
                height={900}
                className="h-full w-full object-cover"
              />
            </div>

            <div>
              <p className="eyebrow">{product.category}</p>
              <h1 className="display mt-4 text-[clamp(2rem,4.5vw,3.2rem)] font-bold text-[var(--navy)]">
                {title}
              </h1>
              <p className="mt-5 text-2xl font-bold text-[var(--navy)]">
                {formatDayRate(product.dayRate)}
                <span className="muted text-sm font-normal"> / day</span>
              </p>
              <p
                className={`mt-3 text-sm ${
                  freeN !== undefined && freeN < 1
                    ? "font-medium text-[var(--danger)]"
                    : "text-[var(--muted)]"
                }`}
              >
                {freeN !== undefined && stock !== undefined
                  ? freeN < 1
                    ? `Fully booked for these dates · ${stock} in stock`
                    : `${freeN} free for these dates · ${stock} in stock`
                  : `${product.quantity} in stock`}
              </p>
              {product.notes ? (
                <p className="muted mt-4 text-sm leading-relaxed">{product.notes}</p>
              ) : (
                <p className="muted mt-4 text-sm leading-relaxed">
                  Inspected and prepared before dispatch. Set dates, check the calendar, then add to
                  cart or request a quote for a full production package.
                </p>
              )}

              <div className="panel mt-7 flex flex-wrap items-end gap-4 p-4">
                <label className="flex flex-col gap-1.5 text-xs">
                  <span className="mono text-[var(--muted)] tracking-[0.1em] uppercase">Start</span>
                  <input
                    type="date"
                    className="border border-[var(--line)] bg-white px-3 py-2 text-sm"
                    value={startDate}
                    onChange={(e) =>
                      setDates(e.target.value, endDate < e.target.value ? e.target.value : endDate)
                    }
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-xs">
                  <span className="mono text-[var(--muted)] tracking-[0.1em] uppercase">End</span>
                  <input
                    type="date"
                    className="border border-[var(--line)] bg-white px-3 py-2 text-sm"
                    min={startDate}
                    value={endDate}
                    onChange={(e) => setDates(startDate, e.target.value)}
                  />
                </label>
                <p className="muted pb-2 text-xs">
                  {rentalDays} day{rentalDays === 1 ? "" : "s"}
                </p>
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  className="btn justify-center px-6 py-3"
                  disabled={!canAdd}
                  onClick={() => {
                    const cap = Math.max(1, stock ?? freeN ?? product.quantity);
                    addItem({
                      productId: product.id,
                      name: product.name,
                      dayRate: product.dayRate,
                      imageUrl: product.imageUrl,
                      maxQty: cap,
                      categoryName: product.category,
                    });
                    setAdded(true);
                    window.setTimeout(() => setAdded(false), 1600);
                  }}
                >
                  {added ? "Added" : "Add to cart"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost justify-center px-6 py-3"
                  onClick={() => setShowCal((v) => !v)}
                >
                  {showCal ? "Hide calendar" : "See calendar"}
                </button>
                <Link to="/quote" className="btn btn-ghost justify-center px-6 py-3">
                  Get a quote
                </Link>
              </div>

              <p className="muted mt-6 text-xs leading-relaxed">
                Bookings accept our{" "}
                <Link to="/rental-policy" className="text-[var(--blue)] underline underline-offset-2">
                  rental policy
                </Link>
                .
              </p>

              {showCal ? (
                <div className="relative mt-6">
                  <AvailabilityMiniCalendar
                    compact
                    solid
                    title={`${product.name} · calendar`}
                    items={[{ productId: product.id, qty: 1 }]}
                    startDate={startDate}
                    endDate={endDate}
                    onSelectRange={setDates}
                    onClose={() => setShowCal(false)}
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
}
