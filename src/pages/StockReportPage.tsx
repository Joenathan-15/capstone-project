import { useEffect, useMemo, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { CalendarDays, ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { getDatabase } from "../lib/database";
import { formatCurrency } from "../services/currency.service";

type Period = "Hari Ini" | "Minggu Ini" | "Bulan Ini" | "Rentang Khusus";

type StockSummaryRow = {
  id: number;
  code: string;
  name: string;
  costPrice: number;
  currentStock: number;
  minStockThreshold: number;
  openingStock: number;
  incoming: number;
  outgoing: number;
  sold: number;
  endingStock: number;
  belowMinimum: boolean;
};

type StockSummaryDbRow = {
  id: number | string;
  code: string;
  name: string;
  costPrice: number | string;
  currentStock: number | string;
  minStockThreshold: number | string;
  incoming: number | string;
  outgoing: number | string;
  sold: number | string;
  netMovementSinceStart: number | string;
};

const periods: Period[] = ["Hari Ini", "Minggu Ini", "Bulan Ini", "Rentang Khusus"];
const pageSize = 7;
const numberFormatter = new Intl.NumberFormat("id-ID");
const dayFormatter = new Intl.DateTimeFormat("id-ID", { day: "2-digit" });
const longDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "long",
  year: "numeric",
});

function toDateInputValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getDateRange(period: Period, customStart: string, customEnd: string) {
  if (period === "Rentang Khusus") return { start: customStart, end: customEnd };

  const today = new Date();
  const todayValue = toDateInputValue(today);
  if (period === "Hari Ini") return { start: todayValue, end: todayValue };
  if (period === "Minggu Ini") {
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const daysSinceMonday = (monday.getDay() + 6) % 7;
    monday.setDate(monday.getDate() - daysSinceMonday);
    return { start: toDateInputValue(monday), end: todayValue };
  }

  return {
    start: toDateInputValue(new Date(today.getFullYear(), today.getMonth(), 1)),
    end: todayValue,
  };
}

function formatPeriodCaption(start: string, end: string) {
  if (!start || !end) return "Pilih rentang tanggal untuk melihat rekap stok.";
  const startDate = new Date(`${start}T00:00:00`);
  const endDate = new Date(`${end}T00:00:00`);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return "Pilih rentang tanggal untuk melihat rekap stok.";
  }

  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  const rangeText = sameMonth
    ? `${dayFormatter.format(startDate)}–${longDateFormatter.format(endDate)}`
    : `${longDateFormatter.format(startDate)}–${longDateFormatter.format(endDate)}`;
  return `Stok per barang untuk periode ${rangeText}.`;
}

function SummaryCard({
  label,
  value,
  detail,
  valueClass = "text-(--color-ink)",
}: {
  label: string;
  value: string;
  detail: string;
  valueClass?: string;
}) {
  return (
    <article className="flex min-h-22 flex-col justify-between rounded-2xl border border-(--color-line) bg-(--color-surface) px-4 py-3.5">
      <h2 className="m-0 text-xs font-semibold text-(--color-ink-secondary)">{label}</h2>
      <p className={`m-0 text-xl font-extrabold leading-6 tracking-tight ${valueClass}`}>{value}</p>
      <p className="m-0 text-[11px] text-(--color-ink-muted)">{detail}</p>
    </article>
  );
}

