import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { RentalRequestForm } from "@/components/RentalRequestForm";
import { Reveal } from "@/components/Reveal";

export const Route = createFileRoute("/quote")({
  head: () => ({
    meta: [
      { title: "Get a Quote - Amplifiers & Meters" },
      {
        name: "description",
        content:
          "Request an audio rental quote from Amplifiers & Meters. Tell us dates, venue and kit and we will confirm availability.",
      },
    ],
  }),
  component: QuotePage,
});

function QuotePage() {
  return (
    <Layout>
      <section className="section">
        <div className="container" style={{ maxWidth: "760px" }}>
          <Reveal>
            <p className="eyebrow">Quotes</p>
            <h1
              className="display"
              style={{ fontSize: "clamp(2.4rem, 5vw, 3.8rem)", marginTop: "0.85rem" }}
            >
              Tell us the job.
              <br />
              <span style={{ color: "var(--blue)" }}>We price the kit.</span>
            </h1>
            <p className="muted" style={{ marginTop: "1rem", maxWidth: "36rem" }}>
              Best for multi-day productions, full PA/RF packages or when you are still specifying
              systems. Browse{" "}
              <Link to="/rent" className="text-[var(--blue)] underline underline-offset-2">
                available equipment
              </Link>{" "}
              first if you already have a kit list.
            </p>
          </Reveal>
          <div className="mt-8">
            <RentalRequestForm type="quote" />
          </div>
        </div>
      </section>
    </Layout>
  );
}
