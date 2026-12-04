import { useEffect, useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  Pencil,
  Trash2,
} from "lucide-react";
import { getDatabase } from "../lib/database";

type InventoryItem = {
  id: number;
  code: string;
  name: string;
  category: string;
  unit: string;
  costPrice: number | string;
  sellPrice: number | string;
  stockQty: number | string;
  minStockThreshold: number | string;
  description: string;
  updatedAt: string;
};

type MonthlySales = {
  transactionCount: number | string;
  quantitySold: number | string;
  revenue: number | string | null;
  grossProfit: number | string | null;
};

type StockMovement = {
  id: number;
  movementType: "in" | "out";
  quantity: number | string;
  reason: string;
  note: string | null;
  saleId: number | null;
  createdAt: string;
};

type SaleRow = {
  id: number;
  saleDate: string;
  quantity: number | string;
  subtotal: number | string;
};

type InventoryDetailPageProps = {
  itemId: number;
  onNavigate: (path: string) => void;
};

const numberFormatter = new Intl.NumberFormat("id-ID");
const currencyFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 2,
});
const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function formatCurrency(value: number | string | null) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? `Rp ${currencyFormatter.format(amount)}` : "—";
}

function formatDateTime(value: string) {
  const date = new Date(value.replace(" ", "T"));
  return Number.isNaN(date.getTime()) ? value : dateTimeFormatter.format(date);
}

