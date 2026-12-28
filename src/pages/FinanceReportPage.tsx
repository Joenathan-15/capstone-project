import { useEffect, useMemo, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { CalendarDays, CheckCircle2, Download, XCircle } from "lucide-react";
import { getDatabase } from "../lib/database";
import { formatCurrency } from "../services/currency.service";
import { formatShortDate } from "../services/date-time.service";

type Period = "Hari Ini" | "Minggu Ini" | "Bulan Ini" | "Rentang Khusus";

type FinanceSummary = {
  income: number;
  expenses: number;
  incomeCount: number;
  expenseCount: number;
  grossProfit: number;
};

type FinanceSummaryRow = {
  income: number | string | null;
  expenses: number | string | null;
  incomeCount: number | string;
  expenseCount: number | string;
};

type GrossProfitRow = {
  grossProfit: number | string | null;
};

type DailyFinance = {
  date: string;
  income: number;
  expenses: number;
};

type DailyFinanceRow = {
  date: string;
  income: number | string | null;
  expenses: number | string | null;
};

type ExpenseCategory = {
  category: string;
  amount: number;
};

type ExpenseCategoryRow = {
  category: string;
  amount: number | string | null;
};

type ChartDay = DailyFinance & { label: string };
type ExportFeedback = { message: string; type: "success" | "error" };

const periods: Period[] = ["Hari Ini", "Minggu Ini", "Bulan Ini", "Rentang Khusus"];
const numberFormatter = new Intl.NumberFormat("id-ID");
const weekdayFormatter = new Intl.DateTimeFormat("id-ID", { weekday: "short" });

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
  const daysSinceMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysSinceMonday);
  return getLocalDate(date);
}

function getPeriodRange(period: Period, today: string, customStart: string, customEnd: string) {
  if (period === "Hari Ini") return { start: today, end: today };
  if (period === "Minggu Ini") return { start: getMonday(today), end: today };
  if (period === "Bulan Ini") return { start: `${today.slice(0, 7)}-01`, end: today };
  return { start: customStart, end: customEnd };
}


function formatDateLabel(value: string) {
  return `${formatShortDate(value)}/${value.slice(0, 4)}`;
}

function formatPeriodLabel(startDate: string, endDate: string) {
  if (!startDate || !endDate) return "Pilih rentang tanggal untuk laporan.";
  if (startDate === endDate) return `Pemasukan dan pengeluaran ${formatDateLabel(startDate)}.`;
  return `Pemasukan dan pengeluaran ${formatShortDate(startDate)}–${formatDateLabel(endDate)}.`;
}

function escapeCsv(value: string | number) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function SummaryCard({
  label,
  value,
  detail,
  valueClass,
}: {
  label: string;
  value: string;
  detail: string;
  valueClass: string;
}) {
  return (
    <article className="flex min-h-20 flex-col justify-between rounded-xl border border-(--color-line) bg-(--color-surface) px-4 py-3">
      <h2 className="m-0 text-xs font-semibold text-(--color-ink-secondary)">{label}</h2>
      <p className={`m-0 text-xl font-extrabold leading-6 tracking-tight ${valueClass}`}>{value}</p>
      <p className="m-0 text-[11px] text-(--color-ink-muted)">{detail}</p>
    </article>
  );
}

