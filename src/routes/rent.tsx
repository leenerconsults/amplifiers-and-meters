import { createFileRoute, Link } from "@tanstack/react-router";
import { EquipmentLocker } from "@/components/EquipmentLocker";
import { Layout } from "@/components/Layout";

export const Route = createFileRoute("/rent")({
  head: () => ({
    meta: [{ title: "Rent Equipment - Amplifiers & Meters" }],
  }),
  component: RentPage,
});

function RentPage() {
  return (
    <Layout>
      <section className="section" style={{ paddingBottom: "1rem" }}>
        <div className="container">
          <p className="eyebrow">Rent equipment</p>
          <h1
            className="display"
            style={{ fontSize: "clamp(2.4rem, 5vw, 4rem)", marginTop: "0.85rem" }}
          >
            Audio inventory for
            <br />
            working productions.
          </h1>
          <p className="muted" style={{ marginTop: "1rem", maxWidth: "42rem" }}>
            Browse available equipment, check dates, add to cart, or request a tailored quote.
            Bookings accept our{" "}
            <Link to="/rental-policy" className="text-[var(--blue)] underline underline-offset-2">
              rental policy
            </Link>
            .
          </p>
        </div>
      </section>
      <EquipmentLocker />
    </Layout>
  );
}
