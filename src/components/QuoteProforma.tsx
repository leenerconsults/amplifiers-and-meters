import { useEffect, useState } from "react";
import logoLight from "@/assets/logo-light.png";
import {
  BANK_TRANSFER_DETAILS,
  type BankTransferDetails,
  BRAND,
  EMAIL,
  formatDayRate,
  PHONE_DISPLAY,
  POSITIONING,
} from "@/data/site";
import { getPublicBusinessConfig } from "@/fn/settings";
import type { CmsOrder } from "@/lib/cms/types";
import { lineTotalNgn, quoteTotalNgn } from "@/lib/quote-doc";

type Props = {
  order: CmsOrder;
  bankDetails?: BankTransferDetails;
};

/** Printable quote / proforma block (use with window.print). */
export function QuoteProforma({ order, bankDetails }: Props) {
  const [runtimeBank, setRuntimeBank] = useState<BankTransferDetails>(
    bankDetails ?? BANK_TRANSFER_DETAILS,
  );
  const [contactEmail, setContactEmail] = useState(EMAIL);
  const [phoneDisplay, setPhoneDisplay] = useState(PHONE_DISPLAY);

  useEffect(() => {
    if (bankDetails) {
      setRuntimeBank(bankDetails);
      return;
    }
    let cancelled = false;
    void getPublicBusinessConfig()
      .then((cfg) => {
        if (cancelled) return;
        setRuntimeBank(cfg.bank);
        setContactEmail(cfg.email);
        setPhoneDisplay(cfg.phoneDisplay);
      })
      .catch(() => {
        /* keep static fallback */
      });
    return () => {
      cancelled = true;
    };
  }, [bankDetails]);

  const total = order.totalNgn || quoteTotalNgn(order.items);
  const issued = new Date(order.createdAt).toLocaleDateString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <article className="quote-proforma bg-white text-black">
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-neutral-200 pb-6">
        <div>
          <img src={logoLight} alt={BRAND} className="h-10 w-auto" />
          <p className="mt-3 text-xs leading-relaxed text-neutral-600">
            {POSITIONING}
            <br />
            {contactEmail} · {phoneDisplay}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-neutral-500 uppercase">
            Quote / Proforma
          </p>
          <p className="mt-1 font-mono text-sm">{order.id}</p>
          <p className="mt-2 text-xs text-neutral-600">Issued {issued}</p>
        </div>
      </header>

      <section className="mt-6 grid gap-6 sm:grid-cols-2">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.14em] text-neutral-500 uppercase">
            Bill to
          </p>
          <p className="mt-2 text-sm font-semibold">{order.customerName}</p>
          <p className="text-sm text-neutral-700">{order.customerEmail}</p>
          <p className="text-sm text-neutral-700">{order.customerPhone}</p>
          {order.location ? (
            <p className="mt-2 text-sm text-neutral-700">Venue: {order.location}</p>
          ) : null}
        </div>
        <div>
          <p className="text-[10px] font-semibold tracking-[0.14em] text-neutral-500 uppercase">
            Rental window
          </p>
          <p className="mt-2 text-sm text-neutral-800">
            {order.startDate && order.endDate
              ? `${order.startDate} → ${order.endDate}`
              : order.shootDates || "Dates TBC"}
          </p>
          {order.pickupOrDelivery ? (
            <p className="mt-2 text-sm text-neutral-700">Handoff: {order.pickupOrDelivery}</p>
          ) : null}
        </div>
      </section>

      <table className="mt-8 w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-neutral-300 text-[10px] tracking-[0.12em] text-neutral-500 uppercase">
            <th className="py-2 pr-2 font-semibold">Item</th>
            <th className="py-2 pr-2 font-semibold">Qty</th>
            <th className="py-2 pr-2 font-semibold">Days</th>
            <th className="py-2 pr-2 font-semibold">Rate / day</th>
            <th className="py-2 text-right font-semibold">Line total</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, i) => (
            <tr key={i} className="border-b border-neutral-100 align-top">
              <td className="py-3 pr-2 font-medium">{item.name}</td>
              <td className="py-3 pr-2 font-mono text-xs">{item.qty}</td>
              <td className="py-3 pr-2 font-mono text-xs">{item.days}</td>
              <td className="py-3 pr-2 font-mono text-xs">{formatDayRate(item.dayRate)}</td>
              <td className="py-3 text-right font-mono text-xs">
                {formatDayRate(lineTotalNgn(item))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 flex justify-end">
        <div className="min-w-[200px] border-t border-neutral-300 pt-3 text-right">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-neutral-500 uppercase">
            Total
          </p>
          <p className="mt-1 text-2xl font-bold tracking-tight">{formatDayRate(total)}</p>
        </div>
      </div>

      <section className="mt-8 rounded border border-neutral-200 bg-neutral-50 p-4">
        <p className="text-[10px] font-semibold tracking-[0.14em] text-neutral-500 uppercase">
          Bank transfer
        </p>
        <dl className="mt-3 grid gap-1.5 text-sm text-neutral-800 sm:grid-cols-2">
          <div>
            <dt className="text-[11px] text-neutral-500">Bank</dt>
            <dd className="font-medium">{runtimeBank.bankName}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-neutral-500">Account name</dt>
            <dd className="font-medium">{runtimeBank.accountName}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-[11px] text-neutral-500">Account number</dt>
            <dd className="font-mono text-base font-semibold tracking-wide">
              {runtimeBank.accountNumber}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-neutral-600">
          {runtimeBank.configured
            ? `Please use quote ID (${order.id}) as your transfer reference and send proof of payment to ${contactEmail}.`
            : runtimeBank.note}
        </p>
      </section>

      {order.budgetNote ? (
        <p className="mt-8 text-sm leading-relaxed text-neutral-700">
          <span className="font-semibold">Note: </span>
          {order.budgetNote}
        </p>
      ) : null}

      <footer className="mt-10 border-t border-neutral-200 pt-4 text-xs leading-relaxed text-neutral-500">
        This is a quote / proforma for planning and confirmation. Bank transfer or online payment
        (when used) covers the rental fee only. Deposits, refunds and final terms follow the{" "}
        {BRAND} rental policy. Confirm availability before paying.
      </footer>
    </article>
  );
}
