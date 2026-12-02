import catConsoles from "@/assets/cat-consoles.jpg";
import catSpeakers from "@/assets/cat-speakers.jpg";
import catWireless from "@/assets/cat-wireless.jpg";
import heroFoh from "@/assets/hero-foh.jpg";
import prepCases from "@/assets/prep-cases.jpg";
import solBroadcast from "@/assets/sol-broadcast.jpg";

export const BRAND = "Amplifiers & Meters";
export const BRAND_SHORT = "A&M";
export const TAGLINE = "Professional audio. Ready for the show.";
export const POSITIONING = "Professional Audio Rental & Technical Solutions";
export const SUPPORT =
  "Professional Equipment. Reliable Service. Technical Expertise.";

function envPublic(key: string): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const fromVite = metaEnv?.[key]?.trim();
  if (fromVite) return fromVite;
  if (typeof process !== "undefined") {
    const fromProcess = process.env[key]?.trim();
    if (fromProcess) return fromProcess;
  }
  return "";
}

/** Placeholder until client shares live contacts */
export const WHATSAPP = envPublic("VITE_WHATSAPP_NUMBER") || "2348000000000";
export const EMAIL = envPublic("VITE_CONTACT_EMAIL") || "info@amplifiersandmeters.com";
export const PHONE_DISPLAY = envPublic("VITE_PHONE_DISPLAY") || "+234";
export const SITE_URL = envPublic("VITE_SITE_URL") || "https://amplifiersandmeters.com";

export const whatsappHref = (msg?: string) =>
  `https://wa.me/${WHATSAPP}${msg ? `?text=${encodeURIComponent(msg)}` : ""}`;

export const WHATSAPP_URL = whatsappHref();

export function formatNgn(amount: number) {
  return `₦${Math.round(amount).toLocaleString("en-NG")}`;
}

export function formatDayRate(rate: number) {
  return formatNgn(rate);
}

export type BankTransferDetails = {
  configured: boolean;
  bankName: string;
  accountName: string;
  accountNumber: string;
  note: string;
};

/**
 * Placeholder bank transfer block for proforma quotes until client provides live account details.
 * Never guess or copy another business's banking information.
 */
const ENV_BANK_NAME = envPublic("VITE_BANK_NAME");
const ENV_BANK_ACCOUNT_NAME = envPublic("VITE_BANK_ACCOUNT_NAME");
const ENV_BANK_ACCOUNT_NUMBER = envPublic("VITE_BANK_ACCOUNT_NUMBER");
const ENV_BANK_CONFIGURED = Boolean(
  ENV_BANK_NAME && ENV_BANK_ACCOUNT_NAME && ENV_BANK_ACCOUNT_NUMBER,
);

export const BANK_TRANSFER_DETAILS: BankTransferDetails = {
  configured: ENV_BANK_CONFIGURED,
  bankName: ENV_BANK_NAME || "Bank name TBC",
  accountName: ENV_BANK_ACCOUNT_NAME || "Account name TBC",
  accountNumber: ENV_BANK_ACCOUNT_NUMBER || "Account number TBC",
  note: "Confirm Amplifiers & Meters bank transfer details directly before sending payment.",
};

export const EQUIPMENT_CATEGORIES = [
  { slug: "consoles", name: "Consoles", blurb: "Digital FOH & monitor desks." },
  { slug: "stageboxes", name: "Stageboxes", blurb: "Digital snakes and I/O." },
  { slug: "microphones", name: "Microphones", blurb: "Wired mics for every source." },
  { slug: "wireless", name: "Wireless", blurb: "RF systems that stay clean." },
  { slug: "iem", name: "IEM", blurb: "In-ear monitoring for artists." },
  { slug: "speakers", name: "Speakers", blurb: "PA and fill systems." },
  { slug: "amplifiers", name: "Amplifiers", blurb: "Power for the system." },
  { slug: "monitoring", name: "Monitoring", blurb: "Wedges and stage monitor." },
  { slug: "signal", name: "Signal & Connectivity", blurb: "Networking and distribution." },
  { slug: "comms", name: "Communications", blurb: "Clear show communications." },
  { slug: "accessories", name: "Accessories", blurb: "Stands, cases, cabling." },
] as const;

export const CATEGORY_IMAGES: Record<string, string> = {
  Consoles: catConsoles,
  Stageboxes: prepCases,
  Microphones: solBroadcast,
  Wireless: catWireless,
  IEM: catWireless,
  Speakers: catSpeakers,
  Amplifiers: prepCases,
  Monitoring: catSpeakers,
  "Signal & Connectivity": heroFoh,
  Communications: solBroadcast,
  Accessories: prepCases,
};

export function resolveProductImage(url: string, categoryName?: string): string {
  const trimmed = url.trim();
  if (trimmed) return trimmed;
  if (categoryName && CATEGORY_IMAGES[categoryName]) {
    return CATEGORY_IMAGES[categoryName];
  }
  return catConsoles;
}

