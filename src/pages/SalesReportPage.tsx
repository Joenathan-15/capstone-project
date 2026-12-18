import { useEffect, useMemo, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Download,
  Package,
  ReceiptText,
  TrendingUp,
} from "lucide-react";
import { getDatabase } from "../lib/database";
import { formatCurrency } from "../services/currency.service";

type PeriodPreset = "today" | "week" | "month" | "custom";

type SalesSummary = {
  transactionCount: number | string;
  totalSales: number | string | null;
  totalUnits: number | string | null;
};

type DailySales = {
  date: string;
  transactionCount: number | string;
  totalSales: number | string | null;
};

type ItemSales = {
  itemId: number;
  name: string;
  unit: string;
  quantitySold: number | string;
  revenue: number | string | null;
  grossProfit: number | string | null;
};

type ReportItem = {
  itemId: number;
  name: string;
  unit: string;
  quantitySold: number;
  revenue: number;
  grossProfit: number;
};

const numberFormatter = new Intl.NumberFormat("id-ID");
const inputClasses =
  "h-10 rounded-lg border border-(--color-line) bg-(--color-surface) px-3 text-sm text-(--color-ink) outline-none focus:border-(--color-primary) focus:ring-2 focus:ring-blue-100";

function getLocalDate(date = new Date()) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

function shiftDate(value: string, days: number) {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + days);
  return getLocalDate(date);
}

function getMonday(value: string) {
  const date = new Date(`${value}T00:00:00`);
  const day = date.getDay();
  date.setDate(date.getDate() - (day === 0 ? 6 : day - 1));
  return getLocalDate(date);
}

function toSqliteDateTime(value: string) {
  return new Date(`${value}T00:00:00`).toISOString().slice(0, 19).replace("T", " ");
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
  }).format(new Date(`${value}T00:00:00`));
}

