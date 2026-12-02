import { useEffect, useState } from "react";

type Props = {
  value: number;
  max: number;
  onChange: (qty: number) => void;
  className?: string;
};

export function CartQtyInput({ value, max, onChange, className = "" }: Props) {
  const cap = Math.max(1, max);
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  function commit(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) {
      setDraft(String(value));
      return;
    }
    const n = Number(trimmed);
    if (!Number.isFinite(n)) {
      setDraft(String(value));
      return;
    }
    const next = Math.max(1, Math.min(cap, Math.floor(n)));
    setDraft(String(next));
    if (next !== value) onChange(next);
  }

  return (
    <div className={`inline-flex items-center gap-1 ${className}`}>
      <button
        type="button"
        aria-label="Decrease quantity"
        className="flex h-9 w-9 items-center justify-center border border-[var(--line)] bg-white text-lg leading-none text-[var(--text)] hover:bg-[var(--panel-2)] disabled:opacity-40"
        disabled={value <= 1}
        onClick={() => onChange(Math.max(1, value - 1))}
      >
        −
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label="Quantity"
        value={draft}
        onChange={(e) => {
          const next = e.target.value.replace(/[^\d]/g, "");
          setDraft(next);
        }}
        onBlur={() => commit(draft)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.currentTarget.blur();
          }
        }}
        className="w-14 border border-[var(--line)] bg-white px-2 py-1.5 text-center text-sm tabular-nums text-[var(--text)]"
      />
      <button
        type="button"
        aria-label="Increase quantity"
        className="flex h-9 w-9 items-center justify-center border border-[var(--line)] bg-white text-lg leading-none text-[var(--text)] hover:bg-[var(--panel-2)] disabled:opacity-40"
        disabled={value >= cap}
        onClick={() => onChange(Math.min(cap, value + 1))}
      >
        +
      </button>
    </div>
  );
}
