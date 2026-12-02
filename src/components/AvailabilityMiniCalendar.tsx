import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { getMonthAvailability } from "@/fn/calendar";
import type { DayAvailabilityTone, MonthDayAvailability } from "@/lib/cms/availability";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

type Props = {
  items: { productId: string; qty: number }[];
  startDate: string;
  endDate: string;
  onSelectRange: (start: string, end: string) => void;
  title?: string;
  onClose?: () => void;
  compact?: boolean;
  solid?: boolean;
};

export function AvailabilityMiniCalendar({
  items,
  startDate,
  endDate,
  onSelectRange,
  title = "Availability",
  onClose,
  compact = false,
  solid = false,
}: Props) {
  const seed = startDate || endDate;
  const seedDate = seed ? new Date(seed + "T00:00:00") : new Date();
  const [year, setYear] = useState(seedDate.getFullYear());
  const [month, setMonth] = useState(seedDate.getMonth() + 1);
  const [days, setDays] = useState<MonthDayAvailability[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pickStart, setPickStart] = useState<string | null>(null);

  const itemKey = useMemo(
    () => items.map((i) => `${i.productId}:${i.qty}`).join("|"),
    [items],
  );

  useEffect(() => {
    if (!items.length) {
      setDays([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    void getMonthAvailability({
      data: { year, month, items },
    })
      .then((res) => {
        if (cancelled) return;
        setDays(res.days);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Could not load calendar");
        setDays([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- itemKey encodes items
  }, [year, month, itemKey]);

  const byDate = useMemo(() => {
    const map = new Map<string, MonthDayAvailability>();
    for (const d of days) map.set(d.date, d);
    return map;
  }, [days]);

  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);

  function shiftMonth(delta: number) {
    const d = new Date(year, month - 1 + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
    setPickStart(null);
  }

  function onDayClick(date: string, tone: DayAvailabilityTone) {
    if (tone === "past") return;
    if (!pickStart || date < pickStart) {
      setPickStart(date);
      onSelectRange(date, date);
      return;
    }
    onSelectRange(pickStart, date);
    setPickStart(null);
  }

  return (
    <div
      className={`border border-[var(--line)] shadow-[0_20px_50px_rgba(12,26,58,0.16)] ${
        solid ? "bg-white" : "bg-[var(--panel)]"
      } ${compact ? "w-[min(100%,290px)] p-3.5" : "max-w-sm p-4"}`}
      role="dialog"
      aria-modal={Boolean(onClose)}
      aria-label={title}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="mono text-[var(--blue)] text-[10px] tracking-[0.14em] uppercase">
            {title}
          </div>
          {!compact ? (
            <p className="text-[var(--muted)] mt-1 text-[11px] leading-relaxed">
              Start day, then end. Green fits · amber tight · red out.
            </p>
          ) : (
            <p className="text-[var(--muted)] mt-0.5 text-[10px]">Tap start → end</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            className="text-[var(--muted)] hover:text-[var(--navy)] px-1.5 py-0.5 text-xs"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
          >
            ‹
          </button>
          <span className="display min-w-[72px] text-center text-xs font-bold text-[var(--navy)]">
            {monthName(month)} {String(year).slice(2)}
          </span>
          <button
            type="button"
            className="text-[var(--muted)] hover:text-[var(--navy)] px-1.5 py-0.5 text-xs"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
          >
            ›
          </button>
          {onClose ? (
            <button
              type="button"
              className="ml-1 border border-[var(--line)] p-1.5 text-[var(--text)] hover:bg-[var(--panel-2)]"
              onClick={onClose}
              aria-label="Close calendar"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {error ? <p className="text-[var(--danger)] mt-2 text-[10px]">{error}</p> : null}
      {loading ? <p className="text-[var(--muted)] mt-2 text-[10px]">Loading…</p> : null}

      <div className="mt-3 grid grid-cols-7 gap-0.5">
        {WEEKDAYS.map((d, i) => (
          <div
            key={`${d}-${i}`}
            className="mono text-[var(--muted)] py-0.5 text-center text-[9px] tracking-wider uppercase"
          >
            {d}
          </div>
        ))}
        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`e-${idx}`} className="size-8" />;
          }
          const info = byDate.get(cell);
          const tone = info?.tone ?? "past";
          const inRange = startDate && endDate && cell >= startDate && cell <= endDate;
          const isEdge = cell === startDate || cell === endDate;
          return (
            <button
              key={cell}
              type="button"
              disabled={tone === "past"}
              onClick={() => onDayClick(cell, tone)}
              title={`${cell} · ${toneLabel(tone)}${info ? ` · ${info.freeMin} free` : ""}`}
              className={`size-8 rounded-sm text-[10px] font-medium transition-opacity ${toneClass(tone)} ${
                tone === "past" ? "cursor-not-allowed opacity-35" : "hover:opacity-90"
              } ${inRange ? "ring-1 ring-[var(--navy)]/40" : ""} ${
                isEdge ? "ring-2 ring-[var(--blue)]" : ""
              }`}
            >
              {Number(cell.slice(-2))}
            </button>
          );
        })}
      </div>

      <ul className="text-[var(--muted)] mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[9px]">
        <li className="flex items-center gap-1">
          <span className="inline-block size-2 rounded-sm bg-emerald-500/70" />
          Available
        </li>
        <li className="flex items-center gap-1">
          <span className="inline-block size-2 rounded-sm bg-amber-500/70" />
          Limited
        </li>
        <li className="flex items-center gap-1">
          <span className="inline-block size-2 rounded-sm bg-rose-500/70" />
          Out
        </li>
      </ul>
    </div>
  );
}

function toneClass(tone: DayAvailabilityTone) {
  switch (tone) {
    case "ok":
      return "bg-emerald-100 text-emerald-900 hover:bg-emerald-200";
    case "limited":
      return "bg-amber-100 text-amber-900 hover:bg-amber-200";
    case "unavailable":
      return "bg-rose-100 text-rose-900";
    default:
      return "bg-transparent text-[var(--muted)]";
  }
}

function toneLabel(tone: DayAvailabilityTone) {
  switch (tone) {
    case "ok":
      return "available";
    case "limited":
      return "limited";
    case "unavailable":
      return "unavailable";
    default:
      return "past";
  }
}

function monthName(m: number) {
  return new Date(2000, m - 1, 1).toLocaleString("en", { month: "short" });
}

function buildMonthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mondayIndex = (first.getUTCDay() + 6) % 7;
  const cells: (string | null)[] = [];
  for (let i = 0; i < mondayIndex; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