export const SOLUTIONS = [
  {
    slug: "concerts",
    name: "Concerts",
    blurb: "Arena and outdoor show systems built for pressure.",
    body: "From club dates to arenas, A&M supplies FOH and monitor consoles, PA, wireless and IEM packages sized for the room and the bill. We help you lock the right system early, prep it properly, and keep show day focused on the performance, not chasing boxes.",
  },
  {
    slug: "churches",
    name: "Churches",
    blurb: "Worship and conference audio that serves the room.",
    body: "Worship services, conferences and special programmes need clarity, consistency and gear that the team can trust. A&M provides consoles, wireless, monitoring and full system packages for services and events, plus guidance so volunteers and tech teams are not left guessing on the day.",
  },
  {
    slug: "corporate",
    name: "Corporate",
    blurb: "Clean, reliable systems for brand moments.",
    body: "Launches, town halls, panels and brand experiences need audio that disappears into the event. We put together discreet, reliable kits (speech, playback, wireless and reinforcement) so presenters stay clear and production stays calm from load-in to wrap.",
  },
  {
    slug: "touring",
    name: "Touring",
    blurb: "Inventory support when the road needs more gear.",
    body: "When a tour needs overflow inventory or a local top-up, A&M steps in with consoles, stageboxes, wireless and monitoring that match professional workflows. Dry hire or supported packages, prepared to meet the schedule without slowing the crew.",
  },
  {
    slug: "broadcast",
    name: "Broadcast",
    blurb: "Controlled audio for capture and transmission.",
    body: "Broadcast and capture days need controlled, predictable audio. We supply consoles, stageboxes, communications and related accessories suited to multi-camera and transmission environments, so engineering can focus on the feed, not last-minute kit gaps.",
  },
  {
    slug: "events",
    name: "Events",
    blurb: "Festivals, launches, and one-night productions.",
    body: "Festivals, one-nighters and hybrid events move fast. A&M builds packages around the brief: PA, mixing, wireless and monitoring that scale with the programme, with prep and dispatch timed to your load-in window.",
  },
  {
    slug: "production-companies",
    name: "Production Companies",
    blurb: "Overflow inventory and package support for pros.",
    body: "When your own inventory is booked or a client brief stretches what you carry, A&M is the rental partner you call. Take single pieces or coordinated packages, with technical understanding of how pros actually run shows.",
  },
] as const;

export const SERVICES = [
  {
    title: "Professional Audio Equipment Rental",
    body: "Short-term, long-term, dry-hire and production requirements.",
  },
  {
    title: "Live Audio Solutions",
    body: "Packages for concerts, festivals, conferences, churches and corporates.",
  },
  {
    title: "Wireless & RF Solutions",
    body: "Wireless mics, IEM and RF accessories for clean show RF.",
  },
  {
    title: "Console & Stagebox Rental",
    body: "Digital consoles, stageboxes and networking for FOH and monitors.",
  },
  {
    title: "Monitoring Solutions",
    body: "IEM, wedges and related monitoring for artists and teams.",
  },
  {
    title: "Production Audio Packages",
    body: "Coordinated systems, not a random pile of boxes.",
  },
  {
    title: "Technical Support",
    body: "Deployment, setup, operation and troubleshooting support.",
  },
  {
    title: "Audio Consultation & System Design",
    body: "Planning and upgrades for venues, churches and production houses.",
  },
] as const;

export const WHY = [
  {
    title: "Professional Inventory",
    body: "Professional-grade audio for productions of different scales.",
    icon: "package",
  },
  {
    title: "Tested & Prepared",
    body: "Inspected, tested and prepared before dispatch.",
    icon: "badge-check",
  },
  {
    title: "Technical Knowledge",
    body: "We understand the gear and the rooms it has to work in.",
    icon: "cpu",
  },
  {
    title: "Flexible Rental Options",
    body: "Dry hire, wet hire and complete production packages.",
    icon: "layers",
  },
  {
    title: "Reliable Service",
    body: "Straightforward process from enquiry through return.",
    icon: "route",
  },
  {
    title: "Production Focused",
    body: "Equipment is a means. A successful show is the product.",
    icon: "clapperboard",
  },
] as const;

export const STEPS = [
  {
    n: "01",
    title: "Browse the site",
    body: "Explore categories, solutions and packages on amplifiersandmeters.com to shortlist what your show needs.",
  },
  {
    n: "02",
    title: "Request a quote online",
    body: "Use Rent or Contact to submit dates, venue and kit list (or send your full list) straight from the website.",
  },
  {
    n: "03",
    title: "We confirm availability",
    body: "Our team checks stock, suggests the right system if needed, and sends back a clear quotation.",
  },
  {
    n: "04",
    title: "Confirm and pay",
    body: "Approve the quote and complete the booking / payment steps so we can lock the gear for your dates.",
  },
  {
    n: "05",
    title: "We prepare and deploy",
    body: "Equipment is inspected, tested and packed, then delivered or handed over ready for the production.",
  },
  {
    n: "06",
    title: "Show day and return",
    body: "Run the show. Afterward, kit is returned, checked in and prepped for the next booking.",
  },
] as const;
