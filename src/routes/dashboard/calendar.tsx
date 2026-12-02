import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getDashboardCalendar } from "@/fn/calendar";
import { bookingsTouchingDay, type CalendarBooking } from "@/lib/cms/availability";
import { getDashToken } from "@/lib/dash-auth";

export const Route = createFileRoute("/dashboard/calendar")({
  component: CalendarPage,
});

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function CalendarPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [bookings, setBookings] = useState<CalendarBooking[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const token = getDashToken();
    const res = await getDashboardCalendar({ data: { token, year, month } });
    setBookings(res.bookings);
  }, [year, month]);

  useEffect(() => {
    void load().catch((e) => setError(e instanceof Error ? e.message : "Load failed"));
  }, [load]);

  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);
  const dayBookings = selected ? bookingsTouchingDay(bookings, selected) : [];

  function shiftMonth(delta: number) {
    const d = new Date(year, month - 1 + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
    setSelected(null);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="display text-3xl font-bold text-[var(--navy)]">Calendar</h2>
          <p className="muted mt-2 max-w-xl text-sm leading-relaxed">
            Pending and paid rentals hold stock for their date range. Cancel an order to free
            units.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className="btn btn-ghost px-3 py-2 text-xs" onClick={() => shiftMonth(-1)}>
            Prev
          </button>
          <div className="display min-w-[140px] text-center text-lg font-bold text-[var(--navy)]">
            {monthName(month)} {year}
          </div>
          <button type="button" className="btn btn-ghost px-3 py-2 text-xs" onClick={() => shiftMonth(1)}>
            Next
          </button>
        </div>
      </div>

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="border border-[var(--line)] bg-white">
          <div className="grid grid-cols-7 border-b border-[var(--line)] bg-[var(--bg)]">
            {WEEKDAYS.map((d) => (
              <div
                key={d}
                className="mono muted px-1 py-2 text-center text-[10px] tracking-wider uppercase"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((cell, idx) => {
              if (!cell) {
                return (
                  <div key={`e-${idx}`} className="min-h-[72px] border-t border-r border-[var(--line)]" />
                );
              }
              const touching = bookingsTouchingDay(bookings, cell);
              const isSelected = selected === cell;
              return (
                <button
                  key={cell}
                  type="button"
                  onClick={() => setSelected(cell)}
                  className={`min-h-[72px] border-t border-r border-[var(--line)] p-2 text-left transition-colors ${
                    isSelected ? "bg-[var(--blue-dim)]" : "hover:bg-[var(--bg)]"
                  }`}
                >
                  <div className="text-sm font-medium text-[var(--navy)]">
                    {Number(cell.slice(-2))}
                  </div>
                  {touching.length ? (
                    <div className="mt-1 space-y-0.5">
                      {touching.slice(0, 2).map((b) => (
                        <div
                          key={b.orderId}
                          className={`truncate text-[10px] ${
                            b.status === "paid"
                              ? "font-medium text-[var(--blue)]"
                              : "text-[var(--muted)]"
                          }`}
                        >
                          {b.customerName}
                        </div>
                      ))}
                      {touching.length > 2 ? (
                        <div className="muted text-[10px]">+{touching.length - 2}</div>
                      ) : null}
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel p-5">
          <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
            {selected || "Select a day"}
          </div>
          {!selected ? (
            <p className="muted mt-4 text-sm">Click a day to see who has gear booked.</p>
          ) : dayBookings.length === 0 ? (
            <p className="muted mt-4 text-sm">No active holds on this day.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {dayBookings.map((b) => (
                <li key={b.orderId} className="border-b border-[var(--line)] pb-4 text-sm last:border-0">
                  <div className="mono muted text-[10px] tracking-wider uppercase">
                    {b.status} · {b.orderId}
                  </div>
                  <div className="mt-1 font-semibold text-[var(--navy)]">{b.customerName}</div>
                  <div className="muted mt-1 text-xs">
                    {b.startDate} → {b.endDate}
                  </div>
                  <ul className="muted mt-2 space-y-0.5 text-xs">
                    {b.items.map((i, idx) => (
                      <li key={idx}>
                        {i.qty}× {i.name}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 border-t border-[var(--line)] pt-4">
            <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
              This month
            </div>
            <p className="mt-2 text-sm text-[var(--navy)]">{bookings.length} active booking(s)</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function monthName(m: number) {
  return new Date(2000, m - 1, 1).toLocaleString("en", { month: "long" });
}

function buildMonthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mondayIndex = (first.getUTCDay() + 6) % 7;
  const cells: (string | null)[] = [];
  for (let i = 0; i < mondayIndex; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push(ymd);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
