import { useState } from "react";
import { CalendarDays, Download } from "lucide-react";
import { formatCurrency } from "../services/currency.service";
import { formatShortDate } from "../services/date-time.service";

type Period = "Hari Ini" | "Minggu Ini" | "Bulan Ini" | "Rentang Khusus";

type DailyFinance = {
  date: string;
  income: number;
  expenses: number;
  difference: number;
};

const periods: Period[] = ["Hari Ini", "Minggu Ini", "Bulan Ini", "Rentang Khusus"];
const chartData = [
  { day: "Sen", income: 44, expenses: 18 },
  { day: "Sel", income: 50, expenses: 12 },
  { day: "Rab", income: 36, expenses: 26 },
  { day: "Kam", income: 60, expenses: 10 },
  { day: "Jum", income: 74, expenses: 22 },
  { day: "Sab", income: 94, expenses: 28 },
  { day: "Min", income: 44, expenses: 45 },
];
const expenseCategories = [
  { label: "Sewa tempat", amount: 2_000_000 },
  { label: "Gaji karyawan", amount: 1_500_000 },
  { label: "Listrik & Air", amount: 620_000 },
  { label: "Restok barang", amount: 480_000 },
];
const dailyRows: DailyFinance[] = [
  { date: "12/03/2025", income: 2_450_000, expenses: 780_000, difference: 1_670_000 },
  { date: "11/03/2025", income: 1_890_000, expenses: 640_000, difference: 1_250_000 },
  { date: "10/03/2025", income: 2_120_000, expenses: 305_000, difference: 1_815_000 },
  { date: "09/03/2025", income: 1_640_000, expenses: 2_100_000, difference: -460_000 },
];

