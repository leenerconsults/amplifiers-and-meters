import { createSeedStore } from "./seed";
import type { CmsCategory, CmsOrder, CmsOrderItem, CmsProduct, CmsStore } from "@/lib/cms/types";
import { getSupabaseAdmin, isSupabaseConfigured } from "../supabase";

const STORE_REL = ["data", "cms.json"] as const;

let memoryStore: CmsStore | null = null;

async function tryFs() {
  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    return { fs, path };
  } catch {
    return null;
  }
}

function storePath(path: typeof import("node:path")) {
  return path.join(process.cwd(), ...STORE_REL);
}

type DbCategory = { id: string; name: string; sort_order: number };
type DbProduct = {
  id: string;
  name: string;
  category_id: string;
  day_rate: number | string;
  quantity: number;
  image_url: string;
  active: boolean;
  notes: string | null;
  updated_at: string;
};
type DbOrder = {
  id: string;
  type: string;
  status: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  start_date: string | null;
  end_date: string | null;
  shoot_dates: string | null;
  location: string | null;
  shoot_notes: string | null;
  pickup_or_delivery: string | null;
  budget_note: string | null;
  items: CmsOrderItem[] | string;
  total_ngn: number | string;
  policy_accepted: boolean;
  created_at: string;
  email_sent: boolean | null;
  vitalswap_session_id: string | null;
};

function mapCategory(row: DbCategory): CmsCategory {
  return { id: row.id, name: row.name, sortOrder: row.sort_order };
}

function mapProduct(row: DbProduct): CmsProduct {
  const notes = row.notes?.trim();
  return {
    id: row.id,
    name: row.name,
    categoryId: row.category_id,
    dayRate: Number(row.day_rate),
    quantity: row.quantity,
    imageUrl: row.image_url,
    active: row.active,
    updatedAt: row.updated_at,
    ...(notes ? { notes } : {}),
  };
}

function mapOrder(row: DbOrder): CmsOrder {
  const items =
    typeof row.items === "string"
      ? (JSON.parse(row.items) as CmsOrderItem[])
      : Array.isArray(row.items)
        ? row.items
        : [];
  return {
    id: row.id,
    type: row.type as CmsOrder["type"],
    status: row.status as CmsOrder["status"],
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    ...(row.start_date ? { startDate: row.start_date } : {}),
    ...(row.end_date ? { endDate: row.end_date } : {}),
    ...(row.shoot_dates ? { shootDates: row.shoot_dates } : {}),
    ...(row.location ? { location: row.location } : {}),
    ...(row.shoot_notes ? { shootNotes: row.shoot_notes } : {}),
    ...(row.pickup_or_delivery ? { pickupOrDelivery: row.pickup_or_delivery } : {}),
    ...(row.budget_note ? { budgetNote: row.budget_note } : {}),
    items,
    totalNgn: Number(row.total_ngn),
    policyAccepted: row.policy_accepted,
    createdAt: row.created_at,
    ...(row.email_sent != null ? { emailSent: row.email_sent } : {}),
    ...(row.vitalswap_session_id ? { vitalswapSessionId: row.vitalswap_session_id } : {}),
  };
}

function categoryRow(c: CmsCategory): DbCategory {
  return { id: c.id, name: c.name, sort_order: c.sortOrder };
}

function productRow(p: CmsProduct) {
  return {
    id: p.id,
    name: p.name,
    category_id: p.categoryId,
    day_rate: p.dayRate,
    quantity: p.quantity,
    image_url: p.imageUrl,
    active: p.active,
    notes: p.notes ?? null,
    updated_at: p.updatedAt,
  };
}

function orderRow(o: CmsOrder) {
  return {
    id: o.id,
    type: o.type,
    status: o.status,
    customer_name: o.customerName,
    customer_email: o.customerEmail,
    customer_phone: o.customerPhone,
    start_date: o.startDate ?? null,
    end_date: o.endDate ?? null,
    shoot_dates: o.shootDates ?? null,
    location: o.location ?? null,
    shoot_notes: o.shootNotes ?? null,
    pickup_or_delivery: o.pickupOrDelivery ?? null,
    budget_note: o.budgetNote ?? null,
    items: o.items,
    total_ngn: o.totalNgn,
    policy_accepted: o.policyAccepted,
    created_at: o.createdAt,
    email_sent: o.emailSent ?? null,
    vitalswap_session_id: o.vitalswapSessionId ?? null,
  };
}

