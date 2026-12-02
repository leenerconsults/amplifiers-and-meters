import { Link } from "@tanstack/react-router";
import { WHATSAPP_URL } from "@/data/site";
import type { AvailabilityLine } from "@/lib/cms/availability";

type Props = {
  ok: boolean | null;
  lines: AvailabilityLine[];
  dayCount: number;
  error?: string;
  onClamp: (productId: string) => void;
  onRemove: (productId: string) => void;
  onClampAll: () => void;
  onFocusDates?: () => void;
};

export function AvailabilityRecovery({
  ok,
  lines,
  dayCount,
  error,
  onClamp,
  onRemove,
  onClampAll,
  onFocusDates,
}: Props) {
  if (error) {
    return (
      <div className="border border-rose-200 bg-rose-50 p-4 text-sm">
        <p className="font-medium text-rose-800">{error}</p>
        <p className="text-[var(--muted)] mt-2 text-xs">
          Check your dates, or{" "}
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--blue)] underline"
          >
            WhatsApp the team
          </a>
          .
        </p>
      </div>
    );
  }

  if (ok === null) return null;

  if (ok) {
    return (
      <p className="mt-2 text-sm font-medium text-emerald-700">
        Kit looks available for {dayCount} day{dayCount === 1 ? "" : "s"}.
      </p>
    );
  }

  const short = lines.filter((l) => !l.ok);
  const canClampAny = short.some((l) => l.available > 0);
  const allZero = short.length > 0 && short.every((l) => l.available <= 0);

  return (
    <div className="mt-3 space-y-4 border border-amber-300 bg-amber-50 p-4">
      <div>
        <p className="text-sm font-semibold text-amber-950">This kit doesn’t fit these dates.</p>
        <p className="mt-1 text-xs leading-relaxed text-amber-900">
          {allZero
            ? "Nothing free for the short items below. Change dates or remove them."
            : "Drop qty to what’s free, remove a line or pick other dates."}
        </p>
      </div>

      <ul className="space-y-3">
        {short.map((line) => (
          <li key={line.productId} className="border-t border-amber-200 pt-3 first:border-0 first:pt-0">
            <p className="text-sm text-amber-950">
              <span className="font-medium">{line.name}</span>
              <span className="text-amber-800">
                {" "}
                · need {line.requested}, {line.available} free
                {line.stock > 0 ? ` · ${line.stock} in stock` : ""}
              </span>
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {line.available > 0 ? (
                <button
                  type="button"
                  className="btn-ghost border border-amber-300 px-2.5 py-1.5 text-[11px]"
                  onClick={() => onClamp(line.productId)}
                >
                  Set qty to {line.available}
                </button>
              ) : null}
              <button
                type="button"
                className="btn-ghost border border-amber-300 px-2.5 py-1.5 text-[11px]"
                onClick={() => onRemove(line.productId)}
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-2 border-t border-amber-200 pt-3">
        {canClampAny ? (
          <button type="button" className="btn px-3 py-2 text-[11px]" onClick={onClampAll}>
            Fix all (set to free)
          </button>
        ) : null}
        {onFocusDates ? (
          <button
            type="button"
            className="btn-ghost border border-amber-300 px-3 py-2 text-[11px]"
            onClick={onFocusDates}
          >
            Change dates
          </button>
        ) : null}
        <Link to="/quote" className="btn-ghost border border-amber-300 px-3 py-2 text-[11px]">
          Request a quote
        </Link>
        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-ghost border border-amber-300 px-3 py-2 text-[11px]"
        >
          WhatsApp
        </a>
      </div>
    </div>
  );
}
