import { useEffect, useMemo, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { getDatabase } from "../lib/database";
import { formatDateTime } from "../services/date-time.service";

type MovementType = "Masuk" | "Keluar" | "Penjualan";
type MovementFilter = "Semua" | MovementType;

type StockMovement = {
  id: number;
  date: string;
  code: string;
  item: string;
  type: MovementType;
  direction: "in" | "out";
  quantity: number;
  before: number;
  after: number;
  note: string;
};

type StockMovementRow = {
  id: number | string;
  itemId: number | string;
  movementType: "in" | "out";
  quantity: number | string;
  reason: string;
  note: string | null;
  saleId: number | string | null;
  reference: string | null;
  createdAt: string;
  itemCode: string;
  itemName: string;
  currentStock: number | string;
};

const filters: MovementFilter[] = ["Semua", "Masuk", "Keluar", "Penjualan"];
const pageSize = 8;
const numberFormatter = new Intl.NumberFormat("id-ID");

function getDefaultDateRange() {
  const now = new Date();
  const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const toInputDate = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

  return {
    start: toInputDate(previousMonthStart),
    end: toInputDate(currentMonthEnd),
  };
}

function getMovementType(row: StockMovementRow): MovementType {
  const reason = row.reason.trim().toLocaleLowerCase("id");
  if (row.saleId !== null || reason === "penjualan") return "Penjualan";
  if (row.movementType === "in") return "Masuk";
  return "Keluar";
}

function getTypeClasses(type: MovementType) {
  switch (type) {
    case "Masuk":
      return "text-(--color-income)";
    case "Keluar":
      return "text-(--color-danger)";
    case "Penjualan":
      return "text-(--color-primary)";

  }
}

export default function StockHistoryPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<MovementFilter>("Semua");
  const [startDate, setStartDate] = useState(() => getDefaultDateRange().start);
  const [endDate, setEndDate] = useState(() => getDefaultDateRange().end);
  const [page, setPage] = useState(1);
  const [actionMessage, setActionMessage] = useState("");

  useEffect(() => {
    let isMounted = true;

    if (!isTauri()) {
      setLoadError("Data riwayat stok hanya dapat dimuat di aplikasi desktop.");
      setLoading(false);
      return () => {
        isMounted = false;
      };
    }

    async function loadMovements() {
      try {
        const database = await getDatabase();
        const rows = await database.select<StockMovementRow[]>(
          `SELECT
             sm.id,
             sm.itemId,
             sm.movementType,
             sm.quantity,
             sm.reason,
             sm.note,
             sm.saleId,
             sm.reference,
             sm.createdAt,
             i.code AS itemCode,
             i.name AS itemName,
             i.stockQty AS currentStock
           FROM stock_movements sm
           JOIN items i ON i.id = sm.itemId
           ORDER BY datetime(sm.createdAt) DESC, sm.id DESC`,
        );

        const stockBeforeByItem = new Map<number, number>();
        const loadedMovements = rows.map((row) => {
          const itemId = Number(row.itemId);
          const quantity = Number(row.quantity);
          const currentStock = stockBeforeByItem.get(itemId) ?? Number(row.currentStock);
          const decreasesStock = row.movementType === "out";
          const before = currentStock + (decreasesStock ? quantity : -quantity);
          stockBeforeByItem.set(itemId, before);

          const saleId = row.saleId === null ? null : Number(row.saleId);
          const note = saleId !== null
            ? `INV-${String(saleId).padStart(4, "0")}`
            : row.reference?.trim() || row.note?.trim() || row.reason;

          return {
            id: Number(row.id),
            date: row.createdAt,
            code: row.itemCode,
            item: row.itemName,
            type: getMovementType(row),
            direction: row.movementType,
            quantity,
            before,
            after: currentStock,
            note,
          } satisfies StockMovement;
        });

        if (isMounted) setMovements(loadedMovements);
      } catch (error) {
        console.error("Failed to load stock movement history from SQLite:", error);
        if (isMounted) {
          setLoadError("Riwayat stok gagal dimuat dari SQLite. Pastikan migrasi database berhasil, lalu coba lagi.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void loadMovements();
    return () => {
      isMounted = false;
    };
  }, []);

  const filteredMovements = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id");
    return movements.filter((movement) => {
      const movementDate = movement.date.slice(0, 10);
      const searchableText = `${movement.code} ${movement.item} ${movement.note}`.toLocaleLowerCase("id");
      const matchesSearch = !query || searchableText.includes(query);
      const matchesType = filter === "Semua" || movement.type === filter;
      const matchesStart = !startDate || movementDate >= startDate;
      const matchesEnd = !endDate || movementDate <= endDate;
      return matchesSearch && matchesType && matchesStart && matchesEnd;
    });
  }, [movements, search, filter, startDate, endDate]);

  const totalPages = Math.max(1, Math.ceil(filteredMovements.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleMovements = filteredMovements.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const firstResult = filteredMovements.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const lastResult = Math.min(currentPage * pageSize, filteredMovements.length);
  const pageStart = Math.max(1, Math.min(currentPage - 1, totalPages - 2));
  const visiblePages = Array.from(
    { length: Math.min(totalPages, 3) },
    (_, index) => pageStart + index,
  );

  function resetToFirstPage() {
    setPage(1);
  }

  function showActionMessage(message: string) {
    setActionMessage(message);
    window.setTimeout(() => setActionMessage(""), 3500);
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-5 p-8 max-lg:p-6 max-sm:gap-4 max-sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 text-3xl font-extrabold tracking-tight text-(--color-ink)">
            Riwayat Stok
          </h1>
          <p className="mb-0 mt-1.5 text-sm text-(--color-ink-secondary)">
            Semua perubahan stok tercatat otomatis dan tidak bisa diubah.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-xs font-bold text-(--color-ink) transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
            type="button"
            onClick={() => showActionMessage("Ekspor CSV belum tersedia untuk riwayat stok.")}
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            Ekspor CSV
          </button>
          <button
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border-0 bg-(--color-primary) px-4 text-xs font-bold text-white transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            type="button"
            onClick={() => onNavigate("/stock-out")}
          >
            <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
            Penyesuaian Stok
          </button>
        </div>
      </header>

      <section className="grid grid-cols-[minmax(220px,1fr)_minmax(170px,auto)_minmax(170px,auto)] gap-2.5 max-md:grid-cols-1" aria-label="Pencarian dan rentang tanggal">
        <label className="flex h-11 min-w-0 items-center gap-2.5 rounded-xl border border-(--color-line) bg-(--color-surface) px-3 text-(--color-ink-muted) focus-within:border-(--color-primary) focus-within:ring-2 focus-within:ring-blue-100">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="sr-only">Cari barang</span>
          <input
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-xs text-(--color-ink) outline-none placeholder:text-(--color-ink-muted)"
            type="search"
            placeholder="Cari kode atau nama barang"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              resetToFirstPage();
            }}
          />
        </label>
        <label className="relative flex min-w-0 items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-3">
          <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 text-(--color-ink-secondary)" />
          <span className="shrink-0 text-xs font-semibold text-(--color-ink)">Dari:</span>
          <input
            aria-label="Tanggal mulai"
            className="h-10 min-w-0 flex-1 cursor-pointer border-0 bg-transparent text-xs font-semibold text-(--color-ink) outline-none"
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(event) => {
              setStartDate(event.target.value);
              resetToFirstPage();
            }}
          />
        </label>
        <label className="relative flex min-w-0 items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-3">
          <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 text-(--color-ink-secondary)" />
          <span className="shrink-0 text-xs font-semibold text-(--color-ink)">Sampai:</span>
          <input
            aria-label="Tanggal akhir"
            className="h-10 min-w-0 flex-1 cursor-pointer border-0 bg-transparent text-xs font-semibold text-(--color-ink) outline-none"
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => {
              setEndDate(event.target.value);
              resetToFirstPage();
            }}
          />
        </label>
      </section>

      <nav className="flex flex-wrap gap-2" aria-label="Filter jenis pergerakan stok">
        {filters.map((movementFilter) => {
          const isSelected = filter === movementFilter;
          return (
            <button
              className={`h-9 cursor-pointer rounded-full border px-4 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) ${
                isSelected
                  ? "border-(--color-primary) bg-(--color-primary) text-white"
                  : "border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) hover:bg-slate-50"
              }`}
              type="button"
              key={movementFilter}
              aria-pressed={isSelected}
              onClick={() => {
                setFilter(movementFilter);
                resetToFirstPage();
              }}
            >
              {movementFilter}
            </button>
          );
        })}
      </nav>

      {actionMessage && (
        <p className="m-0 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 py-3 text-sm text-(--color-ink-secondary)" role="status">
          {actionMessage}
        </p>
      )}

      <section className="min-w-0 overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)" aria-label="Tabel riwayat stok">
        <div className="overflow-x-auto">
          <table className="w-full min-w-220 table-fixed border-collapse text-left">
            <thead className="bg-(--color-table-head)">
              <tr className="h-11 border-b border-(--color-line)">
                <th className="w-30 px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Tanggal</th>
                <th className="px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Barang</th>
                <th className="w-22 px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Jenis</th>
                <th className="w-20 px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Jumlah</th>
                <th className="w-22 px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Stok Sebelum</th>
                <th className="w-22 px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Stok Sesudah</th>
                <th className="w-34 px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Catatan</th>
              </tr>
            </thead>
            <tbody>
              {loading || loadError ? (
                <tr>
                  <td className="h-28 px-4 text-center text-sm text-(--color-ink-muted)" colSpan={7} role={loadError ? "alert" : undefined}>
                    {loading ? "Memuat riwayat stok..." : loadError}
                  </td>
                </tr>
              ) : visibleMovements.length > 0 ? (
                visibleMovements.map((movement) => (
                  <tr className="h-10 border-b border-(--color-line) last:border-b-0" key={movement.id}>
                    <td className="whitespace-nowrap px-3 text-[11px] font-semibold text-(--color-ink)">{formatDateTime(movement.date).replace(/\/\d{4}/, "")}</td>
                    <td className="truncate px-3 text-[11px] font-bold text-(--color-ink)" title={`${movement.code} · ${movement.item}`}>{movement.item}</td>
                    <td className={`whitespace-nowrap px-3 text-[11px] font-extrabold ${getTypeClasses(movement.type)}`}>{movement.type}</td>
                      <td className={`whitespace-nowrap px-3 text-[11px] font-extrabold ${movement.direction === "in" ? "text-(--color-income)" : "text-(--color-danger)"}`}>
                      {movement.direction === "in" ? "+" : "−"}{numberFormatter.format(movement.quantity)}
                    </td>
                    <td className="px-3 text-[11px] font-semibold text-(--color-ink)">{numberFormatter.format(movement.before)}</td>
                    <td className="px-3 text-[11px] font-extrabold text-(--color-ink)">{numberFormatter.format(movement.after)}</td>
                    <td className="truncate px-3 text-[11px] text-(--color-ink-secondary)" title={movement.note}>{movement.note}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="h-28 px-4 text-center text-sm text-(--color-ink-muted)" colSpan={7}>
                    {movements.length === 0 ? "Belum ada riwayat pergerakan stok." : "Tidak ada pergerakan stok yang cocok dengan filter."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="flex min-h-10 flex-wrap items-center justify-between gap-3 px-3 py-1.5">
          <p className="m-0 text-[11px] text-(--color-ink-secondary)">
            {loading || loadError
              ? ""
              : `Menampilkan ${firstResult}–${lastResult} dari ${numberFormatter.format(filteredMovements.length)} pergerakan`}
          </p>
          <nav className="flex items-center gap-1.5" aria-label="Navigasi halaman riwayat stok">
            <button
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              aria-label="Halaman sebelumnya"
              disabled={currentPage <= 1 || loading || Boolean(loadError)}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            {visiblePages.map((pageNumber) => (
              <button
                className={`grid h-8 w-8 cursor-pointer place-items-center rounded-lg border text-xs font-semibold ${
                  pageNumber === currentPage
                    ? "border-(--color-primary) bg-(--color-primary) text-white"
                    : "border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) hover:bg-slate-50"
                }`}
                type="button"
                key={pageNumber}
                aria-current={pageNumber === currentPage ? "page" : undefined}
                disabled={loading || Boolean(loadError)}
                onClick={() => setPage(pageNumber)}
              >
                {pageNumber}
              </button>
            ))}
            <button
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              aria-label="Halaman berikutnya"
              disabled={currentPage >= totalPages || loading || Boolean(loadError)}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            >
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </nav>
        </footer>
      </section>
    </div>
  );
}
