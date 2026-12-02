import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { WHATSAPP_URL } from "@/data/site";
import { submitRentalRequest } from "@/fn/submissions";
import { TurnstileField } from "./TurnstileField";

type Props = {
  type?: "quote" | "order";
  title?: string;
  intro?: string;
  initialGearList?: string;
};

export function RentalRequestForm({
  type = "quote",
  title = "Request a quote",
  intro = "Send dates, venue and the audio kit you need. Saved to our dashboard and inbox.",
  initialGearList = "",
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileOn, setTurnstileOn] = useState(false);
  const [done, setDone] = useState<{ id: string; emailSent: boolean; emailNote?: string } | null>(
    null,
  );
  const [form, setForm] = useState({
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    shootDates: "",
    location: "",
    pickupOrDelivery: "Pickup with A&M representative",
    budgetNote: "",
    shootNotes: "",
    gearList: initialGearList,
    policyAccepted: false,
    companyWebsite: "",
  });

  useEffect(() => {
    if (initialGearList) {
      setForm((f) => (f.gearList ? f : { ...f, gearList: initialGearList }));
    }
  }, [initialGearList]);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (turnstileOn && !turnstileToken) {
        throw new Error("Please complete the human check before sending.");
      }
      const res = await submitRentalRequest({
        data: {
          type,
          customerName: form.customerName,
          customerEmail: form.customerEmail,
          customerPhone: form.customerPhone,
          shootDates: form.shootDates,
          location: form.location,
          pickupOrDelivery: form.pickupOrDelivery,
          policyAccepted: form.policyAccepted,
          companyWebsite: form.companyWebsite,
          ...(turnstileToken ? { turnstileToken } : {}),
          ...(form.budgetNote.trim() ? { budgetNote: form.budgetNote.trim() } : {}),
          ...(form.shootNotes.trim() ? { shootNotes: form.shootNotes.trim() } : {}),
          ...(form.gearList.trim() ? { gearList: form.gearList.trim() } : {}),
        },
      });
      setDone({
        id: res.id,
        emailSent: res.emailSent,
        ...(res.emailNote ? { emailNote: res.emailNote } : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="panel p-8 sm:p-10">
        <div className="eyebrow">Received</div>
        <h2 className="display mt-3 text-2xl font-bold text-[var(--navy)] sm:text-3xl">
          We got your request.
        </h2>
        <p className="muted mt-4 text-base leading-relaxed">
          Reference <span className="font-mono text-sm text-[var(--navy)]">{done.id}</span>. The
          team will confirm availability and follow up on email or WhatsApp.
        </p>
        {!done.emailSent ? (
          <p className="muted mt-3 text-sm">
            Saved to our operations queue. You can also message us on WhatsApp with your reference
            for an immediate reply.
          </p>
        ) : null}
        <div className="btn-row mt-8">
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="btn">
            WhatsApp us
          </a>
          <Link to="/rent" className="btn btn-ghost">
            Back to equipment
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="panel p-6 sm:p-9">
      <h2 className="display text-2xl font-bold text-[var(--navy)] sm:text-3xl">{title}</h2>
      <p className="muted mt-2 text-sm leading-relaxed">{intro}</p>

      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        <label className="label sm:col-span-2">
          Full name
          <input
            required
            className="field"
            value={form.customerName}
            onChange={(e) => set("customerName", e.target.value)}
          />
        </label>
        <label className="label">
          Email
          <input
            required
            type="email"
            className="field"
            value={form.customerEmail}
            onChange={(e) => set("customerEmail", e.target.value)}
          />
        </label>
        <label className="label">
          Phone / WhatsApp
          <input
            required
            type="tel"
            className="field"
            value={form.customerPhone}
            onChange={(e) => set("customerPhone", e.target.value)}
          />
        </label>
        <label className="label">
          Show / event dates
          <input
            required
            placeholder="e.g. 12–14 Nov, load-in 7am"
            className="field"
            value={form.shootDates}
            onChange={(e) => set("shootDates", e.target.value)}
          />
        </label>
        <label className="label">
          Venue / location
          <input
            required
            placeholder="City, venue or room"
            className="field"
            value={form.location}
            onChange={(e) => set("location", e.target.value)}
          />
        </label>
        <label className="label sm:col-span-2">
          Pickup or delivery
          <select
            className="field"
            value={form.pickupOrDelivery}
            onChange={(e) => set("pickupOrDelivery", e.target.value)}
          >
            <option>Pickup with A&amp;M representative</option>
            <option>Delivery (client covers transport)</option>
            <option>Not sure yet</option>
          </select>
        </label>
        <label className="label sm:col-span-2">
          Audio gear you need
          <textarea
            required
            rows={3}
            placeholder="e.g. FOH digital console + stagebox, 8ch wireless mics, 4x IEM, PA..."
            className="field"
            value={form.gearList}
            onChange={(e) => set("gearList", e.target.value)}
          />
        </label>
        <label className="label sm:col-span-2">
          Budget or must-haves (optional)
          <input
            className="field"
            value={form.budgetNote}
            onChange={(e) => set("budgetNote", e.target.value)}
          />
        </label>
        <label className="label sm:col-span-2">
          About the production (optional)
          <textarea
            rows={3}
            placeholder="Expected audience, stage plot notes, dry hire or technical support..."
            className="field"
            value={form.shootNotes}
            onChange={(e) => set("shootNotes", e.target.value)}
          />
        </label>
      </div>

      {/* Honeypot */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: "-10000px",
          top: "auto",
          width: 1,
          height: 1,
          overflow: "hidden",
        }}
      >
        <label>
          Company website
          <input
            tabIndex={-1}
            autoComplete="off"
            value={form.companyWebsite}
            onChange={(e) => set("companyWebsite", e.target.value)}
          />
        </label>
      </div>

      <div className="mt-7 border-t border-[var(--line)] pt-6">
        <p className="muted text-xs leading-relaxed">
          Pickup and return happen with an Amplifiers &amp; Meters representative. Delivery
          transport is on the client when requested. You are responsible for loss or damage beyond
          normal wear while gear is in your care.
        </p>
        <label
          className={`mt-4 flex items-start gap-3 border p-4 text-sm leading-snug ${
            form.policyAccepted
              ? "border-[var(--line)] bg-[var(--panel-2)]/50"
              : "border-[var(--danger)]/40 bg-rose-50/70"
          }`}
        >
          <input
            type="checkbox"
            required
            className="mt-1 size-4 accent-[var(--blue)]"
            checked={form.policyAccepted}
            onChange={(e) => set("policyAccepted", e.target.checked)}
          />
          <span>
            <span className="mono text-[var(--danger)] mb-1 block text-[10px] tracking-[0.14em] uppercase">
              Required · Rental policy
            </span>
            I accept the{" "}
            <Link
              to="/rental-policy"
              className="font-semibold text-[var(--navy)] underline underline-offset-2 hover:text-[var(--blue)]"
            >
              rental policy
            </Link>
            . Online payment (when used) covers the rental fee only. Deposits and refunds are
            handled directly with Amplifiers &amp; Meters.
          </span>
        </label>
      </div>

      <TurnstileField
        className="mt-6"
        onToken={setTurnstileToken}
        onExpire={() => setTurnstileToken("")}
        onReady={setTurnstileOn}
      />

      {error ? <p className="text-[var(--danger)] mt-4 text-sm font-medium">{error}</p> : null}

      <button
        type="submit"
        className="btn mt-7 w-full sm:w-auto"
        disabled={busy || (turnstileOn && !turnstileToken)}
      >
        {busy ? "Sending…" : type === "quote" ? "Send quote request" : "Submit request"}
      </button>
    </form>
  );
}
