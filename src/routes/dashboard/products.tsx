import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, LayoutGrid, LayoutList } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDayRate, resolveProductImage } from "@/data/site";
import { deleteProduct, getDashboardCatalog, upsertProduct } from "@/fn/catalog";
import { getCmsBackendStatus, uploadProductImage } from "@/fn/upload";
import type { CmsCategory, CmsProduct, CmsStore } from "@/lib/cms/types";
import { getDashToken } from "@/lib/dash-auth";

export const Route = createFileRoute("/dashboard/products")({
  component: ProductsPage,
});

const PAGE_SIZE_OPTIONS = [12, 24, 48] as const;

type SortKey = "updated" | "name" | "quantity" | "availability" | "dayRate";
type ViewMode = "list" | "grid";
type ActiveFilter = "all" | "active" | "inactive";

const emptyForm = {
  id: "" as string | undefined,
  name: "",
  categoryId: "",
  dayRate: 0,
  quantity: 1,
  imageUrl: "",
  active: true,
  notes: "",
};

function ProductsPage() {
  const [store, setStore] = useState<CmsStore | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadsEnabled, setUploadsEnabled] = useState(false);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("updated");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [view, setView] = useState<ViewMode>("list");
  const [pageSize, setPageSize] = useState<(typeof PAGE_SIZE_OPTIONS)[number]>(12);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    const token = getDashToken();
    const [catalog, status] = await Promise.all([
      getDashboardCatalog({ data: { token } }),
      getCmsBackendStatus({ data: { token } }),
    ]);
    setStore(catalog);
    setUploadsEnabled(status.uploads);
    setForm((f) =>
      f.categoryId ? f : { ...f, categoryId: catalog.categories[0]?.id || "" },
    );
  }, []);

  useEffect(() => {
    void load().catch((e) => setError(e instanceof Error ? e.message : "Load failed"));
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, activeFilter, sortKey, sortDir, pageSize]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const token = getDashToken();
      const next = await upsertProduct({
        data: {
          token,
          name: form.name,
          categoryId: form.categoryId || store?.categories[0]?.id || "",
          dayRate: Number(form.dayRate),
          quantity: Number(form.quantity),
          imageUrl: form.imageUrl,
          active: form.active,
          ...(form.id ? { id: form.id } : {}),
          ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
        },
      });
      setStore(next);
      setForm({ ...emptyForm, categoryId: next.categories[0]?.id || "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id: string) {
    if (!confirm("Delete this product?")) return;
    const token = getDashToken();
    const next = await deleteProduct({ data: { token, id } });
    setStore(next);
  }

  function edit(p: CmsProduct) {
    setForm({
      id: p.id,
      name: p.name,
      categoryId: p.categoryId,
      dayRate: p.dayRate,
      quantity: p.quantity,
      imageUrl: p.imageUrl,
      active: p.active,
      notes: p.notes || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function onPickFile(file: File | null) {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const token = getDashToken();
      const base64 = await fileToBase64(file);
      const res = await uploadProductImage({
        data: {
          token,
          fileName: file.name,
          contentType: file.type || "image/jpeg",
          base64,
        },
      });
      setForm((f) => ({ ...f, imageUrl: res.imageUrl }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  const catName = useCallback(
    (id: string) => store?.categories.find((c) => c.id === id)?.name || id,
    [store],
  );

  const filtered = useMemo(() => {
    if (!store) return [];
    const q = search.trim().toLowerCase();
    let list = store.products.filter((p) => {
      if (categoryFilter !== "all" && p.categoryId !== categoryFilter) return false;
      if (activeFilter === "active" && !p.active) return false;
      if (activeFilter === "inactive" && p.active) return false;
      if (!q) return true;
      const hay = `${p.name} ${catName(p.categoryId)} ${p.notes || ""}`.toLowerCase();
      return hay.includes(q);
    });

    const dir = sortDir === "asc" ? 1 : -1;
    list = [...list].sort((a, b) => {
      switch (sortKey) {
        case "name":
          return a.name.localeCompare(b.name) * dir;
        case "quantity":
          return (a.quantity - b.quantity) * dir;
        case "dayRate":
          return (a.dayRate - b.dayRate) * dir;
        case "availability": {
          const score = (p: CmsProduct) => (p.active ? 1000 : 0) + p.quantity;
          return (score(a) - score(b)) * dir;
        }
        case "updated":
        default:
          return a.updatedAt.localeCompare(b.updatedAt) * dir;
      }
    });
    return list;
  }, [store, search, categoryFilter, activeFilter, sortKey, sortDir, catName]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  if (!store) return <p className="muted text-sm">{error || "Loading…"}</p>;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
      <div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="display text-3xl font-bold text-[var(--navy)]">Products</h2>
            <p className="muted mt-2 text-sm">
              Rental inventory items. Edit rate, stock and images.
              {uploadsEnabled
                ? " (upload or paste URL)."
                : " (paste URL or leave blank to use category image; enable Supabase for uploads)."}
            </p>
          </div>
          <p className="mono muted text-xs tracking-wide">
            {filtered.length} of {store.products.length}
          </p>
        </div>
        {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}

        <div className="panel mt-6 flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
          <label className="block min-w-[160px] flex-1 text-[11px] tracking-wide text-[var(--navy)] uppercase">
            Search
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, category, notes…"
              className="dash-field"
            />
          </label>
          <label className="block min-w-[140px] text-[11px] tracking-wide text-[var(--navy)] uppercase">
            Category
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="dash-field"
            >
              <option value="all">All categories</option>
              {store.categories.map((c: CmsCategory) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-[120px] text-[11px] tracking-wide text-[var(--navy)] uppercase">
            Status
            <select
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value as ActiveFilter)}
              className="dash-field"
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
          <label className="block min-w-[140px] text-[11px] tracking-wide text-[var(--navy)] uppercase">
            Sort by
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="dash-field"
            >
              <option value="updated">Date updated</option>
              <option value="name">Name</option>
              <option value="quantity">Quantity</option>
              <option value="availability">Availability</option>
              <option value="dayRate">Day rate</option>
            </select>
          </label>
          <label className="block min-w-[100px] text-[11px] tracking-wide text-[var(--navy)] uppercase">
            Order
            <select
              value={sortDir}
              onChange={(e) => setSortDir(e.target.value as "asc" | "desc")}
              className="dash-field"
            >
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </label>
          <label className="block min-w-[90px] text-[11px] tracking-wide text-[var(--navy)] uppercase">
            Per page
            <select
              value={pageSize}
              onChange={(e) =>
                setPageSize(Number(e.target.value) as (typeof PAGE_SIZE_OPTIONS)[number])
              }
              className="dash-field"
            >
              {PAGE_SIZE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2 self-end sm:pr-1">
            <button
              type="button"
              aria-label="List view"
              title="List view"
              className={
                view === "list"
                  ? "btn inline-flex items-center gap-1.5 px-3 py-2 text-xs"
                  : "btn btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-xs"
              }
              onClick={() => setView("list")}
            >
              <LayoutList className="size-4 shrink-0" aria-hidden />
              List
            </button>
            <button
              type="button"
              aria-label="Grid view"
              title="Grid view"
              className={
                view === "grid"
                  ? "btn inline-flex items-center gap-1.5 px-3 py-2 text-xs"
                  : "btn btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-xs"
              }
              onClick={() => setView("grid")}
            >
              <LayoutGrid className="size-4 shrink-0" aria-hidden />
              Grid
            </button>
          </div>
        </div>

        {view === "list" ? (
          <div className="mt-4 overflow-x-auto border border-[var(--line)] bg-white">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="mono bg-[var(--bg)] text-[10px] tracking-wider text-[var(--muted)] uppercase">
                <tr>
                  <th className="px-3 py-3">Name</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Day rate</th>
                  <th className="px-3 py-3">Qty</th>
                  <th className="px-3 py-3">Updated</th>
                  <th className="px-3 py-3">Active</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="muted px-3 py-8 text-center text-sm">
                      No products match these filters.
                    </td>
                  </tr>
                ) : (
                  pageItems.map((p) => (
                    <tr key={p.id} className="border-t border-[var(--line)]">
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveProductImage(p.imageUrl, catName(p.categoryId))}
                            alt=""
                            className="size-10 shrink-0 object-cover"
                          />
                          <span className="font-medium text-[var(--navy)]">{p.name}</span>
                        </div>
                      </td>
                      <td className="muted px-3 py-3">{catName(p.categoryId)}</td>
                      <td className="mono px-3 py-3 text-[var(--navy)]">
                        {formatDayRate(p.dayRate)}
                      </td>
                      <td className="px-3 py-3 text-[var(--navy)]">{p.quantity}</td>
                      <td className="mono muted px-3 py-3 text-xs">
                        {formatShortDate(p.updatedAt)}
                      </td>
                      <td className="px-3 py-3">{p.active ? "Yes" : "No"}</td>
                      <td className="space-x-3 px-3 py-3 text-right">
                        {p.active ? (
                          <Link
                            to="/product/$productId"
                            params={{ productId: p.id }}
                            className="text-xs text-[var(--muted)] hover:text-[var(--navy)]"
                          >
                            View
                          </Link>
                        ) : null}
                        <button
                          type="button"
                          className="text-xs font-medium text-[var(--blue)]"
                          onClick={() => edit(p)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="text-xs text-[var(--danger)]"
                          onClick={() => void onDelete(p.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {pageItems.length === 0 ? (
              <p className="muted panel col-span-full px-3 py-8 text-center text-sm">
                No products match these filters.
              </p>
            ) : (
              pageItems.map((p) => (
                <article key={p.id} className="panel overflow-hidden">
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src={resolveProductImage(p.imageUrl, catName(p.categoryId))}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold leading-snug text-[var(--navy)]">{p.name}</h3>
                      <span
                        className={`mono shrink-0 text-[10px] tracking-wide uppercase ${
                          p.active ? "text-[var(--blue)]" : "text-[var(--muted)]"
                        }`}
                      >
                        {p.active ? "Active" : "Off"}
                      </span>
                    </div>
                    <p className="muted mt-1 text-xs">{catName(p.categoryId)}</p>
                    <p className="mono mt-3 text-sm font-medium text-[var(--navy)]">
                      {formatDayRate(p.dayRate)}
                      <span className="muted font-normal"> · qty {p.quantity}</span>
                    </p>
                    <p className="mono muted mt-1 text-[10px]">
                      Updated {formatShortDate(p.updatedAt)}
                    </p>
                    <div className="mt-4 flex gap-3">
                      {p.active ? (
                        <Link
                          to="/product/$productId"
                          params={{ productId: p.id }}
                          className="text-xs text-[var(--muted)] hover:text-[var(--navy)]"
                        >
                          View
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        className="text-xs font-medium text-[var(--blue)]"
                        onClick={() => edit(p)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="text-xs text-[var(--danger)]"
                        onClick={() => void onDelete(p.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="muted text-xs">
            Page {safePage} of {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Previous page"
              className="btn btn-ghost inline-flex items-center gap-1 px-3 py-2 text-xs disabled:opacity-40"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="size-4 shrink-0" aria-hidden />
              Prev
            </button>
            <button
              type="button"
              aria-label="Next page"
              className="btn btn-ghost inline-flex items-center gap-1 px-3 py-2 text-xs disabled:opacity-40"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
              <ChevronRight className="size-4 shrink-0" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <form onSubmit={onSave} className="panel h-fit p-5 lg:sticky lg:top-24">
        <h3 className="display text-lg font-bold text-[var(--navy)]">
          {form.id ? "Edit product" : "Add product"}
        </h3>
        <Field label="Name">
          <input
            required
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className="dash-field"
          />
        </Field>
        <Field label="Category">
          <select
            required
            value={form.categoryId || store.categories[0]?.id || ""}
            onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
            className="dash-field"
          >
            {store.categories.map((c: CmsCategory) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Day rate (₦)">
          <input
            required
            type="number"
            min={0}
            value={form.dayRate}
            onChange={(e) => setForm((f) => ({ ...f, dayRate: Number(e.target.value) }))}
            className="dash-field"
          />
        </Field>
        <Field label="Quantity in stock">
          <input
            required
            type="number"
            min={0}
            value={form.quantity}
            onChange={(e) => setForm((f) => ({ ...f, quantity: Number(e.target.value) }))}
            className="dash-field"
          />
        </Field>
        <Field label="Product image">
          {form.imageUrl ? (
            <img src={form.imageUrl} alt="" className="mt-2 h-28 w-full object-cover" />
          ) : null}
          {uploadsEnabled ? (
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="dash-field"
              disabled={uploading}
              onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
            />
          ) : (
            <p className="muted mt-2 text-xs leading-relaxed">
              Optional — leave blank to use the category photo, paste a URL below, or upload once
              Supabase storage is connected.
            </p>
          )}
          {uploading ? <p className="muted mt-1 text-xs">Uploading…</p> : null}
        </Field>
        <Field label="Image URL">
          <input
            value={form.imageUrl}
            onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
            className="dash-field"
            placeholder="https://… or upload above"
          />
        </Field>
        <Field label="Notes">
          <textarea
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            className="dash-field min-h-[72px]"
          />
        </Field>
        <label className="mt-4 flex items-center gap-2 text-sm text-[var(--navy)]">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
          />
          Active on website
        </label>
        <div className="mt-5 flex gap-2">
          <button type="submit" className="btn flex-1 justify-center" disabled={busy || uploading}>
            {busy ? "Saving…" : "Save"}
          </button>
          {form.id ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setForm({ ...emptyForm, categoryId: store.categories[0]?.id || "" })}
            >
              Clear
            </button>
          ) : null}
        </div>
      </form>
      <style>{`
        .dash-field { width: 100%; margin-top: 0.4rem; border: 1px solid var(--line); background: #fff; padding: 0.55rem 0.7rem; font-size: 0.875rem; color: var(--navy); }
        select.dash-field { padding-right: 2.25rem; }
      `}</style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mt-4 block text-[11px] tracking-wide text-[var(--navy)] uppercase">
      {label}
      {children}
    </label>
  );
}

function formatShortDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "n/a";
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read file"));
        return;
      }
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}
