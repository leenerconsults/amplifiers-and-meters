import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { BRAND } from "@/data/site";

const SECTIONS: { title: string; points: string[] }[] = [
  {
    title: "1. Booking & Confirmation",
    points: [
      `A rental request is not a confirmed booking until ${BRAND} confirms availability and the required payment, deposit and verification have been completed.`,
      "Rental dates and times are based on the confirmed pickup and return times.",
      `${BRAND} may decline a request where equipment is unavailable, verification is incomplete, or the proposed use presents an unreasonable risk.`,
    ],
  },
  {
    title: "2. Customer Verification",
    points: [
      `The renter must provide accurate contact and identification information requested by ${BRAND}.`,
      `${BRAND} may request a valid government-issued ID and additional supporting information before releasing equipment.`,
      `For organisations and production companies, ${BRAND} may request company details and identification of the authorised representative collecting the equipment.`,
    ],
  },
  {
    title: "3. Payment & Security Deposit",
    points: [
      `Online checkout collects the rental fee only (day rate × quantity × rental days), paid before release unless ${BRAND} has approved a separate corporate arrangement.`,
      `A refundable security deposit may be required depending on the equipment, rental value and customer profile. When required, the deposit is arranged directly with ${BRAND} (not through online checkout).`,
      "The deposit is returned after inspection and settlement of outstanding charges.",
      `${BRAND} may deduct verified costs for damage, loss, missing accessories, late returns or other agreed charges from the deposit.`,
      `Cancellations and refunds of online rental payments are handled manually by ${BRAND}. Contact the team with your order details.`,
    ],
  },
  {
    title: "4. Technical Representative / On-Site Support",
    points: [
      `For selected rentals, ${BRAND} may require a technical representative to accompany the equipment throughout the rental period.`,
      `Where required, the representative shall remain with the equipment for the agreed duration and venue unless ${BRAND} approves a change in writing.`,
      `A separate supervision, system tech, transport or engineering fee shall apply where requested or required and will be stated before confirmation.`,
      `Equipment must not be transferred to another person or production without the prior approval of ${BRAND}.`,
    ],
  },
  {
    title: "5. Equipment Handover & Inspection",
    points: [
      `Equipment is tested, inspected and documented before release. ${BRAND} may record photographs, serial numbers and accessory checklists.`,
      "The renter should check the equipment at handover and report visible issues before leaving with it.",
      "All listed accessories, flight cases, looms, power cables, antennas, batteries and supplied items must be returned.",
      `${BRAND} may bench-test equipment after return before finalising the inspection.`,
    ],
  },
  {
    title: "6. Damage, Loss & Theft",
    points: [
      "The renter is responsible for the equipment while it is in the renter's custody or control.",
      `The renter must immediately notify ${BRAND} of any damage, loss, theft or suspected theft.`,
      "The renter must not attempt unauthorised repairs or modifications.",
      "The renter may be responsible for reasonable repair or replacement costs and missing accessories, subject to the signed agreement and applicable law.",
    ],
  },
  {
    title: "7. Location & Movement",
    points: [
      `Equipment may only be used at venues and locations disclosed during booking unless ${BRAND} approves a change.`,
      `Equipment must not be transferred to another production, sub-rented or handed to another party without prior written approval from ${BRAND}.`,
    ],
  },
  {
    title: "8. Late Returns & Extensions",
    points: [
      "Equipment must be returned at the agreed date and time.",
      "Extensions must be approved before the original return time.",
      "Late returns may attract additional rental charges, particularly where a delay affects another confirmed booking.",
    ],
  },
  {
    title: "9. Equipment Use",
    points: [
      `Equipment must be used in accordance with manufacturer guidance, safe power practices, and ${BRAND} instructions.`,
      "The renter must take reasonable precautions against moisture, excessive heat, power surges, impact, dust and theft.",
      "Equipment must not be opened, modified, or left unattended.",
    ],
  },
];

export const Route = createFileRoute("/rental-policy")({
  head: () => ({
    meta: [
      { title: `Rental Policy - ${BRAND}` },
      { name: "description", content: `${BRAND} rental policy and booking terms.` },
    ],
  }),
  component: RentalPolicyPage,
});

function RentalPolicyPage() {
  return (
    <Layout>
      <section className="section">
        <div className="container" style={{ maxWidth: "760px" }}>
          <p className="eyebrow">Policy</p>
          <h1
            className="display"
            style={{ fontSize: "clamp(2.2rem, 4.5vw, 3.5rem)", marginTop: "0.85rem" }}
          >
            Rental policy
          </h1>
          <p className="muted mt-4 text-sm leading-relaxed">
            {BRAND} — Rental Policy &amp; Booking Terms.
          </p>
          <p className="muted mt-3 text-sm leading-relaxed">
            Online checkout pays the rental fee and holds inventory for your dates. Deposits, ID
            checks and refunds are handled directly by {BRAND}, not in the payment widget.
          </p>

          <div className="btn-row mt-7">
            <Link to="/quote" className="btn">
              Request a quote
            </Link>
            <Link to="/rent" className="btn btn-ghost">
              Browse equipment
            </Link>
          </div>

          <div className="mt-12 space-y-10 text-[15px] leading-[1.75]">
            {SECTIONS.map((section) => (
              <section key={section.title}>
                <h2 className="display text-xl font-bold text-[var(--navy)]">{section.title}</h2>
                <ul className="muted mt-3 list-disc space-y-2 pl-5">
                  {section.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <div className="panel mt-12 p-5 text-sm leading-relaxed">
            <p className="font-semibold text-[var(--navy)]">Handover Checklist</p>
            <p className="muted mt-2">
              At handoff, {BRAND} may ask you to review and sign the handover checklist (equipment
              schedule, condition notes and acknowledgements). Contact the team if you need terms
              confirmed in advance for your production.
            </p>
          </div>

          <div className="btn-row mt-10">
            <Link to="/rent" className="btn">
              Browse equipment
            </Link>
            <Link to="/contact" className="btn btn-ghost">
              Contact
            </Link>
          </div>
        </div>
      </section>
    </Layout>
  );
}
