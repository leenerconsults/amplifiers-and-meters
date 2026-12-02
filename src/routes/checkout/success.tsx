import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { WHATSAPP_URL } from "@/data/site";

type SuccessSearch = { orderId?: string };

export const Route = createFileRoute("/checkout/success")({
  validateSearch: (search: Record<string, unknown>): SuccessSearch => {
    const raw = search["orderId"];
    if (typeof raw === "string" && raw.length > 0) return { orderId: raw };
    return {};
  },
  head: () => ({
    meta: [{ title: "Payment received - Amplifiers & Meters" }],
  }),
  component: SuccessPage,
});

function SuccessPage() {
  const { orderId } = Route.useSearch();

  return (
    <Layout>
      <section className="section">
        <div className="container max-w-xl text-center">
          <div className="mono text-[10px] tracking-[0.16em] text-[var(--blue)] uppercase">
            Confirmed
          </div>
          <h1 className="display mt-4 text-[clamp(2.2rem,5vw,3.4rem)] font-bold text-[var(--navy)]">
            You are booked in.
          </h1>
          <p className="muted mt-5 text-[15px] leading-[1.7]">
            Payment came through
            {orderId ? (
              <>
                {" "}
                for <span className="mono text-sm font-medium text-[var(--navy)]">{orderId}</span>
              </>
            ) : null}
            . We will confirm handoff details on email or WhatsApp.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="btn">
              WhatsApp the team
            </a>
            <Link to="/rent" className="btn btn-ghost">
              Back to equipment
            </Link>
          </div>
        </div>
      </section>
    </Layout>
  );
}