function getMonthRange(): [string, string] {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const toSqlDateTime = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} 00:00:00`;

  return [toSqlDateTime(start), toSqlDateTime(end)];
}

export default function InventoryDetailPage({
  itemId,
  onNavigate,
}: InventoryDetailPageProps) {
  const [item, setItem] = useState<InventoryItem | null>(null);
  const [monthlySales, setMonthlySales] = useState<MonthlySales | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadDetails() {
      try {
        const database = await getDatabase();
        const [monthStart, monthEnd] = getMonthRange();
        const itemRows = await database.select<InventoryItem[]>(
          "SELECT id, code, name, category, unit, costPrice, sellPrice, stockQty, minStockThreshold, description, updatedAt FROM items WHERE id = $1 LIMIT 1",
          [itemId],
        );
        const selectedItem = itemRows[0];

        if (!selectedItem) {
          if (isMounted) setLoadError("Barang tidak ditemukan di database.");
          return;
        }

        const [monthlyRows, movementRows, saleRows] = await Promise.all([
          database.select<MonthlySales[]>(
            `SELECT
               COUNT(DISTINCT s.id) AS transactionCount,
               COALESCE(SUM(si.quantity), 0) AS quantitySold,
               COALESCE(SUM(si.subtotal), 0) AS revenue,
               COALESCE(SUM(si.quantity * (si.unitPrice - i.costPrice)), 0) AS grossProfit
             FROM sale_items si
             JOIN sales s ON s.id = si.saleId
             JOIN items i ON i.id = si.itemId
             WHERE si.itemId = $1 AND s.saleDate >= $2 AND s.saleDate < $3`,
            [itemId, monthStart, monthEnd],
          ),
          database.select<StockMovement[]>(
            "SELECT id, movementType, quantity, reason, note, saleId, createdAt FROM stock_movements WHERE itemId = $1 ORDER BY datetime(createdAt) DESC, id DESC LIMIT 4",
            [itemId],
          ),
          database.select<SaleRow[]>(
            "SELECT s.id, s.saleDate, SUM(si.quantity) AS quantity, SUM(si.subtotal) AS subtotal FROM sale_items si JOIN sales s ON s.id = si.saleId WHERE si.itemId = $1 GROUP BY s.id, s.saleDate ORDER BY datetime(s.saleDate) DESC, s.id DESC LIMIT 3",
            [itemId],
          ),
        ]);

        if (!isMounted) return;
        setItem(selectedItem);
        setMonthlySales(monthlyRows[0] ?? null);
        setMovements(movementRows);
        setSales(saleRows);
      } catch (error) {
        console.error("Failed to load inventory item details:", error);
        if (isMounted) {
          setLoadError("Gagal memuat detail barang. Periksa database, lalu coba lagi.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void loadDetails();
    return () => {
      isMounted = false;
    };
  }, [itemId]);

  async function deleteItem() {
    if (!item || deleting) return;

    setDeleting(true);
    setDeleteError("");
    try {
      const database = await getDatabase();
      const references = await database.select<{ count: number }[]>(
        "SELECT (SELECT COUNT(*) FROM sale_items WHERE itemId = $1) + (SELECT COUNT(*) FROM stock_movements WHERE itemId = $1) AS count",
        [item.id],
      );

      if (Number(references[0]?.count ?? 0) > 0) {
        setDeleteError(
          "Barang ini sudah tercatat dalam riwayat penjualan atau pergerakan stok, jadi tidak dapat dihapus.",
        );
        return;
      }

      const result = await database.execute("DELETE FROM items WHERE id = $1", [
        item.id,
      ]);
      if (result.rowsAffected === 0) {
        setDeleteError("Barang tidak ditemukan. Kembali ke daftar dan coba lagi.");
        return;
      }
      onNavigate("/inventory");
    } catch (error) {
      console.error("Failed to delete inventory item from its detail page:", error);
      setDeleteError("Barang gagal dihapus dari database. Coba lagi.");
    } finally {
      setDeleting(false);
    }
  }

  const currentStock = Number(item?.stockQty ?? 0);
  let stockAfter = currentStock;
  const movementRows = movements.map((movement) => {
    const rowStock = stockAfter;
    stockAfter += movement.movementType === "in"
      ? -Number(movement.quantity)
      : Number(movement.quantity);
    return { ...movement, stockAfter: rowStock };
  });

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-4 p-6 max-lg:p-5 max-sm:gap-3 max-sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <button
            className="mb-1 inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-sm font-bold text-(--color-primary) hover:underline"
            type="button"
            onClick={() => onNavigate("/inventory")}
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Kembali ke Daftar Barang
          </button>
          <h1 className="m-0 truncate text-2xl font-extrabold tracking-tight text-(--color-ink)">
            {loading ? "Memuat detail barang..." : item?.name ?? "Barang"}
          </h1>
          {item && (
            <p className="mb-0 mt-1 text-xs text-(--color-ink-secondary)">
              {item.code} · {item.category} · {item.unit} · Terakhir diubah{" "}
              {formatDateTime(item.updatedAt)}
            </p>
          )}
        </div>
        {item && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-sm font-bold text-(--color-ink) transition hover:bg-slate-50"
              type="button"
              disabled={deleting}
              onClick={() => {
                setDeleteError("");
                setConfirmDelete(true);
              }}
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
              Hapus
            </button>
            <button
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-sm font-bold text-(--color-ink) transition hover:bg-slate-50"
              type="button"
              onClick={() => onNavigate(`/inventory/${item.id}/edit`)}
            >
              <Pencil aria-hidden="true" className="h-4 w-4" />
              Ubah
            </button>
            <button
              className="inline-flex h-10 cursor-not-allowed items-center gap-2 rounded-xl border-0 bg-(--color-primary) px-4 text-sm font-bold text-white opacity-60"
              type="button"
              disabled
              title="Pencatatan stok masuk belum tersedia."
            >
              <ArrowDownToLine aria-hidden="true" className="h-4 w-4" />
              Stok Masuk
            </button>
          </div>
        )}
      </header>

      {loadError && (
        <p
          className="m-0 rounded-xl bg-(--color-danger-soft) px-4 py-3 text-sm font-semibold text-(--color-danger)"
          role="alert"
        >
          {loadError}
        </p>
      )}
      {loading && (
        <p className="m-0 text-sm text-(--color-ink-muted)" role="status">
          Memuat informasi barang, penjualan, dan riwayat stok...
        </p>
      )}

      {item && (
        <>
          <section
            className="grid grid-cols-1 gap-3 sm:grid-cols-3"
            aria-label="Ringkasan barang bulan ini"
          >
            <article className="rounded-2xl border border-(--color-line) bg-(--color-surface) px-4 py-3.5">
              <h2 className="m-0 text-xs font-bold text-(--color-ink-secondary)">
                Stok Saat Ini
              </h2>
              <p className="mb-0 mt-2 text-2xl font-extrabold text-(--color-ink)">
                {numberFormatter.format(currentStock)} {item.unit}
              </p>
              <p className="mb-0 mt-2 text-xs text-(--color-ink-muted)">
                Batas minimum {numberFormatter.format(Number(item.minStockThreshold))}{" "}
                {item.unit}
              </p>
            </article>
            <article className="rounded-2xl border border-(--color-line) bg-(--color-surface) px-4 py-3.5">
              <h2 className="m-0 text-xs font-bold text-(--color-ink-secondary)">
                Terjual Bulan Ini
              </h2>
              <p className="mb-0 mt-2 text-2xl font-extrabold text-(--color-ink)">
                {numberFormatter.format(Number(monthlySales?.quantitySold ?? 0))}{" "}
                {item.unit}
              </p>
              <p className="mb-0 mt-2 text-xs text-(--color-ink-muted)">
                Dari {numberFormatter.format(Number(monthlySales?.transactionCount ?? 0))}{" "}
                transaksi
              </p>
            </article>
            <article className="rounded-2xl border border-(--color-line) bg-(--color-surface) px-4 py-3.5">
              <h2 className="m-0 text-xs font-bold text-(--color-ink-secondary)">
                Pendapatan Bulan Ini
              </h2>
              <p className="mb-0 mt-2 text-2xl font-extrabold text-emerald-700">
                {formatCurrency(monthlySales?.revenue ?? 0)}
              </p>
              <p className="mb-0 mt-2 text-xs text-(--color-ink-muted)">
                Estimasi laba kotor {formatCurrency(monthlySales?.grossProfit ?? 0)}
              </p>
            </article>
          </section>

          <section className="grid min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(245px,0.8fr)_minmax(0,1.35fr)]">
            <article className="overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)">
              <h2 className="m-0 border-b border-(--color-line) px-4 py-3 text-sm font-extrabold text-(--color-ink)">
                Informasi Barang
              </h2>
              <dl className="m-0 px-4">
                {[
                  ["Kode Barang", item.code],
                  ["Kategori", item.category],
                  ["Satuan", item.unit],
                  ["Harga Beli", formatCurrency(item.costPrice)],
                  ["Harga Jual", formatCurrency(item.sellPrice)],
                  ["Stok Minimum", `${numberFormatter.format(Number(item.minStockThreshold))} ${item.unit}`],
                ].map(([label, value]) => (
                  <div
                    className="flex min-h-8 items-center justify-between gap-3 border-b border-(--color-line) text-xs"
                    key={label}
                  >
                    <dt className="text-(--color-ink-muted)">{label}</dt>
                    <dd className="m-0 text-right font-bold text-(--color-ink)">{value}</dd>
                  </div>
                ))}
                <div className="py-2">
                  <dt className="text-xs text-(--color-ink-muted)">Deskripsi</dt>
                  <dd className="mb-0 mt-1 whitespace-pre-wrap text-xs leading-5 text-(--color-ink)">
                    {item.description || "Tidak ada deskripsi."}
                  </dd>
                </div>
              </dl>
            </article>

            <div className="grid min-w-0 gap-3">
              <article className="min-w-0 overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)">
                <div className="flex items-center justify-between gap-3 border-b border-(--color-line) px-4 py-3">
                  <h2 className="m-0 text-sm font-extrabold text-(--color-ink)">
                    Riwayat Stok Barang Ini
                  </h2>
                  <span className="text-xs font-bold text-(--color-ink-muted)">
                    {movements.length} terakhir
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-130 border-collapse text-left text-xs">
                    <thead className="bg-(--color-table-head)">
                      <tr className="h-8 border-b border-(--color-line) text-(--color-ink-muted)">
                        <th className="px-3 font-extrabold">Tanggal</th>
                        <th className="px-3 font-extrabold">Jenis</th>
                        <th className="px-3 font-extrabold">Jumlah</th>
                        <th className="px-3 font-extrabold">Stok Akhir</th>
                        <th className="px-3 font-extrabold">Catatan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movementRows.length > 0 ? movementRows.map((movement) => {
                        const isIncoming = movement.movementType === "in";
                        const kind = isIncoming ? "Masuk" : movement.saleId ? "Penjualan" : "Keluar";
                        return (
                          <tr className="border-b border-(--color-line) last:border-b-0" key={movement.id}>
                            <td className="whitespace-nowrap px-3 py-2">{formatDateTime(movement.createdAt)}</td>
                            <td className={`px-3 py-2 font-bold ${isIncoming ? "text-emerald-700" : "text-(--color-ink)"}`}>{kind}</td>
                            <td className={`whitespace-nowrap px-3 py-2 font-bold ${isIncoming ? "text-emerald-700" : "text-(--color-danger)"}`}>
                              {isIncoming ? "+" : "−"}{numberFormatter.format(Number(movement.quantity))}
                            </td>
                            <td className="px-3 py-2">{numberFormatter.format(movement.stockAfter)}</td>
                            <td className="max-w-42 truncate px-3 py-2" title={movement.note || movement.reason}>
                              {movement.note || movement.reason || "—"}
                            </td>
                          </tr>
                        );
                      }) : (
                        <tr>
                          <td className="px-3 py-5 text-center text-(--color-ink-muted)" colSpan={5}>
                            Belum ada riwayat pergerakan stok.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </article>

              <article className="min-w-0 overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)">
                <div className="flex items-center justify-between gap-3 border-b border-(--color-line) px-4 py-3">
                  <h2 className="m-0 text-sm font-extrabold text-(--color-ink)">
                    Penjualan Terakhir
                  </h2>
                  <span className="text-xs font-bold text-(--color-ink-muted)">
                    {sales.length} terakhir
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-105 border-collapse text-left text-xs">
                    <thead className="bg-(--color-table-head)">
                      <tr className="h-8 border-b border-(--color-line) text-(--color-ink-muted)">
                        <th className="px-3 font-extrabold">No. Transaksi</th>
                        <th className="px-3 font-extrabold">Tanggal</th>
                        <th className="px-3 font-extrabold">Jumlah</th>
                        <th className="px-3 font-extrabold">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sales.length > 0 ? sales.map((sale) => (
                        <tr className="border-b border-(--color-line) last:border-b-0" key={sale.id}>
                          <td className="whitespace-nowrap px-3 py-2 font-extrabold text-(--color-primary)">
                            INV-{String(sale.id).padStart(4, "0")}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">{formatDateTime(sale.saleDate)}</td>
                          <td className="whitespace-nowrap px-3 py-2">
                            {numberFormatter.format(Number(sale.quantity))} {item.unit}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-bold">{formatCurrency(sale.subtotal)}</td>
                        </tr>
                      )) : (
                        <tr>
                          <td className="px-3 py-5 text-center text-(--color-ink-muted)" colSpan={4}>
                            Belum ada penjualan untuk barang ini.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </article>
            </div>
          </section>
        </>
      )}

      {confirmDelete && item && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <section
            className="w-full max-w-md rounded-2xl border border-(--color-line) bg-(--color-surface) p-6 shadow-xl"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-detail-title"
            aria-describedby="delete-detail-description"
          >
            <h2
              className="m-0 text-lg font-extrabold text-(--color-ink)"
              id="delete-detail-title"
            >
              Hapus barang?
            </h2>
            <p
              className="mb-0 mt-2 text-sm leading-6 text-(--color-ink-secondary)"
              id="delete-detail-description"
            >
              Barang <strong>{item.name}</strong> ({item.code}) akan dihapus permanen.
              Barang yang memiliki riwayat penjualan atau stok tidak dapat dihapus.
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
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
              >
                Batal
              </button>
              <button
                className="h-10 cursor-pointer rounded-lg border-0 bg-(--color-danger) px-4 text-sm font-bold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
                type="button"
                disabled={deleting}
                onClick={() => void deleteItem()}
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
