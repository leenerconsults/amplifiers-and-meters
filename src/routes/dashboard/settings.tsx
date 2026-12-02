import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { formatDayRate } from "@/data/site";
import { getDashboardSettings, saveDashboardSettings } from "@/fn/settings";
import { DEFAULT_BUNDLE_DISCOUNT_NGN } from "@/lib/cms/bundle";
import { getDashToken } from "@/lib/dash-auth";

export const Route = createFileRoute("/dashboard/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const [amount, setAmount] = useState(String(DEFAULT_BUNDLE_DISCOUNT_NGN));
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const token = getDashToken();
    const settings = await getDashboardSettings({ data: { token } });
    setAmount(String(settings.bundleDiscountNgn));
  }, []);

  useEffect(() => {
    void load()
      .catch((e) => setError(e instanceof Error ? e.message : "Load failed"))
      .finally(() => setLoading(false));
  }, [load]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaved("");
    setBusy(true);
    try {
      const token = getDashToken();
      const n = Math.max(0, Math.round(Number(amount.replace(/,/g, "")) || 0));
      const next = await saveDashboardSettings({
        data: { token, bundleDiscountNgn: n },
      });
      setAmount(String(next.bundleDiscountNgn));
      setSaved("Saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="muted text-sm">{error || "Loading…"}</p>;

  const preview = Math.max(0, Math.round(Number(amount.replace(/,/g, "")) || 0));

  return (
    <div className="max-w-xl space-y-8">
      <div>
        <h2 className="display text-3xl font-bold text-[var(--navy)]">Settings</h2>
        <p className="muted mt-2 text-sm leading-relaxed">
          Pricing rules applied at cart and checkout.
        </p>
      </div>
      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
      {saved ? <p className="text-sm font-medium text-emerald-700">{saved}</p> : null}

      <form onSubmit={onSave} className="panel space-y-5 p-6">
        <div>
          <div className="mono text-[10px] tracking-[0.14em] text-[var(--blue)] uppercase">
            Console + stagebox package
          </div>
          <p className="muted mt-2 text-sm leading-relaxed">
            Optional discount per console + stagebox pair, per rental day. Set to 0 to disable.
          </p>
        </div>
        <label className="block text-[11px] tracking-wide text-[var(--navy)] uppercase">
          Amount (₦ per pair per day)
          <input
            required
            type="number"
            min={0}
            step={100}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="mt-2 w-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm text-[var(--navy)]"
          />
        </label>
        <p className="muted text-xs">
          Preview: {formatDayRate(preview)} off each pair each day
          {preview === 0 ? " (discount off)" : ""}.
        </p>
        <button type="submit" className="btn" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </button>
      </form>
    </div>
  );
}
