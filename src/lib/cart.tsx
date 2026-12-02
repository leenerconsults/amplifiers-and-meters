import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  computeBundlePricing,
  DEFAULT_BUNDLE_DISCOUNT_NGN,
  type BundleBreakdown,
} from "@/lib/cms/bundle";

export type CartItem = {
  productId: string;
  name: string;
  dayRate: number;
  qty: number;
  days: number;
  imageUrl: string;
  maxQty: number;
  categoryName?: string;
};

type CartContextValue = {
  items: CartItem[];
  startDate: string;
  endDate: string;
  count: number;
  subtotalNgn: number;
  discountNgn: number;
  totalNgn: number;
  bundle: BundleBreakdown;
  rentalDays: number;
  bundleDiscountPerPairPerDay: number;
  setBundleDiscountPerPairPerDay: (n: number) => void;
  setDates: (startDate: string, endDate: string) => void;
  addItem: (item: Omit<CartItem, "qty" | "days"> & { qty?: number }) => void;
  setQty: (productId: string, qty: number) => void;
  reconcileStockCaps: (caps: { productId: string; stock: number }[]) => void;
  applyAvailabilityFixes: (
    lines: { productId: string; ok: boolean; available: number; stock: number }[],
    onlyProductId?: string,
  ) => void;
  removeItem: (productId: string) => void;
  clear: () => void;
};

const STORAGE_KEY = "am_cart_v1";
const CartContext = createContext<CartContextValue | null>(null);

function dayCount(start: string, end: string) {
  if (!start || !end || end < start) return 1;
  const a = new Date(start + "T00:00:00Z");
  const b = new Date(end + "T00:00:00Z");
  const ms = b.getTime() - a.getTime();
  return Math.max(1, Math.round(ms / 86400000) + 1);
}

function todayLocalYmd() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function lineTotal(i: CartItem) {
  return i.qty * i.dayRate * i.days;
}