function getPeriodCaption(period: Period, startDate: string, endDate: string) {
  if (period === "Hari Ini") return "Pemasukan dan pengeluaran 12 Maret 2025.";
  if (period === "Minggu Ini") return "Pemasukan dan pengeluaran 09–12 Maret 2025.";
  if (period === "Bulan Ini") return "Pemasukan dan pengeluaran 01–12 Maret 2025.";
  if (!startDate || !endDate) return "Pilih rentang tanggal untuk laporan.";
  return `Pemasukan dan pengeluaran ${formatShortDate(startDate)}–${formatShortDate(endDate)}.`;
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
  const [period, setPeriod] = useState<Period>("Bulan Ini");
  const [customStart, setCustomStart] = useState("2025-03-01");
  const [customEnd, setCustomEnd] = useState("2025-03-12");
  const [actionMessage, setActionMessage] = useState("");

  function showExportNotice() {
    setActionMessage("Ekspor CSV akan tersedia setelah laporan terhubung ke database.");
    window.setTimeout(() => setActionMessage(""), 3500);
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-4 p-6 max-lg:p-5 max-sm:gap-3 max-sm:p-4">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 text-2xl font-extrabold tracking-tight text-(--color-ink)">Rekap Keuangan</h1>
          <p className="mb-0 mt-1 text-sm text-(--color-ink-secondary)">
            {getPeriodCaption(period, customStart, customEnd)}
          </p>
        </div>
        <button
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-sm font-bold text-(--color-ink) transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
          type="button"
          onClick={showExportNotice}
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          Ekspor CSV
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
              <input
                aria-label="Tanggal mulai"
                className="w-32 cursor-pointer border-0 bg-transparent text-xs text-(--color-ink) outline-none"
                type="date"
                value={customStart}
                max={customEnd || undefined}
                onChange={(event) => setCustomStart(event.target.value)}
              />
            </label>
            <label className="flex h-10 items-center gap-2 rounded-lg border border-(--color-line) bg-(--color-surface) px-3 text-xs font-semibold text-(--color-ink-secondary)">
              <CalendarDays aria-hidden="true" className="h-4 w-4" />
              <span>Sampai</span>
              <input
                aria-label="Tanggal akhir"
                className="w-32 cursor-pointer border-0 bg-transparent text-xs text-(--color-ink) outline-none"
                type="date"
                value={customEnd}
                min={customStart || undefined}
                onChange={(event) => setCustomEnd(event.target.value)}
              />
            </label>
          </div>
        )}
      </section>

      <section className="grid grid-cols-4 gap-3 max-md:grid-cols-2 max-sm:grid-cols-1" aria-label="Ringkasan keuangan">
        <SummaryCard label="Total Pemasukan" value={formatCurrency(12_480_000)} detail="18 penjualan" valueClass="text-(--color-income)" />
        <SummaryCard label="Total Pengeluaran" value={formatCurrency(4_850_000)} detail="12 pengeluaran" valueClass="text-(--color-danger)" />
        <SummaryCard label="Selisih Bersih" value={formatCurrency(7_630_000)} detail="Masuk - keluar" valueClass="text-(--color-ink)" />
        <SummaryCard label="Laba Kotor" value={formatCurrency(4_120_000)} detail="Harga jual - harga beli" valueClass="text-(--color-income)" />
      </section>

      {actionMessage && (
        <p className="m-0 rounded-lg border border-(--color-line) bg-(--color-surface) px-3 py-2 text-sm text-(--color-ink-secondary)" role="status">
          {actionMessage}
        </p>
      )}

      <section className="grid grid-cols-[minmax(0,1fr)_minmax(220px,0.52fr)] gap-3 max-md:grid-cols-1" aria-label="Grafik dan kategori keuangan">
        <article className="min-w-0 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 py-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-sm font-extrabold text-(--color-ink)">Pemasukan vs Pengeluaran (/ 7 Hari)</h2>
            <div className="flex items-center gap-3 text-xs text-(--color-ink-secondary)">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-(--color-income)" />Pemasukan</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-(--color-danger)" />Pengeluaran</span>
            </div>
          </div>
          <div className="flex h-28 items-end justify-between gap-2 px-2" role="img" aria-label="Grafik batang pemasukan dan pengeluaran selama tujuh hari">
            {chartData.map((day) => (
              <div className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" key={day.day}>
                <div className="flex h-24 w-full items-end justify-center gap-1.5">
                  <span
                    className="w-3 rounded-t-sm bg-(--color-income)"
                    style={{ height: `${day.income}%` }}
                    title={`${day.day}: pemasukan ${day.income}`}
                  />
                  <span
                    className="w-3 rounded-t-sm bg-(--color-danger)"
                    style={{ height: `${day.expenses}%` }}
                    title={`${day.day}: pengeluaran ${day.expenses}`}
                  />
                </div>
                <span className="text-xs text-(--color-ink-secondary)">{day.day}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-xl border border-(--color-line) bg-(--color-surface) px-4 py-3">
          <h2 className="mb-3 mt-0 text-sm font-extrabold text-(--color-ink)">Pengeluaran per Kategori</h2>
          <ul className="m-0 grid list-none gap-2.5 p-0">
            {expenseCategories.map((category) => (
              <li key={category.label}>
                <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate font-semibold text-(--color-ink)">{category.label}</span>
                  <span className="shrink-0 font-semibold text-(--color-ink-secondary)">{formatCurrency(category.amount)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-(--color-danger)"
                    style={{ width: `${(category.amount / expenseCategories[0].amount) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="min-w-0 overflow-hidden rounded-xl border border-(--color-line) bg-(--color-surface)" aria-label="Rekap harian keuangan">
        <div className="overflow-x-auto">
          <table className="w-full min-w-130 table-fixed border-collapse text-left">
            <thead className="bg-(--color-table-head)">
              <tr className="h-10 border-b border-(--color-line)">
                <th className="w-24 px-3 text-xs font-bold text-(--color-ink-muted)">Tanggal</th>
                <th className="w-30 px-3 text-xs font-bold text-(--color-ink-muted)">Pemasukan</th>
                <th className="w-30 px-3 text-xs font-bold text-(--color-ink-muted)">Pengeluaran</th>
                <th className="px-3 text-xs font-bold text-(--color-ink-muted)">Selisih</th>
              </tr>
            </thead>
            <tbody>
              {dailyRows.map((row) => (
                <tr className="h-10 border-b border-(--color-line) last:border-b-0" key={row.date}>
                  <td className="whitespace-nowrap px-3 text-xs font-semibold text-(--color-ink)">{row.date}</td>
                  <td className="whitespace-nowrap px-3 text-xs font-extrabold text-(--color-income)">{formatCurrency(row.income)}</td>
                  <td className="whitespace-nowrap px-3 text-xs font-extrabold text-(--color-danger)">{formatCurrency(row.expenses)}</td>
                  <td className={`whitespace-nowrap px-3 text-xs font-extrabold ${row.difference < 0 ? "text-(--color-danger)" : "text-(--color-ink)"}`}>
                    {row.difference < 0 ? `−${formatCurrency(Math.abs(row.difference))}` : formatCurrency(row.difference)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
