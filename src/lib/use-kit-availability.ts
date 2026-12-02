import { useEffect, useMemo, useState } from "react";
import { checkAvailability } from "@/fn/calendar";
import type { AvailabilityLine } from "@/lib/cms/availability";

type Item = { productId: string; name: string; qty: number };

export function useKitAvailability(
  items: Item[],
  startDate: string,
  endDate: string,
) {
  const [ok, setOk] = useState<boolean | null>(null);
  const [lines, setLines] = useState<AvailabilityLine[]>([]);
  const [dayCount, setDayCount] = useState(0);
  const [error, setError] = useState("");

  const itemsKey = useMemo(
    () => items.map((i) => `${i.productId}:${i.qty}:${i.name}`).join("|"),
    [items],
  );

  useEffect(() => {
    if (!items.length || !startDate || !endDate) {
      setOk(null);
      setLines([]);
      setDayCount(0);
      setError("");
      return;
    }
    let cancelled = false;
    const snapshot = items.map((i) => ({
      productId: i.productId,
      name: i.name,
      qty: i.qty,
    }));
    void checkAvailability({
      data: {
        startDate,
        endDate,
        items: snapshot,
      },
    })
      .then((res) => {
        if (cancelled) return;
        setOk(res.ok);
        setLines(res.lines);
        setDayCount(res.days.length);
        setError("");
      })
      .catch((e) => {
        if (cancelled) return;
        setOk(false);
        setLines([]);
        setDayCount(0);
        setError(e instanceof Error ? e.message : "Could not check availability");
      });
    return () => {
      cancelled = true;
    };
    // itemsKey encodes items identity + qty
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional
  }, [itemsKey, startDate, endDate]);

  return { ok, lines, dayCount, error };
}
