import { createFileRoute } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { RentalRequestForm } from "@/components/RentalRequestForm";
import { EMAIL } from "@/data/site";

type ContactSearch = {
  solution?: string;
  category?: string;
  notes?: string;
};

export const Route = createFileRoute("/contact")({
  validateSearch: (search: Record<string, unknown>): ContactSearch => ({
    ...(typeof search.solution === "string" && search.solution ? { solution: search.solution } : {}),
    ...(typeof search.category === "string" && search.category ? { category: search.category } : {}),
    ...(typeof search.notes === "string" && search.notes ? { notes: search.notes } : {}),
  }),
  head: () => ({
    meta: [{ title: "Contact - Amplifiers & Meters" }],
  }),
  component: ContactPage,
});

function buildInitialNeed(search: ContactSearch) {
  const lines: string[] = [];
  if (search.solution) lines.push(`Solution: ${search.solution}`);
  if (search.category) lines.push(`Category: ${search.category}`);
  if (search.notes) lines.push(search.notes);
  if (search.solution && !search.notes) lines.push("Kit / notes:");
  return lines.join("\n");
}

function ContactPage() {
  const search = Route.useSearch();
  const initialGearList = buildInitialNeed(search);
  const solution = search.solution || search.category || "";

  return (
    <Layout>
      <section className="section">
        <div className="container" style={{ maxWidth: "760px" }}>
          <p className="eyebrow">Contact / request a quote</p>
          <h1
            className="display"
            style={{ fontSize: "clamp(2.4rem, 5vw, 3.8rem)", marginTop: "0.85rem" }}
          >
            Tell us what
            <br />
            the show needs.
          </h1>
          <p className="muted" style={{ marginTop: "1rem" }}>
            {solution
              ? `You started from ${solution}. Add dates and details below and we will confirm availability.`
              : "Send a list or describe the production. We confirm availability and recommend the right solution."}{" "}
            Or email{" "}
            <a href={`mailto:${EMAIL}`} style={{ color: "var(--blue)" }}>
              {EMAIL}
            </a>
            .
          </p>

          {solution ? (
            <div
              className="mono"
              style={{
                display: "inline-flex",
                marginTop: "1.25rem",
                padding: "0.45rem 0.75rem",
                border: "1px solid var(--line)",
                background: "var(--blue-dim)",
                color: "var(--blue)",
                fontSize: "0.68rem",
              }}
            >
              Planning: {solution}
            </div>
          ) : null}

          <div className="mt-6">
            <RentalRequestForm type="quote" initialGearList={initialGearList} />
          </div>
        </div>
      </section>
    </Layout>
  );
}