export default function StockReportPage() {
  const [period, setPeriod] = useState<Period>("Bulan Ini");
  const [search, setSearch] = useState("");
  const [customStart, setCustomStart] = useState(() => {
    const today = new Date();
    return toDateInputValue(new Date(today.getFullYear(), today.getMonth(), 1));
  });
  const [customEnd, setCustomEnd] = useState(() => toDateInputValue(new Date()));
  const [reportRows, setReportRows] = useState<StockSummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [page, setPage] = useState(1);
  const range = useMemo(
    () => getDateRange(period, customStart, customEnd),
    [period, customStart, customEnd],
  );

  useEffect(() => {
    let isMounted = true;

    if (!isTauri()) {
      setLoadError("Data rekap stok hanya dapat dimuat di aplikasi desktop.");
      setLoading(false);
      return () => {
        isMounted = false;
      };
    }
    if (!range.start || !range.end || range.start > range.end) {
      setLoadError("Pilih rentang tanggal yang valid untuk melihat rekap stok.");
      setLoading(false);
      return () => {
        isMounted = false;
      };
    }

    async function loadStockReport() {
      setLoading(true);
      setLoadError("");
      try {
        const database = await getDatabase();
        const rows = await database.select<StockSummaryDbRow[]>(
          `SELECT
             i.id,
             i.code,
             i.name,
             i.costPrice,
             i.stockQty AS currentStock,
             i.minStockThreshold,
             COALESCE(SUM(CASE
               WHEN date(sm.createdAt) >= $1 AND date(sm.createdAt) <= $2
                 AND sm.movementType = 'in'
               THEN sm.quantity ELSE 0 END), 0) AS incoming,
             COALESCE(SUM(CASE
               WHEN date(sm.createdAt) >= $1 AND date(sm.createdAt) <= $2
                 AND sm.movementType = 'out'
                 AND sm.saleId IS NULL
                 AND LOWER(COALESCE(sm.reason, '')) <> 'penjualan'
               THEN sm.quantity ELSE 0 END), 0) AS outgoing,
             COALESCE(SUM(CASE
               WHEN date(sm.createdAt) >= $1 AND date(sm.createdAt) <= $2
                 AND sm.movementType = 'out'
                 AND (sm.saleId IS NOT NULL OR LOWER(COALESCE(sm.reason, '')) = 'penjualan')
               THEN sm.quantity ELSE 0 END), 0) AS sold,
             COALESCE(SUM(CASE
               WHEN date(sm.createdAt) >= $1 AND sm.movementType = 'in' THEN sm.quantity
               WHEN date(sm.createdAt) >= $1 AND sm.movementType = 'out' THEN -sm.quantity
               ELSE 0 END), 0) AS netMovementSinceStart
           FROM items i
           LEFT JOIN stock_movements sm ON sm.itemId = i.id
           WHERE i.isDeleted = 0
           GROUP BY i.id, i.code, i.name, i.costPrice, i.stockQty, i.minStockThreshold
           ORDER BY i.name COLLATE NOCASE`,
          [range.start, range.end],
        );

        const loadedRows = rows.map((row) => {
          const currentStock = Number(row.currentStock);
          const costPrice = Number(row.costPrice);
          const minStockThreshold = Number(row.minStockThreshold);
          const incoming = Number(row.incoming);
          const outgoing = Number(row.outgoing);
          const sold = Number(row.sold);
          const openingStock = currentStock - Number(row.netMovementSinceStart);
          const endingStock = openingStock + incoming - outgoing - sold;

          return {
            id: Number(row.id),
            code: row.code,
            name: row.name,
            costPrice,
            currentStock,
            minStockThreshold,
            openingStock,
            incoming,
            outgoing,
            sold,
            endingStock,
            belowMinimum: minStockThreshold > 0 && endingStock <= minStockThreshold,
          } satisfies StockSummaryRow;
        });

        if (isMounted) setReportRows(loadedRows);
      } catch (error) {
        console.error("Failed to load stock report from SQLite:", error);
        if (isMounted) {
          setLoadError("Rekap stok gagal dimuat dari SQLite. Pastikan migrasi database berhasil, lalu coba lagi.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void loadStockReport();
    return () => {
      isMounted = false;
    };
  }, [range.start, range.end]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id");
    if (!query) return reportRows;
    return reportRows.filter(
      (row) =>
        row.code.toLocaleLowerCase("id").includes(query) ||
        row.name.toLocaleLowerCase("id").includes(query),
    );
  }, [reportRows, search]);

  const totalUnits = reportRows.reduce((total, row) => total + row.currentStock, 0);
  const stockValue = reportRows.reduce((total, row) => total + row.currentStock * row.costPrice, 0);
  const outOfStockCount = reportRows.filter((row) => row.currentStock <= 0).length;
  const belowMinimumCount = reportRows.filter(
    (row) => row.minStockThreshold > 0 && row.currentStock <= row.minStockThreshold,
  ).length;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleRows = filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const firstResult = filteredRows.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const lastResult = Math.min(currentPage * pageSize, filteredRows.length);
  const pageStart = Math.max(1, Math.min(currentPage - 1, totalPages - 2));
  const visiblePages = Array.from({ length: Math.min(totalPages, 3) }, (_, index) => pageStart + index);

  function showExportNotice() {
    setActionMessage("Ekspor CSV belum tersedia untuk rekap stok.");
    window.setTimeout(() => setActionMessage(""), 3500);
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-4 p-8 max-lg:p-6 max-sm:gap-4 max-sm:p-4">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 text-3xl font-extrabold tracking-tight text-(--color-ink)">Rekap Stok</h1>
          <p className="mb-0 mt-1 text-sm text-(--color-ink-secondary)">{formatPeriodCaption(range.start, range.end)}</p>
        </div>
        <button
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-xs font-bold text-(--color-ink) transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
          type="button"
          onClick={showExportNotice}
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          Ekspor CSV
        </button>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-3" aria-label="Filter periode dan pencarian barang">
        <div className="flex flex-wrap gap-2">
          {periods.map((option) => {
            const selected = period === option;
            return (
              <button
                className={`h-9 cursor-pointer rounded-full border px-4 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) ${
                  selected
                    ? "border-(--color-primary) bg-(--color-primary) text-white"
                    : "border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) hover:bg-slate-50"
                }`}
                type="button"
                key={option}
                aria-pressed={selected}
                onClick={() => {
                  setPeriod(option);
                  setPage(1);
                }}
              >
                {option}
              </button>
            );
          })}
        </div>

        <label className="flex h-10 w-full max-w-60 min-w-48 items-center gap-2 rounded-full border border-(--color-line) bg-(--color-surface) px-3.5 text-(--color-ink-muted) focus-within:border-(--color-primary) focus-within:ring-2 focus-within:ring-blue-100">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="sr-only">Cari barang</span>
          <input
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-xs text-(--color-ink) outline-none placeholder:text-(--color-ink-muted)"
            type="search"
            placeholder="Cari barang"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
      </section>

      {period === "Rentang Khusus" && (
        <section className="flex flex-wrap items-center gap-2.5" aria-label="Rentang tanggal khusus">
          <label className="flex h-10 items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-3 text-xs font-semibold text-(--color-ink-secondary)">
            <CalendarDays aria-hidden="true" className="h-4 w-4" />
            Dari
            <input
              aria-label="Tanggal mulai"
              className="min-w-32 cursor-pointer border-0 bg-transparent text-xs font-semibold text-(--color-ink) outline-none"
              type="date"
              value={customStart}
              max={customEnd || undefined}
              onChange={(event) => {
                setCustomStart(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="flex h-10 items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-3 text-xs font-semibold text-(--color-ink-secondary)">
            <CalendarDays aria-hidden="true" className="h-4 w-4" />
            Sampai
            <input
              aria-label="Tanggal akhir"
              className="min-w-32 cursor-pointer border-0 bg-transparent text-xs font-semibold text-(--color-ink) outline-none"
              type="date"
              value={customEnd}
              min={customStart || undefined}
              onChange={(event) => {
                setCustomEnd(event.target.value);
                setPage(1);
              }}
            />
          </label>
        </section>
      )}

      <section className="grid grid-cols-4 gap-3 max-lg:grid-cols-2 max-sm:grid-cols-1" aria-label="Ringkasan stok">
        <SummaryCard
          label="Total Barang"
          value={loading ? "Memuat..." : `${numberFormatter.format(reportRows.length)} jenis`}
          detail={loading ? "" : `${numberFormatter.format(belowMinimumCount)} barang di bawah minimum`}
        />
        <SummaryCard
          label="Total Unit"
          value={loading ? "Memuat..." : `${numberFormatter.format(totalUnits)} unit`}
          detail="Seluruh stok saat ini"
        />
        <SummaryCard
          label="Nilai Stok"
          value={loading ? "Memuat..." : formatCurrency(stockValue)}
          detail="Dihitung dari harga beli"
        />
        <SummaryCard
          label="Stok Habis"
          value={loading ? "Memuat..." : `${numberFormatter.format(outOfStockCount)} barang`}
          detail="Perlu segera diisi"
          valueClass="text-(--color-danger)"
        />
      </section>

      {actionMessage && (
        <p className="m-0 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 py-3 text-sm text-(--color-ink-secondary)" role="status">
          {actionMessage}
        </p>
      )}

      <section className="min-w-0 overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)" aria-label="Tabel rekap stok">
        <div className="overflow-x-auto">
          <table className="w-full min-w-225 table-fixed border-collapse text-left">
            <thead className="bg-(--color-table-head)">
              <tr className="h-10 border-b border-(--color-line)">
                <th className="w-25 px-3.5 text-[11px] font-extrabold text-(--color-ink-muted)">Kode</th>
                <th className="px-3.5 text-[11px] font-extrabold text-(--color-ink-muted)">Nama Barang</th>
                <th className="w-22 px-3.5 text-center text-[11px] font-extrabold text-(--color-ink-muted)">Stok Awal</th>
                <th className="w-20 px-3.5 text-center text-[11px] font-extrabold text-(--color-ink-muted)">Masuk</th>
                <th className="w-20 px-3.5 text-center text-[11px] font-extrabold text-(--color-ink-muted)">Keluar</th>
                <th className="w-20 px-3.5 text-center text-[11px] font-extrabold text-(--color-ink-muted)">Terjual</th>
                <th className="w-22 px-3.5 text-right text-[11px] font-extrabold text-(--color-ink-muted)">Stok Akhir</th>
              </tr>
            </thead>
            <tbody>
              {loading || loadError ? (
                <tr>
                  <td className="h-24 px-4 text-center text-sm text-(--color-ink-muted)" colSpan={7} role={loadError ? "alert" : undefined}>
                    {loading ? "Memuat rekap stok..." : loadError}
                  </td>
                </tr>
              ) : visibleRows.length > 0 ? (
                visibleRows.map((row) => (
                  <tr
                    className={`h-10 border-b border-(--color-line) last:border-b-0 ${row.belowMinimum ? "bg-[#fbf0d9]" : "bg-(--color-surface)"}`}
                    key={row.id}
                  >
                    <td className="whitespace-nowrap px-3.5 text-xs font-semibold text-(--color-ink-secondary)">{row.code}</td>
                    <td className="truncate px-3.5 text-xs font-extrabold text-(--color-ink)" title={row.name}>{row.name}</td>
                    <td className="px-3.5 text-center text-xs font-semibold text-(--color-ink)">{numberFormatter.format(row.openingStock)}</td>
                    <td className="px-3.5 text-center text-xs font-bold text-(--color-income)">{numberFormatter.format(row.incoming)}</td>
                    <td className="px-3.5 text-center text-xs font-bold text-(--color-danger)">{numberFormatter.format(row.outgoing)}</td>
                    <td className="px-3.5 text-center text-xs font-semibold text-(--color-ink)">{numberFormatter.format(row.sold)}</td>
                    <td className={`px-3.5 text-right text-xs font-extrabold ${row.belowMinimum ? "text-(--color-danger)" : "text-(--color-ink)"}`}>
                      {numberFormatter.format(row.endingStock)}{row.belowMinimum && <span className="ml-1">!</span>}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="h-24 px-4 text-center text-sm text-(--color-ink-muted)" colSpan={7}>
                    {reportRows.length === 0 ? "Belum ada barang di database." : "Tidak ada barang yang cocok dengan pencarian."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="flex min-h-10 flex-wrap items-center justify-between gap-3 px-3.5 py-2">
          <p className="m-0 inline-flex items-center gap-2 text-[11px] text-(--color-ink-secondary)">
            <span aria-hidden="true" className="h-3 w-3 rounded border border-[#b7791f] bg-[#fbf0d9]" />
            Baris kuning: stok di bawah batas minimum
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <p className="m-0 text-[11px] text-(--color-ink-secondary)">
              {loading || loadError
                ? ""
                : `Menampilkan ${firstResult}–${lastResult} dari ${numberFormatter.format(filteredRows.length)} barang`}
            </p>
            <nav className="flex items-center gap-1" aria-label="Navigasi halaman rekap stok">
              <button
                className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) disabled:cursor-not-allowed disabled:opacity-50"
                type="button"
                aria-label="Halaman sebelumnya"
                disabled={currentPage <= 1 || loading || Boolean(loadError)}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft aria-hidden="true" className="h-4 w-4" />
              </button>
              {visiblePages.map((pageNumber) => (
                <button
                  className={`grid h-7 min-w-7 cursor-pointer place-items-center rounded-lg border px-1.5 text-[11px] font-semibold ${pageNumber === currentPage ? "border-(--color-primary) bg-(--color-primary) text-white" : "border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) hover:bg-slate-50"}`}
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
                className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) disabled:cursor-not-allowed disabled:opacity-50"
                type="button"
                aria-label="Halaman berikutnya"
                disabled={currentPage >= totalPages || loading || Boolean(loadError)}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              >
                <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </nav>
          </div>
        </footer>
      </section>
    </div>
  );
}