type Persisted = {
  items: CartItem[];
  startDate: string;
  endDate: string;
};

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [startDate, setStartDate] = useState(() => todayLocalYmd());
  const [endDate, setEndDate] = useState(() => todayLocalYmd());
  const [hydrated, setHydrated] = useState(false);
  const [bundleDiscountPerPairPerDay, setBundleDiscountPerPairPerDay] = useState(
    DEFAULT_BUNDLE_DISCOUNT_NGN,
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Persisted;
        if (Array.isArray(parsed.items)) setItems(parsed.items);
        if (parsed.startDate) setStartDate(parsed.startDate);
        if (parsed.endDate) setEndDate(parsed.endDate);
      }
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void import("@/fn/settings")
      .then(({ getPublicPricingSettings }) => getPublicPricingSettings())
      .then((s) => {
        if (typeof s.bundleDiscountNgn === "number") {
          setBundleDiscountPerPairPerDay(s.bundleDiscountNgn);
        }
      })
      .catch(() => {
        /* keep default */
      });
  }, [hydrated]);

  const missingCategoryKey = items
    .filter((i) => !i.categoryName)
    .map((i) => i.productId)
    .join("|");

  useEffect(() => {
    if (!hydrated || !missingCategoryKey) return;
    void import("@/fn/catalog")
      .then(({ getPublicCatalog }) => getPublicCatalog())
      .then((catalog) => {
        if (!catalog.products.length) return;
        const catName = Object.fromEntries(catalog.categories.map((c) => [c.id, c.name]));
        setItems((prev) => {
          let changed = false;
          const next = prev.map((p) => {
            if (p.categoryName) return p;
            const prod = catalog.products.find((x) => x.id === p.productId);
            if (!prod) return p;
            const name = catName[prod.categoryId];
            if (!name) return p;
            changed = true;
            return { ...p, categoryName: name };
          });
          return changed ? next : prev;
        });
      })
      .catch(() => {
        /* ignore */
      });
  }, [hydrated, missingCategoryKey]);

  useEffect(() => {
    if (!hydrated) return;
    const payload: Persisted = { items, startDate, endDate };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [items, startDate, endDate, hydrated]);

  const syncDays = useCallback((list: CartItem[], start: string, end: string) => {
    const days = dayCount(start, end);
    return list.map((i) => ({ ...i, days }));
  }, []);

  const setDates = useCallback(
    (start: string, end: string) => {
      const s = start;
      const e = end < start ? start : end;
      setStartDate(s);
      setEndDate(e);
      setItems((prev) => syncDays(prev, s, e));
    },
    [syncDays],
  );

  const addItem = useCallback(
    (item: Omit<CartItem, "qty" | "days"> & { qty?: number }) => {
      setItems((prev) => {
        const days = dayCount(startDate, endDate);
        const existing = prev.find((p) => p.productId === item.productId);
        if (existing) {
          return prev.map((p) =>
            p.productId === item.productId
              ? {
                  ...p,
                  qty: Math.min(p.maxQty, p.qty + (item.qty ?? 1)),
                  dayRate: item.dayRate,
                  imageUrl: item.imageUrl,
                  maxQty: item.maxQty,
                  days,
                  ...(item.categoryName ? { categoryName: item.categoryName } : {}),
                }
              : p,
          );
        }
        return [
          ...prev,
          {
            productId: item.productId,
            name: item.name,
            dayRate: item.dayRate,
            imageUrl: item.imageUrl,
            maxQty: Math.max(1, item.maxQty),
            qty: Math.min(item.maxQty, item.qty ?? 1),
            days,
            ...(item.categoryName ? { categoryName: item.categoryName } : {}),
          },
        ];
      });
    },
    [startDate, endDate],
  );

  const setQty = useCallback((productId: string, qty: number) => {
    if (!Number.isFinite(qty)) return;
    const next = Math.max(1, Math.floor(qty));
    setItems((prev) =>
      prev.map((p) =>
        p.productId === productId
          ? { ...p, qty: Math.min(Math.max(1, p.maxQty), next) }
          : p,
      ),
    );
  }, []);

  const reconcileStockCaps = useCallback((caps: { productId: string; stock: number }[]) => {
    if (!caps.length) return;
    const byId = new Map(caps.map((c) => [c.productId, c.stock]));
    setItems((prev) => {
      let changed = false;
      const next = prev.map((p) => {
        const stock = byId.get(p.productId);
        if (typeof stock !== "number") return p;
        const maxQty = Math.max(1, stock);
        const qty = Math.min(p.qty, maxQty);
        if (p.maxQty === maxQty && p.qty === qty) return p;
        changed = true;
        return { ...p, maxQty, qty };
      });
      return changed ? next : prev;
    });
  }, []);

  const applyAvailabilityFixes = useCallback(
    (
      lines: { productId: string; ok: boolean; available: number; stock: number }[],
      onlyProductId?: string,
    ) => {
      setItems((prev) => {
        let next = prev.map((p) => {
          const line = lines.find((l) => l.productId === p.productId);
          if (!line) return p;
          const maxQty = Math.max(1, line.stock, p.maxQty);
          return { ...p, maxQty };
        });

        for (const line of lines) {
          if (line.ok) continue;
          if (onlyProductId && line.productId !== onlyProductId) continue;
          if (line.available <= 0) {
            next = next.filter((p) => p.productId !== line.productId);
          } else {
            next = next.map((p) =>
              p.productId === line.productId
                ? {
                    ...p,
                    maxQty: Math.max(1, line.stock, p.maxQty, line.available),
                    qty: line.available,
                  }
                : p,
            );
          }
        }
        return next;
      });
    },
    [],
  );

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((p) => p.productId !== productId));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartContextValue>(() => {
    const rentalDays = dayCount(startDate, endDate);
    const bundle = computeBundlePricing({
      lines: items.map((i) => ({
        qty: i.qty,
        dayRate: i.dayRate,
        categoryName: i.categoryName,
        days: rentalDays,
      })),
      rentalDays,
      perPairPerDayNgn: bundleDiscountPerPairPerDay,
    });
    const count = items.reduce((sum, i) => sum + i.qty, 0);
    return {
      items,
      startDate,
      endDate,
      count,
      subtotalNgn: bundle.subtotalNgn,
      discountNgn: bundle.discountNgn,
      totalNgn: bundle.totalNgn,
      bundle,
      rentalDays,
      bundleDiscountPerPairPerDay,
      setBundleDiscountPerPairPerDay,
      setDates,
      addItem,
      setQty,
      reconcileStockCaps,
      applyAvailabilityFixes,
      removeItem,
      clear,
    };
  }, [
    items,
    startDate,
    endDate,
    bundleDiscountPerPairPerDay,
    setDates,
    addItem,
    setQty,
    reconcileStockCaps,
    applyAvailabilityFixes,
    removeItem,
    clear,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}

export function cartLineTotal(i: CartItem) {
  return lineTotal(i);
}