export default function FinanceReportPage() {
  const today = useMemo(() => getLocalDate(), []);
  const [period, setPeriod] = useState<Period>("Bulan Ini");
  const [customStart, setCustomStart] = useState(() => `${today.slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState(today);
  const range = useMemo(
    () => getPeriodRange(period, today, customStart, customEnd),
    [period, today, customStart, customEnd],
  );
  const [summary, setSummary] = useState<FinanceSummary>({
    income: 0,
    expenses: 0,
    incomeCount: 0,
    expenseCount: 0,
    grossProfit: 0,
  });
  const [dailyRows, setDailyRows] = useState<DailyFinance[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);
  const [chartRows, setChartRows] = useState<DailyFinance[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<ExportFeedback | null>(null);


  useEffect(() => {
    if (!exportFeedback) return;
    const timeoutId = window.setTimeout(() => setExportFeedback(null), 6000);
    return () => window.clearTimeout(timeoutId);
  }, [exportFeedback]);

  useEffect(() => {
    let isMounted = true;

    async function loadReport() {
      setLoading(true);
      setLoadError("");

      if (!isTauri()) {
        setLoadError("Laporan keuangan hanya dapat dimuat di aplikasi desktop.");
        setLoading(false);
        return;
      }
      if (!range.start || !range.end || range.start > range.end) {
        setLoadError("Rentang tanggal tidak valid. Pastikan tanggal awal sebelum tanggal akhir.");
        setLoading(false);
        return;
      }

      const start = range.start;
      const end = range.end;
      const chartStart = shiftDate(range.end, -6);
      const chartEnd = end;

      try {
        const database = await getDatabase();
        const dailyQuery = `
          SELECT reportDate AS date, SUM(income) AS income, SUM(expenses) AS expenses
          FROM (
            SELECT strftime('%Y-%m-%d', saleDate, 'localtime') AS reportDate, totalAmount AS income, 0 AS expenses
            FROM sales WHERE date(saleDate, 'localtime') >= $1 AND date(saleDate, 'localtime') <= $2
            UNION ALL
            SELECT strftime('%Y-%m-%d', expenseDate, 'localtime') AS reportDate, 0 AS income, amount AS expenses
            FROM expenses WHERE date(expenseDate) >= $1 AND date(expenseDate) <= $2
          )
          WHERE reportDate IS NOT NULL
          GROUP BY reportDate
          ORDER BY reportDate DESC`;

        const [summaryRows, grossProfitRows, categoryRows, periodDailyRows, chartDailyRows] = await Promise.all([
          database.select<FinanceSummaryRow[]>(
            `SELECT
               COALESCE((SELECT SUM(totalAmount) FROM sales WHERE date(saleDate, 'localtime') >= $1 AND date(saleDate, 'localtime') <= $2), 0) AS income,
               COALESCE((SELECT SUM(amount) FROM expenses WHERE date(expenseDate) >= $1 AND date(expenseDate) <= $2), 0) AS expenses,
               (SELECT COUNT(*) FROM sales WHERE date(saleDate, 'localtime') >= $1 AND date(saleDate, 'localtime') <= $2) AS incomeCount,
               (SELECT COUNT(*) FROM expenses WHERE date(expenseDate) >= $1 AND date(expenseDate) <= $2) AS expenseCount`,
            [start, end],
          ),
          database.select<GrossProfitRow[]>(
            `WITH sale_gross AS (
               SELECT si.saleId, SUM(si.subtotal) AS subtotal
               FROM sale_items si
               JOIN sales s ON s.id = si.saleId
               WHERE date(s.saleDate, 'localtime') >= $1 AND date(s.saleDate, 'localtime') <= $2
               GROUP BY si.saleId
             )
             SELECT COALESCE(SUM(
               si.subtotal
               - CASE WHEN sale_gross.subtotal > 0
                   THEN si.subtotal * s.discountAmount / sale_gross.subtotal
                   ELSE 0 END
               - si.quantity * i.costPrice
             ), 0) AS grossProfit
             FROM sale_items si
             JOIN sales s ON s.id = si.saleId
             JOIN sale_gross ON sale_gross.saleId = s.id
             JOIN items i ON i.id = si.itemId`,
            [start, end],
          ),
          database.select<ExpenseCategoryRow[]>(
            `SELECT category, COALESCE(SUM(amount), 0) AS amount
             FROM expenses
             WHERE date(expenseDate) >= $1 AND date(expenseDate) <= $2
             GROUP BY category
             ORDER BY amount DESC, category COLLATE NOCASE`,
            [start, end],
          ),
          database.select<DailyFinanceRow[]>(dailyQuery, [start, end]),
          database.select<DailyFinanceRow[]>(dailyQuery, [chartStart, chartEnd]),
        ]);

        if (!isMounted) return;
        const summaryRow = summaryRows[0];
        setSummary({
          income: Number(summaryRow?.income ?? 0),
          expenses: Number(summaryRow?.expenses ?? 0),
          incomeCount: Number(summaryRow?.incomeCount ?? 0),
          expenseCount: Number(summaryRow?.expenseCount ?? 0),
          grossProfit: Number(grossProfitRows[0]?.grossProfit ?? 0),
        });
        setExpenseCategories(categoryRows.map((row) => ({
          category: row.category,
          amount: Number(row.amount ?? 0),
        })));
        setDailyRows(periodDailyRows.map((row) => ({
          date: row.date,
          income: Number(row.income ?? 0),
          expenses: Number(row.expenses ?? 0),
        })));
        setChartRows(chartDailyRows.map((row) => ({
          date: row.date,
          income: Number(row.income ?? 0),
          expenses: Number(row.expenses ?? 0),
        })));
      } catch (error) {
        console.error("Failed to load finance report from SQLite:", error);
        if (isMounted) {
          setLoadError("Rekap keuangan gagal dimuat dari SQLite. Pastikan migrasi database berhasil, lalu coba lagi.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void loadReport();
    return () => {
      isMounted = false;
    };
  }, [range.start, range.end]);

  const chartData = useMemo<ChartDay[]>(() => {
    if (!range.end) return [];
    const rowsByDate = new Map(chartRows.map((row) => [row.date, row]));
    return Array.from({ length: 7 }, (_, index) => {
      const date = shiftDate(range.end, index - 6);
      const row = rowsByDate.get(date);
      return {
        date,
        label: weekdayFormatter.format(new Date(`${date}T00:00:00`)).replace(".", ""),
        income: row?.income ?? 0,
        expenses: row?.expenses ?? 0,
      };
    });
  }, [chartRows, range.end]);

  const chartMax = Math.max(1, ...chartData.flatMap((day) => [day.income, day.expenses]));
  const expenseCategoryMax = Math.max(1, ...expenseCategories.map((category) => category.amount));
  const visibleCategories = expenseCategories.slice(0, 4);
  const netAmount = summary.income - summary.expenses;
  const periodLabel = formatPeriodLabel(range.start, range.end);

  async function exportCsv() {
    if (exporting || loading) return;
    setExportFeedback(null);
    setExporting(true);

    const rows: (string | number)[][] = [
      ["Rekap Keuangan", `${range.start} - ${range.end}`],
      ["Total Pemasukan", summary.income],
      ["Total Pengeluaran", summary.expenses],
      ["Selisih Bersih", netAmount],
      ["Laba Kotor", summary.grossProfit],
      [],
      ["Pengeluaran per Kategori", "Jumlah"],
      ...expenseCategories.map((category) => [category.category, category.amount]),
      [],
      ["Tanggal", "Pemasukan", "Pengeluaran", "Selisih"],
      ...dailyRows.map((row) => [row.date, row.income, row.expenses, row.income - row.expenses]),
    ];
    const csvContent = `\uFEFF${rows.map((row) => row.map((cell) => escapeCsv(cell ?? "")).join(",")).join("\r\n")}`;

    try {
      const savedPath = await invoke<string>("export_sales_report", {
        fileName: `rekap-keuangan-${range.start}-${range.end}.csv`,
        csvContent,
      });
      setExportFeedback({
        message: `File CSV berhasil disimpan di: ${savedPath}`,
        type: "success",
      });
    } catch (error) {
      console.error("Failed to export finance report:", error);
      setExportFeedback({
        message: typeof error === "string" ? `Ekspor CSV gagal: ${error}` : "Ekspor CSV gagal. Coba lagi.",
        type: "error",
      });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-4 p-6 max-lg:p-5 max-sm:gap-3 max-sm:p-4">
      {exportFeedback && (
        <div
          className={`fixed right-5 top-5 z-50 flex max-w-[min(90vw,540px)] items-start gap-2 rounded-xl border bg-white px-4 py-3 text-sm font-semibold shadow-lg ${
            exportFeedback.type === "success" ? "border-emerald-200 text-emerald-800" : "border-red-200 text-(--color-danger)"
          }`}
          role={exportFeedback.type === "success" ? "status" : "alert"}
        >
          {exportFeedback.type === "success" ? <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0" /> : <XCircle aria-hidden="true" className="h-5 w-5 shrink-0" />}
          <span>{exportFeedback.message}</span>
          <button className="ml-auto cursor-pointer border-0 bg-transparent p-0 text-current" type="button" aria-label="Tutup pemberitahuan" onClick={() => setExportFeedback(null)}>
            ×
          </button>
        </div>
      )}

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 text-2xl font-extrabold tracking-tight text-(--color-ink)">Rekap Keuangan</h1>
          <p className="mb-0 mt-1 text-sm text-(--color-ink-secondary)">{periodLabel}</p>
        </div>
        <button
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-sm font-bold text-(--color-ink) transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:cursor-not-allowed disabled:opacity-60"
          type="button"
          onClick={() => void exportCsv()}
          disabled={loading || exporting || Boolean(loadError)}
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          {exporting ? "Mengekspor..." : "Ekspor CSV"}
        </button>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-2.5" aria-label="Filter periode">
        <div className="flex flex-wrap gap-2">
          {periods.map((option) => {
            const selected = period === option;
            return (
              <button
                className={`h-10 cursor-pointer rounded-full border px-4 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) ${
                  selected
                    ? "border-(--color-primary) bg-(--color-primary) text-white"
                    : "border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) hover:bg-slate-50"
                }`}
                type="button"
                key={option}
                aria-pressed={selected}
                onClick={() => setPeriod(option)}
              >
                {option}
              </button>
            );
          })}
        </div>
        {period === "Rentang Khusus" && (
          <div className="flex flex-wrap gap-2">
            <label className="flex h-10 items-center gap-2 rounded-lg border border-(--color-line) bg-(--color-surface) px-3 text-xs font-semibold text-(--color-ink-secondary)">
              <CalendarDays aria-hidden="true" className="h-4 w-4" />
              <span>Dari</span>
              <input aria-label="Tanggal mulai" className="w-32 cursor-pointer border-0 bg-transparent text-xs text-(--color-ink) outline-none" type="date" value={customStart} max={customEnd || undefined} onChange={(event) => setCustomStart(event.target.value)} />
            </label>
            <label className="flex h-10 items-center gap-2 rounded-lg border border-(--color-line) bg-(--color-surface) px-3 text-xs font-semibold text-(--color-ink-secondary)">
              <CalendarDays aria-hidden="true" className="h-4 w-4" />
              <span>Sampai</span>
              <input aria-label="Tanggal akhir" className="w-32 cursor-pointer border-0 bg-transparent text-xs text-(--color-ink) outline-none" type="date" value={customEnd} min={customStart || undefined} onChange={(event) => setCustomEnd(event.target.value)} />
            </label>
          </div>
        )}
      </section>

      {loadError && (
        <p className="m-0 rounded-xl border border-(--color-danger-soft) bg-(--color-surface) px-4 py-3 text-sm text-(--color-danger)" role="alert">
          {loadError}
        </p>
      )}

      <section className="grid grid-cols-4 gap-3 max-md:grid-cols-2 max-sm:grid-cols-1" aria-label="Ringkasan keuangan">
        <SummaryCard label="Total Pemasukan" value={loading ? "Memuat..." : formatCurrency(summary.income)} detail={`${numberFormatter.format(summary.incomeCount)} penjualan`} valueClass="text-(--color-income)" />
        <SummaryCard label="Total Pengeluaran" value={loading ? "Memuat..." : formatCurrency(summary.expenses)} detail={`${numberFormatter.format(summary.expenseCount)} pengeluaran`} valueClass="text-(--color-danger)" />
        <SummaryCard label="Selisih Bersih" value={loading ? "Memuat..." : formatCurrency(netAmount)} detail="Masuk - keluar" valueClass={netAmount < 0 ? "text-(--color-danger)" : "text-(--color-ink)"} />
        <SummaryCard label="Laba Kotor" value={loading ? "Memuat..." : formatCurrency(summary.grossProfit)} detail="Harga jual - harga beli" valueClass={summary.grossProfit < 0 ? "text-(--color-danger)" : "text-(--color-income)"} />
      </section>

      <section className="grid grid-cols-[minmax(0,1fr)_minmax(220px,0.52fr)] gap-3 max-md:grid-cols-1" aria-label="Grafik dan kategori keuangan">
        <article className="min-w-0 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 py-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-sm font-extrabold text-(--color-ink)">Pemasukan vs Pengeluaran (/ 7 Hari)</h2>
            <div className="flex items-center gap-3 text-xs text-(--color-ink-secondary)">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-(--color-income)" />Pemasukan</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-(--color-danger)" />Pengeluaran</span>
            </div>
          </div>
          {chartData.length > 0 ? (
            <div className="flex h-28 items-end justify-between gap-2 px-2" role="img" aria-label="Grafik batang pemasukan dan pengeluaran selama tujuh hari">
              {chartData.map((day) => (
                <div className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" key={day.date}>
                  <div className="flex h-24 w-full items-end justify-center gap-1.5">
                    <span className="w-3 rounded-t-sm bg-(--color-income)" style={{ height: `${(day.income / chartMax) * 100}%` }} title={`${day.label}: pemasukan ${formatCurrency(day.income)}`} />
                    <span className="w-3 rounded-t-sm bg-(--color-danger)" style={{ height: `${(day.expenses / chartMax) * 100}%` }} title={`${day.label}: pengeluaran ${formatCurrency(day.expenses)}`} />
                  </div>
                  <span className="text-xs text-(--color-ink-secondary)">{day.label}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="m-0 py-8 text-center text-sm text-(--color-ink-muted)">{loading ? "Memuat grafik..." : "Belum ada data grafik."}</p>
          )}
        </article>

        <article className="rounded-xl border border-(--color-line) bg-(--color-surface) px-4 py-3">
          <h2 className="mb-3 mt-0 text-sm font-extrabold text-(--color-ink)">Pengeluaran per Kategori</h2>
          {visibleCategories.length > 0 ? (
            <ul className="m-0 grid list-none gap-2.5 p-0">
              {visibleCategories.map((category) => (
                <li key={category.category}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-semibold text-(--color-ink)">{category.category}</span>
                    <span className="shrink-0 font-semibold text-(--color-ink-secondary)">{formatCurrency(category.amount)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-(--color-danger)" style={{ width: `${(category.amount / expenseCategoryMax) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 py-4 text-sm text-(--color-ink-muted)">{loading ? "Memuat kategori..." : "Belum ada pengeluaran pada periode ini."}</p>
          )}
        </article>
      </section>

      <section className="min-w-0 overflow-hidden rounded-xl border border-(--color-line) bg-(--color-surface)" aria-label="Rekap harian keuangan">
        <div className="overflow-x-auto">
          <table className="w-full min-w-130 table-fixed border-collapse text-left">
            <thead className="bg-(--color-table-head)">
              <tr className="h-10 border-b border-(--color-line)">
                <th className="w-28 px-3 text-xs font-bold text-(--color-ink-muted)">Tanggal</th>
                <th className="w-32 px-3 text-xs font-bold text-(--color-ink-muted)">Pemasukan</th>
                <th className="w-32 px-3 text-xs font-bold text-(--color-ink-muted)">Pengeluaran</th>
                <th className="px-3 text-xs font-bold text-(--color-ink-muted)">Selisih</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="h-20 px-3 text-center text-sm text-(--color-ink-muted)" colSpan={4}>Memuat rekap harian...</td></tr>
              ) : dailyRows.length > 0 ? (
                dailyRows.slice(0, 4).map((row) => {
                  const difference = row.income - row.expenses;
                  return (
                    <tr className="h-10 border-b border-(--color-line) last:border-b-0" key={row.date}>
                      <td className="whitespace-nowrap px-3 text-xs font-semibold text-(--color-ink)">{formatDateLabel(row.date)}</td>
                      <td className="whitespace-nowrap px-3 text-xs font-extrabold text-(--color-income)">{formatCurrency(row.income)}</td>
                      <td className="whitespace-nowrap px-3 text-xs font-extrabold text-(--color-danger)">{formatCurrency(row.expenses)}</td>
                      <td className={`whitespace-nowrap px-3 text-xs font-extrabold ${difference < 0 ? "text-(--color-danger)" : "text-(--color-ink)"}`}>
                        {difference < 0 ? `−${formatCurrency(Math.abs(difference))}` : formatCurrency(difference)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr><td className="h-20 px-3 text-center text-sm text-(--color-ink-muted)" colSpan={4}>Belum ada transaksi keuangan pada periode ini.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