function escapeCsv(value: string | number) {
  const text = String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export default function SalesReportPage() {
  const today = useMemo(() => getLocalDate(), []);
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [startDate, setStartDate] = useState(() => `${today.slice(0, 7)}-01`);
  const [endDate, setEndDate] = useState(today);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [dailySales, setDailySales] = useState<DailySales[]>([]);
  const [items, setItems] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  useEffect(() => {
    if (!exportFeedback) return;
    const timeoutId = window.setTimeout(() => setExportFeedback(null), 6000);
    return () => window.clearTimeout(timeoutId);
  }, [exportFeedback]);

  useEffect(() => {
    if (preset === "today") {
      setStartDate(today);
      setEndDate(today);
    } else if (preset === "week") {
      setStartDate(getMonday(today));
      setEndDate(today);
    } else if (preset === "month") {
      setStartDate(`${today.slice(0, 7)}-01`);
      setEndDate(today);
    }
  }, [preset, today]);

  useEffect(() => {
    let isMounted = true;

    async function loadReport() {
      setLoading(true);
      setError("");

      if (!isTauri()) {
        setError("Laporan penjualan hanya tersedia di aplikasi desktop.");
        setLoading(false);
        return;
      }

      if (!startDate || !endDate || startDate > endDate) {
        setError("Rentang tanggal tidak valid. Pastikan tanggal awal sebelum tanggal akhir.");
        setLoading(false);
        return;
      }

      const start = toSqliteDateTime(startDate);
      const end = toSqliteDateTime(shiftDate(endDate, 1));

      try {
        const database = await getDatabase();
        const [summaryRows, dailyRows, itemRows] = await Promise.all([
          database.select<SalesSummary[]>(
            "SELECT COUNT(*) AS transactionCount, COALESCE(SUM(totalAmount), 0) AS totalSales, COALESCE((SELECT SUM(si.quantity) FROM sale_items si JOIN sales s ON s.id = si.saleId WHERE s.saleDate >= ? AND s.saleDate < ?), 0) AS totalUnits FROM sales WHERE saleDate >= ? AND saleDate < ?",
            [start, end, start, end],
          ),
          database.select<DailySales[]>(
            "SELECT strftime('%Y-%m-%d', saleDate, 'localtime') AS date, COUNT(*) AS transactionCount, SUM(totalAmount) AS totalSales FROM sales WHERE saleDate >= ? AND saleDate < ? GROUP BY strftime('%Y-%m-%d', saleDate, 'localtime') ORDER BY date",
            [start, end],
          ),
          database.select<ItemSales[]>(
            "WITH sale_gross AS (SELECT si.saleId, SUM(si.subtotal) AS gross FROM sale_items si JOIN sales s ON s.id = si.saleId WHERE s.saleDate >= ? AND s.saleDate < ? GROUP BY si.saleId) SELECT i.id AS itemId, i.name, i.unit, SUM(si.quantity) AS quantitySold, SUM(si.subtotal) AS revenue, SUM(si.subtotal - CASE WHEN sale_gross.gross > 0 THEN si.subtotal * s.discountAmount / sale_gross.gross ELSE 0 END - si.quantity * i.costPrice) AS grossProfit FROM sale_items si JOIN sales s ON s.id = si.saleId JOIN sale_gross ON sale_gross.saleId = s.id JOIN items i ON i.id = si.itemId WHERE s.saleDate >= ? AND s.saleDate < ? GROUP BY i.id, i.name, i.unit ORDER BY quantitySold DESC, revenue DESC, i.name COLLATE NOCASE",
            [start, end, start, end],
          ),
        ]);

        if (!isMounted) return;
        setSummary(summaryRows[0] ?? { transactionCount: 0, totalSales: 0, totalUnits: 0 });
        setDailySales(dailyRows);
        setItems(
          itemRows.map((item) => ({
            itemId: Number(item.itemId),
            name: item.name,
            unit: item.unit,
            quantitySold: Number(item.quantitySold),
            revenue: Number(item.revenue ?? 0),
            grossProfit: Number(item.grossProfit ?? 0),
          })),
        );
      } catch (loadError) {
        console.error("Failed to load sales report from SQLite:", loadError);
        if (isMounted) {
          setError("Laporan penjualan gagal dimuat dari database. Coba muat ulang aplikasi.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void loadReport();
    return () => {
      isMounted = false;
    };
  }, [startDate, endDate]);

  const totalSales = Number(summary?.totalSales ?? 0);
  const totalTransactions = Number(summary?.transactionCount ?? 0);
  const totalUnits = Number(summary?.totalUnits ?? 0);
  const estimatedProfit = items.reduce((total, item) => total + item.grossProfit, 0);
  const chartMax = Math.max(...dailySales.map((day) => Number(day.totalSales ?? 0)), 1);
  const bestSeller = items[0];
  const totalItemRevenue = items.reduce((total, item) => total + item.revenue, 0);

  async function exportCsv() {
    if (exporting) return;
    setExporting(true);
    setExportFeedback(null);

    const rows = [
      ["Laporan Penjualan", `${startDate} - ${endDate}`],
      ["Total Penjualan", totalSales],
      ["Jumlah Transaksi", totalTransactions],
      ["Barang Terjual", totalUnits],
      [],
      ["Nama Barang", "Jumlah Terjual", "Pendapatan", "Estimasi Laba Kotor"],
      ...items.map((item) => [
        item.name,
        `${item.quantitySold} ${item.unit}`,
        item.revenue,
        item.grossProfit,
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map((cell) => escapeCsv(cell ?? "")).join(",")).join("\r\n")}`;
    const fileName = `laporan-penjualan-${startDate}-${endDate}.csv`;

    try {
      const savedPath = await invoke<string>("export_sales_report", {
        fileName,
        csvContent: csv,
      });
      setExportFeedback({
        message: `File CSV berhasil disimpan di: ${savedPath}`,
        type: "success",
      });
    } catch (exportError) {
      console.error("Failed to export sales report:", exportError);
      setExportFeedback({
        message:
          typeof exportError === "string"
            ? `Ekspor CSV gagal: ${exportError}`
            : "Ekspor CSV gagal. Pastikan folder Unduhan dapat ditulis, lalu coba lagi.",
        type: "error",
      });
    } finally {
      setExporting(false);
    }
  }

  const periodLabel =
    startDate === endDate
      ? formatShortDate(startDate)
      : `${formatShortDate(startDate)} - ${formatShortDate(endDate)} ${endDate.slice(0, 4)}`;

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-4 p-6 max-lg:p-5 max-sm:gap-3 max-sm:p-4">
      {exportFeedback && (
        <div
          className={`fixed right-5 top-5 z-50 flex max-w-[min(90vw,540px)] items-center gap-2 rounded-xl border bg-white px-4 py-3 text-sm font-semibold shadow-lg ${
            exportFeedback.type === "success"
              ? "border-emerald-200 text-emerald-800"
              : "border-red-200 text-(--color-danger)"
          }`}
          role={exportFeedback.type === "success" ? "status" : "alert"}
          aria-live={exportFeedback.type === "success" ? "polite" : "assertive"}
        >
          {exportFeedback.type === "success" ? (
            <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0" />
          ) : (
            <AlertCircle aria-hidden="true" className="h-5 w-5 shrink-0" />
          )}
          <span className="break-all">{exportFeedback.message}</span>
        </div>
      )}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="m-0 text-2xl font-extrabold tracking-tight text-(--color-ink)">
            Laporan Penjualan
          </h1>
          <p className="mb-0 mt-1 text-sm text-(--color-ink-secondary)">
            Penjualan {periodLabel} · {numberFormatter.format(totalTransactions)} transaksi
          </p>
        </div>
        <button
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-(--color-line) bg-(--color-surface) px-3 text-sm font-bold text-(--color-ink) hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          type="button"
          disabled={loading || exporting || Boolean(error)}
          onClick={exportCsv}
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          {exporting ? "Mengekspor..." : "Ekspor CSV"}
        </button>
      </header>

      <section className="flex flex-wrap items-center gap-2" aria-label="Filter periode laporan">
        {(
          [
            ["today", "Hari Ini"],
            ["week", "Minggu Ini"],
            ["month", "Bulan Ini"],
            ["custom", "Rentang Khusus"],
          ] as const
        ).map(([value, label]) => (
          <button
            className={`h-9 cursor-pointer rounded-full border px-3.5 text-xs font-bold transition ${
              preset === value
                ? "border-(--color-primary) bg-(--color-primary) text-white"
                : "border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) hover:border-(--color-primary)"
            }`}
            key={value}
            type="button"
            aria-pressed={preset === value}
            onClick={() => setPreset(value)}
          >
            {label}
          </button>
        ))}
        {preset === "custom" && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="report-start-date">Tanggal awal</label>
            <input
              className={inputClasses}
              id="report-start-date"
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) => setStartDate(event.target.value)}
            />
            <span className="text-sm text-(--color-ink-muted)">sampai</span>
            <label className="sr-only" htmlFor="report-end-date">Tanggal akhir</label>
            <input
              className={inputClasses}
              id="report-end-date"
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </div>
        )}
      </section>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-(--color-surface) px-5 py-8 text-center text-sm font-semibold text-(--color-danger)" role="alert">
          {error}
        </div>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Ringkasan penjualan">
            {[
              {
                label: "Total Penjualan",
                value: formatCurrency(totalSales),
                note: loading ? "Memuat laporan..." : "Total setelah diskon",
                icon: TrendingUp,
                valueClass: "text-(--color-ink)",
              },
              {
                label: "Jumlah Transaksi",
                value: numberFormatter.format(totalTransactions),
                note: "Transaksi pada periode ini",
                icon: ReceiptText,
                valueClass: "text-(--color-ink)",
              },
              {
                label: "Barang Terjual",
                value: `${numberFormatter.format(totalUnits)} unit`,
                note: `${items.length} jenis barang`,
                icon: Package,
                valueClass: "text-(--color-ink)",
              },
              {
                label: "Estimasi Laba Kotor",
                value: formatCurrency(estimatedProfit),
                note: "Dihitung memakai harga modal saat ini",
                icon: CalendarDays,
                valueClass: "text-emerald-700",
              },
            ].map(({ label, value, note, icon: Icon, valueClass }) => (
              <article className="min-w-0 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 py-3.5" key={label}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="m-0 text-xs font-bold text-(--color-ink-secondary)">{label}</h2>
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-(--color-ink-muted)" />
                </div>
                <p className={`mb-0 mt-1.5 truncate text-xl font-extrabold ${valueClass}`}>{value}</p>
                <p className="mb-0 mt-1 truncate text-[11px] text-(--color-ink-muted)">{note}</p>
              </article>
            ))}
          </section>

          <div className="grid min-w-0 items-start gap-3 xl:grid-cols-[minmax(0,1.8fr)_minmax(250px,0.9fr)]">
            <section className="min-w-0 overflow-hidden rounded-xl border border-(--color-line) bg-(--color-surface)" aria-labelledby="daily-sales-title">
              <div className="flex items-center justify-between gap-3 border-b border-(--color-line) px-4 py-3.5">
                <h2 className="m-0 text-sm font-extrabold text-(--color-ink)" id="daily-sales-title">
                  Tren Penjualan Harian
                </h2>
                <span className="text-xs font-bold text-(--color-primary)">{formatCurrency(totalSales)}</span>
              </div>
              {loading ? (
                <p className="m-0 px-4 py-12 text-center text-sm text-(--color-ink-muted)">Memuat tren penjualan...</p>
              ) : dailySales.length === 0 ? (
                <p className="m-0 px-4 py-12 text-center text-sm text-(--color-ink-muted)">Belum ada penjualan pada periode ini.</p>
              ) : (
                <div className="flex h-40 items-end gap-2 overflow-x-auto px-4 pb-3 pt-5">
                  {dailySales.map((day, index) => {
                    const amount = Number(day.totalSales ?? 0);
                    const height = Math.max((amount / chartMax) * 100, 4);
                    return (
                      <div className="flex h-full min-w-10 flex-1 flex-col items-center justify-end gap-1" key={day.date}>
                        <span className="whitespace-nowrap text-[9px] font-semibold text-(--color-ink-secondary)">
                          {formatCurrency(amount)}
                        </span>
                        <div className="flex w-full flex-1 items-end">
                          <div
                            className={`w-full rounded-t-sm ${index === dailySales.length - 1 ? "bg-emerald-700" : "bg-(--color-primary)"}`}
                            style={{ height: `${height}%` }}
                            title={`${day.date}: ${formatCurrency(amount)} · ${numberFormatter.format(Number(day.transactionCount))} transaksi`}
                          />
                        </div>
                        <span className="whitespace-nowrap text-[10px] text-(--color-ink-muted)">
                          {formatShortDate(day.date)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="overflow-hidden rounded-xl border border-(--color-line) bg-(--color-surface)" aria-labelledby="best-seller-title">
              <div className="border-b border-(--color-line) px-4 py-3.5">
                <h2 className="m-0 text-sm font-extrabold text-(--color-ink)" id="best-seller-title">
                  Barang Terlaris
                </h2>
              </div>
              {loading ? (
                <p className="m-0 px-4 py-8 text-center text-sm text-(--color-ink-muted)">Memuat barang terlaris...</p>
              ) : bestSeller ? (
                <ol className="m-0 grid list-none gap-3 p-4">
                  {items.slice(0, 5).map((item, index) => (
                    <li className="flex min-w-0 items-center justify-between gap-3" key={item.itemId}>
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-blue-50 text-[10px] font-extrabold text-(--color-primary)">
                          {index + 1}
                        </span>
                        <span className="truncate text-xs font-bold text-(--color-ink)">{item.name}</span>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-(--color-ink-secondary)">
                        {numberFormatter.format(item.quantitySold)} {item.unit}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="m-0 px-4 py-8 text-center text-sm text-(--color-ink-muted)">Belum ada barang terjual.</p>
              )}
            </section>
          </div>

          <section className="min-w-0 overflow-hidden rounded-xl border border-(--color-line) bg-(--color-surface)" aria-labelledby="item-sales-title">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--color-line) px-4 py-3.5">
              <h2 className="m-0 text-sm font-extrabold text-(--color-ink)" id="item-sales-title">
                Rincian Penjualan per Barang
              </h2>
              <span className="text-xs text-(--color-ink-muted)">{numberFormatter.format(items.length)} jenis barang</span>
            </div>
            {loading ? (
              <p className="m-0 px-4 py-10 text-center text-sm text-(--color-ink-muted)">Memuat rincian penjualan...</p>
            ) : items.length === 0 ? (
              <p className="m-0 px-4 py-10 text-center text-sm text-(--color-ink-muted)">Tidak ada rincian penjualan untuk periode ini.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-160 border-collapse text-left">
                  <thead className="bg-(--color-table-head)">
                    <tr className="h-9 border-b border-(--color-line)">
                      <th className="px-4 text-[11px] font-extrabold text-(--color-ink-muted)">Barang</th>
                      <th className="whitespace-nowrap px-3 text-right text-[11px] font-extrabold text-(--color-ink-muted)">Terjual</th>
                      <th className="whitespace-nowrap px-3 text-right text-[11px] font-extrabold text-(--color-ink-muted)">Pendapatan</th>
                      <th className="whitespace-nowrap px-3 text-right text-[11px] font-extrabold text-(--color-ink-muted)">Laba Kotor*</th>
                      <th className="whitespace-nowrap px-4 text-right text-[11px] font-extrabold text-(--color-ink-muted)">% Pendapatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr className="h-10 border-b border-(--color-line) last:border-b-0" key={item.itemId}>
                        <td className="max-w-0 px-4 text-xs font-bold text-(--color-ink)">{item.name}</td>
                        <td className="whitespace-nowrap px-3 text-right text-xs text-(--color-ink-secondary)">
                          {numberFormatter.format(item.quantitySold)} {item.unit}
                        </td>
                        <td className="whitespace-nowrap px-3 text-right text-xs font-bold text-(--color-ink)">
                          {formatCurrency(item.revenue)}
                        </td>
                        <td className="whitespace-nowrap px-3 text-right text-xs font-bold text-emerald-700">
                          {formatCurrency(item.grossProfit)}
                        </td>
                        <td className="whitespace-nowrap px-4 text-right text-xs text-(--color-ink-secondary)">
                          {totalItemRevenue > 0 ? `${((item.revenue / totalItemRevenue) * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%` : "0%"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="m-0 border-t border-(--color-line) px-4 py-2 text-[10px] text-(--color-ink-muted)">
              *Estimasi laba kotor memakai harga modal barang saat ini; diskon dibagi secara proporsional ke barang pada transaksi.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
