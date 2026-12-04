import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { ChevronDown, Plus, Search } from "lucide-react";
import { getDatabase } from "../lib/database";

type StockStatus = "normal" | "low" | "out";

type InventoryItem = {
  id: number;
  code: string;
  name: string;
  category: string;
  unit: string;
  sellPrice: number | string;
  stockQty: number;
  minStockThreshold: number;
};

const pageSize = 8;
const currencyFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 2,
});
const numberFormatter = new Intl.NumberFormat("id-ID");

const stockFilters = [
  { label: "Semua Stok", value: "all" },
  { label: "Stok Tersedia", value: "normal" },
  { label: "Stok Menipis", value: "low" },
  { label: "Stok Habis", value: "out" },
];

function getStockStatus(item: InventoryItem): StockStatus {
  if (Number(item.stockQty) <= 0) return "out";
  if (
    Number(item.minStockThreshold) > 0 &&
    Number(item.stockQty) <= Number(item.minStockThreshold)
  ) {
    return "low";
  }
  return "normal";
}

function formatPrice(price: number | string) {
  const amount = Number(price);
  return Number.isFinite(amount) ? `Rp ${currencyFormatter.format(amount)}` : "—";
}

function StockBadge({ status }: { status: StockStatus }) {
  if (status === "normal") return null;

  const isOut = status === "out";

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        isOut
          ? "bg-(--color-danger-soft) text-(--color-danger)"
          : "bg-(--color-warning-soft) text-(--color-warning)"
      }`}
    >
      {isOut ? "Habis" : "Menipis"}
    </span>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="relative flex h-13 min-w-42.5 items-center rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-sm font-semibold text-(--color-ink)">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        className="h-full w-full cursor-pointer appearance-none border-0 bg-transparent pr-7 outline-none"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-4 h-4.5 w-4.5 text-(--color-ink-secondary)"
      />
    </label>
  );
}

export default function InventoryPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua Kategori");
  const [stockFilter, setStockFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let isMounted = true;

    if (!isTauri()) {
      setLoadError("Data SQLite hanya dapat dimuat di aplikasi desktop.");
      setLoading(false);
      return () => {
        isMounted = false;
      };
    }

    async function loadItems() {
      try {
        const database = await getDatabase();
        const rows = await database.select<InventoryItem[]>(
          "SELECT id, code, name, category, unit, sellPrice, stockQty, minStockThreshold FROM items ORDER BY name COLLATE NOCASE",
        );
        if (isMounted) setItems(rows);
      } catch (error) {
        console.error("Failed to load inventory items from SQLite:", error);
        if (isMounted) {
          setLoadError(
            "Gagal memuat barang dari SQLite. Pastikan database berhasil dimigrasikan, lalu coba buka ulang aplikasi.",
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void loadItems();

    return () => {
      isMounted = false;
    };
  }, []);

  async function confirmDelete() {
    if (!deleteTarget) return;

    setDeleting(true);
    setDeleteError("");

    try {
      const database = await getDatabase();
      const references = await database.select<{ count: number }[]>(
        "SELECT (SELECT COUNT(*) FROM sale_items WHERE itemId = $1) + (SELECT COUNT(*) FROM stock_movements WHERE itemId = $1) AS count",
        [deleteTarget.id],
      );

      if (Number(references[0]?.count ?? 0) > 0) {
        setDeleteError(
          "Barang ini sudah tercatat dalam riwayat penjualan atau pergerakan stok, jadi tidak dapat dihapus.",
        );
        return;
      }

      const result = await database.execute(
        "DELETE FROM items WHERE id = $1",
        [deleteTarget.id],
      );

      if (result.rowsAffected === 0) {
        setDeleteError("Barang tidak ditemukan. Muat ulang daftar barang dan coba lagi.");
        return;
      }

      setItems((currentItems) =>
        currentItems.filter((item) => item.id !== deleteTarget.id),
      );
      setPage((currentPage) =>
        Math.min(
          currentPage,
          Math.max(1, Math.ceil((filteredItems.length - 1) / pageSize)),
        ),
      );
      setDeleteTarget(null);
    } catch (error) {
      console.error("Failed to delete inventory item:", error);
      const message = error instanceof Error ? error.message.toLowerCase() : "";

      setDeleteError(
        message.includes("foreign key")
          ? "Barang ini masih dipakai oleh riwayat penjualan atau stok dan tidak dapat dihapus."
          : "Barang gagal dihapus dari database. Coba lagi atau muat ulang daftar.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const categories = [
    "Semua Kategori",
    ...Array.from(new Set(items.map((item) => item.category))).sort((a, b) =>
      a.localeCompare(b, "id"),
    ),
  ];

  const filteredItems = items.filter((item) => {
    const query = search.trim().toLocaleLowerCase();
    const matchesSearch =
      !query ||
      item.code.toLocaleLowerCase().includes(query) ||
      item.name.toLocaleLowerCase().includes(query);
    const matchesCategory =
      category === "Semua Kategori" || item.category === category;
    const matchesStock =
      stockFilter === "all" || getStockStatus(item) === stockFilter;

    return matchesSearch && matchesCategory && matchesStock;
  });

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleItems = filteredItems.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const totalStock = items.reduce(
    (total, item) => total + Number(item.stockQty),
    0,
  );
  const firstResult = filteredItems.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const lastResult = Math.min(currentPage * pageSize, filteredItems.length);
  const pageStart = Math.max(1, Math.min(currentPage - 1, totalPages - 2));
  const visiblePages = Array.from(
    { length: Math.min(totalPages, 3) },
    (_, index) => pageStart + index,
  );
  const resultSummary = loading
    ? "Memuat data barang..."
    : loadError
      ? "Data barang belum tersedia"
      : `Menampilkan ${firstResult}–${lastResult} dari ${filteredItems.length} barang`;

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-5 p-8 max-lg:p-6 max-sm:gap-4 max-sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-6">
        <div className="min-w-0">
          <h1 className="m-0 text-3xl font-extrabold tracking-tight text-(--color-ink)">
            Daftar Barang
          </h1>
          <p className="mb-0 mt-1.5 text-base text-(--color-ink-secondary)">
            {loading
              ? "Memuat ringkasan stok..."
              : loadError
                ? "Ringkasan stok tidak tersedia"
                : `${numberFormatter.format(items.length)} barang terdaftar · ${numberFormatter.format(totalStock)} unit stok`}
          </p>
        </div>
        <button
          className="inline-flex h-13 shrink-0 cursor-pointer items-center gap-2 rounded-xl border-0 bg-(--color-primary) px-5 text-sm font-bold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          type="button"
          onClick={() => onNavigate("/inventory/new")}
        >
          <Plus aria-hidden="true" className="h-5 w-5" />
          Tambah Barang
        </button>
      </header>

      <section
        className="flex flex-wrap items-center gap-3"
        aria-label="Pencarian dan filter barang"
      >
        <label className="flex h-13 min-w-55 flex-1 items-center gap-2.5 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-(--color-ink-muted) focus-within:border-(--color-primary) focus-within:ring-2 focus-within:ring-blue-100">
          <Search aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span className="sr-only">Cari barang</span>
          <input
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-sm text-(--color-ink) outline-none placeholder:text-(--color-ink-muted)"
            type="search"
            placeholder="Cari kode atau nama barang"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <FilterSelect
          label="Filter kategori"
          value={category}
          options={categories.map((label) => ({ label, value: label }))}
          onChange={(value) => {
            setCategory(value);
            setPage(1);
          }}
        />
        <FilterSelect
          label="Filter stok"
          value={stockFilter}
          options={stockFilters}
          onChange={(value) => {
            setStockFilter(value);
            setPage(1);
          }}
        />
      </section>

      <section
        className="min-w-0 overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)"
        aria-label="Daftar barang"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-260 table-fixed border-collapse text-left">
            <thead className="bg-(--color-table-head)">
              <tr className="h-13.5 border-b border-(--color-line)">
                <th className="w-30 px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Kode
                </th>
                <th className="px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Nama Barang
                </th>
                <th className="w-37.5 px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Kategori
                </th>
                <th className="w-22.5 px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Satuan
                </th>
                <th className="w-35 px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Harga Jual
                </th>
                <th className="w-35 px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Stok
                </th>
                <th className="w-40 px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {loading || loadError ? (
                <tr>
                  <td
                    className="h-32 px-5 text-center text-sm text-(--color-ink-muted)"
                    colSpan={7}
                    role={loadError ? "alert" : undefined}
                  >
                    {loading
                      ? "Memuat data barang..."
                      : loadError}
                  </td>
                </tr>
              ) : visibleItems.length > 0 ? (
                visibleItems.map((item) => {
                  const status = getStockStatus(item);

                  return (
                    <tr
                      className="h-15 border-b border-(--color-line) last:border-b-0"
                      key={item.id}
                    >
                      <td className="whitespace-nowrap px-5 text-sm font-extrabold text-(--color-primary)">
                        {item.code}
                      </td>
                      <td className="truncate px-5 text-sm font-semibold text-(--color-ink)">
                        {item.name}
                      </td>
                      <td className="whitespace-nowrap px-5 text-sm font-semibold text-(--color-ink)">
                        {item.category}
                      </td>
                      <td className="whitespace-nowrap px-5 text-sm font-semibold text-(--color-ink-muted)">
                        {item.unit}
                      </td>
                      <td className="whitespace-nowrap px-5 text-sm font-semibold text-(--color-ink)">
                        {formatPrice(item.sellPrice)}
                      </td>
                      <td className="px-5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-sm font-bold ${
                              status === "out"
                                ? "text-(--color-danger)"
                                : "text-(--color-ink)"
                            }`}
                          >
                            {numberFormatter.format(item.stockQty)}
                          </span>
                          <StockBadge status={status} />
                        </div>
                      </td>
                      <td className="px-5">
                        <div className="flex items-center gap-2">
                          <button
                            className="cursor-pointer border-0 bg-transparent p-0 text-xs font-extrabold text-(--color-primary) hover:underline"
                            type="button"
                            onClick={() => onNavigate(`/inventory/${item.id}`)}
                          >
                            Detail
                          </button>
                          <button
                            className="cursor-pointer border-0 bg-transparent p-0 text-xs font-extrabold text-(--color-primary) hover:underline"
                            type="button"
                            onClick={() => onNavigate(`/inventory/${item.id}/edit`)}
                          >
                            Ubah
                          </button>
                          <button
                            className="cursor-pointer border-0 bg-transparent p-0 text-xs font-bold text-(--color-danger) hover:underline"
                            type="button"
                            onClick={() => {
                              setDeleteError("");
                              setDeleteTarget(item);
                            }}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    className="h-32 px-5 text-center text-sm text-(--color-ink-muted)"
                    colSpan={7}
                  >
                    {items.length === 0
                      ? "Belum ada barang di database."
                      : "Tidak ada barang yang cocok dengan pencarian atau filter."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3">
          <p className="m-0 text-sm text-(--color-ink-secondary)">{resultSummary}</p>
          <nav className="flex items-center gap-2" aria-label="Navigasi halaman">
            <button
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-[10px] border border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              aria-label="Halaman sebelumnya"
              disabled={currentPage <= 1 || loading || Boolean(loadError)}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              ‹
            </button>
            {visiblePages.map((pageNumber) => (
              <button
                className={`grid h-10 w-10 cursor-pointer place-items-center rounded-[10px] border text-sm font-semibold ${
                  pageNumber === currentPage
                    ? "border-0 bg-(--color-primary) text-white"
                    : "border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) hover:bg-slate-50"
                }`}
                type="button"
                key={pageNumber}
                aria-current={pageNumber === currentPage ? "page" : undefined}
                onClick={() => setPage(pageNumber)}
              >
                {pageNumber}
              </button>
            ))}
            <button
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-[10px] border border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              aria-label="Halaman berikutnya"
              disabled={currentPage >= totalPages || loading || Boolean(loadError)}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            >
              ›
            </button>
          </nav>
        </footer>
      </section>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <section
            className="w-full max-w-md rounded-2xl border border-(--color-line) bg-(--color-surface) p-6 shadow-xl"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-item-title"
            aria-describedby="delete-item-description"
            onKeyDown={(event) => {
              if (event.key === "Escape" && !deleting) setDeleteTarget(null);
            }}
          >
            <h2
              className="m-0 text-lg font-extrabold text-(--color-ink)"
              id="delete-item-title"
            >
              Hapus barang?
            </h2>
            <p
              className="mb-0 mt-2 text-sm leading-6 text-(--color-ink-secondary)"
              id="delete-item-description"
            >
              Barang <strong>{deleteTarget.name}</strong> ({deleteTarget.code}) akan
              dihapus permanen. Barang dengan riwayat penjualan atau pergerakan stok
              tidak dapat dihapus.
            </p>
            {deleteError && (
              <p
                className="mb-0 mt-4 rounded-lg bg-(--color-danger-soft) px-3 py-2 text-sm font-semibold text-(--color-danger)"
                role="alert"
              >
                {deleteError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                className="h-10 cursor-pointer rounded-lg border border-(--color-line) bg-(--color-surface) px-4 text-sm font-semibold text-(--color-ink) hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                type="button"
                autoFocus
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Batal
              </button>
              <button
                className="h-10 cursor-pointer rounded-lg border-0 bg-(--color-danger) px-4 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
              >
                {deleting ? "Menghapus..." : "Hapus Barang"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