async function readFromSupabase(): Promise<CmsStore> {
  const sb = getSupabaseAdmin();
  const [catsRes, prodsRes, ordersRes] = await Promise.all([
    sb.from("categories").select("*").order("sort_order", { ascending: true }),
    sb.from("products").select("*"),
    sb.from("orders").select("*").order("created_at", { ascending: false }),
  ]);

  if (catsRes.error) throw new Error(`Supabase categories: ${catsRes.error.message}`);
  if (prodsRes.error) throw new Error(`Supabase products: ${prodsRes.error.message}`);
  if (ordersRes.error) throw new Error(`Supabase orders: ${ordersRes.error.message}`);

  const categories = (catsRes.data as DbCategory[]).map(mapCategory);
  const products = (prodsRes.data as DbProduct[]).map(mapProduct);
  const orders = (ordersRes.data as DbOrder[]).map(mapOrder);

  if (!categories.length && !products.length) {
    const seed = createSeedStore();
    await writeToSupabase(seed);
    return seed;
  }

  const updatedAt =
    products.map((p) => p.updatedAt).sort().at(-1) ||
    orders.map((o) => o.createdAt).sort().at(-1) ||
    new Date().toISOString();

  return { version: 1, categories, products, orders, updatedAt };
}

async function writeToSupabase(store: CmsStore): Promise<void> {
  const sb = getSupabaseAdmin();

  const { data: existingCats, error: ecErr } = await sb.from("categories").select("id");
  if (ecErr) throw new Error(`Supabase categories read: ${ecErr.message}`);
  const { data: existingProds, error: epErr } = await sb.from("products").select("id");
  if (epErr) throw new Error(`Supabase products read: ${epErr.message}`);
  const { data: existingOrders, error: eoErr } = await sb.from("orders").select("id");
  if (eoErr) throw new Error(`Supabase orders read: ${eoErr.message}`);

  const nextCatIds = new Set(store.categories.map((c) => c.id));
  const nextProdIds = new Set(store.products.map((p) => p.id));
  const nextOrderIds = new Set(store.orders.map((o) => o.id));

  const dropOrderIds = (existingOrders || [])
    .map((r: { id: string }) => r.id)
    .filter((id: string) => !nextOrderIds.has(id));
  const dropProdIds = (existingProds || [])
    .map((r: { id: string }) => r.id)
    .filter((id: string) => !nextProdIds.has(id));
  const dropCatIds = (existingCats || [])
    .map((r: { id: string }) => r.id)
    .filter((id: string) => !nextCatIds.has(id));

  if (dropOrderIds.length) {
    const { error } = await sb.from("orders").delete().in("id", dropOrderIds);
    if (error) throw new Error(`Supabase orders delete: ${error.message}`);
  }
  if (dropProdIds.length) {
    const { error } = await sb.from("products").delete().in("id", dropProdIds);
    if (error) throw new Error(`Supabase products delete: ${error.message}`);
  }
  if (dropCatIds.length) {
    const { error } = await sb.from("categories").delete().in("id", dropCatIds);
    if (error) throw new Error(`Supabase categories delete: ${error.message}`);
  }

  if (store.categories.length) {
    const { error } = await sb.from("categories").upsert(store.categories.map(categoryRow));
    if (error) throw new Error(`Supabase categories upsert: ${error.message}`);
  }
  if (store.products.length) {
    const { error } = await sb.from("products").upsert(store.products.map(productRow));
    if (error) throw new Error(`Supabase products upsert: ${error.message}`);
  }
  if (store.orders.length) {
    const { error } = await sb.from("orders").upsert(store.orders.map(orderRow));
    if (error) throw new Error(`Supabase orders upsert: ${error.message}`);
  }
}

async function readFromFileOrMemory(): Promise<CmsStore> {
  const io = await tryFs();
  if (io) {
    try {
      const file = storePath(io.path);
      const raw = await io.fs.readFile(file, "utf8");
      return JSON.parse(raw) as CmsStore;
    } catch {
      const seed = createSeedStore();
      await writeToFileOrMemory(seed);
      return seed;
    }
  }
  if (!memoryStore) memoryStore = createSeedStore();
  return structuredClone(memoryStore);
}

async function writeToFileOrMemory(store: CmsStore): Promise<void> {
  memoryStore = structuredClone(store);
  const io = await tryFs();
  if (!io) return;
  try {
    const file = storePath(io.path);
    await io.fs.mkdir(io.path.dirname(file), { recursive: true });
    await io.fs.writeFile(file, JSON.stringify(store, null, 2), "utf8");
  } catch {
    /* keep memoryStore when filesystem is read-only */
  }
}

export async function readCmsStore(): Promise<CmsStore> {
  if (isSupabaseConfigured()) {
    return readFromSupabase();
  }
  return readFromFileOrMemory();
}

export async function writeCmsStore(store: CmsStore): Promise<void> {
  store.updatedAt = new Date().toISOString();
  if (isSupabaseConfigured()) {
    await writeToSupabase(store);
    memoryStore = structuredClone(store);
    return;
  }
  await writeToFileOrMemory(store);
}

export function cmsBackendMode(): "supabase" | "file" {
  return isSupabaseConfigured() ? "supabase" : "file";
}
