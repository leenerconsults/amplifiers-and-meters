import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { deleteCategory, getDashboardCatalog, upsertCategory } from "@/fn/catalog";
import type { CmsStore } from "@/lib/cms/types";
import { getDashToken } from "@/lib/dash-auth";

export const Route = createFileRoute("/dashboard/categories")({
  component: CategoriesPage,
});

function CategoriesPage() {
  const [store, setStore] = useState<CmsStore | null>(null);
  const [name, setName] = useState("");
  const [editId, setEditId] = useState<string | undefined>();
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const token = getDashToken();
    setStore(await getDashboardCatalog({ data: { token } }));
  }, []);

  useEffect(() => {
    void load().catch((e) => setError(e instanceof Error ? e.message : "Load failed"));
  }, [load]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const token = getDashToken();
      const next = await upsertCategory({
        data: editId ? { token, id: editId, name } : { token, name },
      });
      setStore(next);
      setName("");
      setEditId(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    }
  }

  async function onDelete(id: string) {
    if (!confirm("Delete this category?")) return;
    try {
      const token = getDashToken();
      setStore(await deleteCategory({ data: { token, id } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  if (!store) return <p className="muted text-sm">{error || "Loading…"}</p>;

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h2 className="display text-3xl font-bold text-[var(--navy)]">Categories</h2>
        <p className="muted mt-2 text-sm">
          Audio equipment groups shown on the public rental locker.
        </p>
      </div>
      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

      <form onSubmit={onSave} className="panel flex flex-wrap gap-3 p-4">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Category name"
          className="min-w-[200px] flex-1 border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--navy)]"
        />
        <button type="submit" className="btn">
          {editId ? "Update" : "Add"}
        </button>
        {editId ? (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setEditId(undefined);
              setName("");
            }}
          >
            Cancel
          </button>
        ) : null}
      </form>

      <ul className="divide-y divide-[var(--line)] border border-[var(--line)] bg-white">
        {[...store.categories]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
              <span className="font-medium text-[var(--navy)]">{c.name}</span>
              <span className="space-x-3">
                <button
                  type="button"
                  className="text-xs font-medium text-[var(--blue)]"
                  onClick={() => {
                    setEditId(c.id);
                    setName(c.name);
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="text-xs text-[var(--danger)]"
                  onClick={() => void onDelete(c.id)}
                >
                  Delete
                </button>
              </span>
            </li>
          ))}
      </ul>
    </div>
  );
}
