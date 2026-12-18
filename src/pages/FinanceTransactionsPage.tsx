import { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Download,
  Plus,
  Search,
} from "lucide-react";
import { formatCurrency } from "../services/currency.service";

type TransactionType = "income" | "expense";

type FinanceTransaction = {
  id: number;
  date: string;
  type: TransactionType;
  category: string;
  description: string;
  amount: number;
};

const transactions: FinanceTransaction[] = [
  {
    id: 318,
    date: "2025-03-12T14:05:00",
    type: "income",
    category: "Penjualan",
    description: "INV-0318 · Tunai",
    amount: 96000,
  },
  {
    id: 1,
    date: "2025-03-12T11:20:00",
    type: "expense",
    category: "Listrik & Air",
    description: "Token listrik warung",
    amount: 200000,
  },
  {
    id: 301,
    date: "2025-03-11T16:30:00",
    type: "income",
    category: "Penjualan",
    description: "INV-0301 · Tunai",
    amount: 78500,
  },
  {
    id: 2,
    date: "2025-03-11T09:10:00",
    type: "expense",
    category: "Restok",
    description: "Beli gula 50 kg",
    amount: 600000,
  },
  {
    id: 290,
    date: "2025-03-10T15:45:00",
    type: "income",
    category: "Penjualan",
    description: "INV-0290 · QRIS",
    amount: 42000,
  },
  {
    id: 3,
    date: "2025-03-10T08:30:00",
    type: "expense",
    category: "Transport",
    description: "Ongkos kirim barang",
    amount: 35000,
  },
];

const categories = ["Semua Kategori", "Penjualan", "Listrik & Air", "Restok", "Transport"];
const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const inputClasses =
  "h-12 min-w-0 rounded-xl border border-(--color-line) bg-(--color-surface) px-3 text-sm font-semibold text-(--color-ink) outline-none transition focus:border-(--color-primary) focus:ring-2 focus:ring-blue-100";

function SummaryCard({
  label,
  value,
  note,
  valueClassName,
}: {
  label: string;
  value: string;
  note: string;
  valueClassName?: string;
}) {
  return (
    <article className="flex min-w-0 flex-col gap-1.5 rounded-2xl border border-(--color-line) bg-(--color-surface) p-5 max-sm:p-4">
      <h2 className="m-0 text-sm font-bold text-(--color-ink-secondary)">{label}</h2>
      <p className={`m-0 wrap-break-word text-2xl font-extrabold tracking-tight ${valueClassName ?? "text-(--color-ink)"}`}>
        {value}
      </p>
      <p className="m-0 text-xs text-(--color-ink-muted)">{note}</p>
    </article>
  );
}

function PeriodCard({
  title,
  income,
  expense,
}: {
  title: string;
  income: number;
  expense: number;
}) {
  return (
    <article className="flex flex-col gap-2 rounded-xl border border-(--color-line) bg-(--color-table-head) p-3.5">
      <h3 className="m-0 text-sm font-extrabold text-(--color-ink)">{title}</h3>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-(--color-ink-secondary)">Pemasukan</span>
        <span className="font-bold text-(--color-income)">{formatCurrency(income)}</span>
      </div>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-(--color-ink-secondary)">Pengeluaran</span>
        <span className="font-bold text-(--color-expense)">{formatCurrency(expense)}</span>
      </div>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-(--color-ink-secondary)">Selisih</span>
        <span className="font-bold text-(--color-ink)">{formatCurrency(income - expense)}</span>
      </div>
    </article>
  );
}

export default function FinanceTransactionsPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [category, setCategory] = useState("Semua Kategori");
  const [startDate, setStartDate] = useState("2025-03-01");
  const [endDate, setEndDate] = useState("2025-03-12");

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return transactions.filter((transaction) => {
      const matchesSearch =
        !query ||
        transaction.description.toLocaleLowerCase().includes(query) ||
        transaction.category.toLocaleLowerCase().includes(query);
      const matchesType = type === "all" || transaction.type === type;
      const matchesCategory =
        category === "Semua Kategori" || transaction.category === category;
      const date = transaction.date.slice(0, 10);
      const matchesDate =
        (!startDate || date >= startDate) && (!endDate || date <= endDate);

      return matchesSearch && matchesType && matchesCategory && matchesDate;
    });
  }, [search, type, category, startDate, endDate]);

  function exportCsv() {
    const header = ["Tanggal", "Jenis", "Kategori / Sumber", "Keterangan", "Jumlah"];
    const rows = filteredTransactions.map((transaction) => [
      transaction.date.replace("T", " "),
      transaction.type === "income" ? "Pemasukan" : "Pengeluaran",
      transaction.category,
      transaction.description,
      transaction.amount,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "transaksi-keuangan.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-5 p-8 max-lg:p-6 max-sm:gap-4 max-sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div className="min-w-0">
          <h1 className="m-0 text-3xl font-extrabold tracking-tight text-(--color-ink)">
            Transaksi Keuangan
          </h1>
          <p className="mb-0 mt-1.5 text-base text-(--color-ink-secondary)">
            Semua pemasukan dan pengeluaran toko dalam satu daftar.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <button
            className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-sm font-bold text-(--color-ink) transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
            type="button"
            onClick={() => onNavigate("/expenses/new")}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Pengeluaran
          </button>
          <button
            className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-xl border-0 bg-(--color-primary) px-4 text-sm font-bold text-white transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            type="button"
            onClick={() => onNavigate("/sales/new")}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Penjualan
          </button>
        </div>
      </header>

      <section className="flex flex-wrap items-center gap-3" aria-label="Filter transaksi">
        <label className="flex h-12 min-w-56 flex-1 items-center gap-2.5 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-(--color-ink-muted) focus-within:border-(--color-primary) focus-within:ring-2 focus-within:ring-blue-100">
          <Search aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span className="sr-only">Cari keterangan transaksi</span>
          <input
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-sm text-(--color-ink) outline-none placeholder:text-(--color-ink-muted)"
            type="search"
            placeholder="Cari keterangan transaksi"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="relative">
          <span className="sr-only">Filter jenis transaksi</span>
          <select
            aria-label="Filter jenis transaksi"
            className={`${inputClasses} min-w-36 cursor-pointer appearance-none pr-10`}
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            <option value="all">Semua Jenis</option>
            <option value="income">Pemasukan</option>
            <option value="expense">Pengeluaran</option>
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--color-ink-secondary)" />
        </label>
        <label className="relative">
          <span className="sr-only">Filter kategori</span>
          <select
            aria-label="Filter kategori"
            className={`${inputClasses} min-w-40 cursor-pointer appearance-none pr-10`}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {categories.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--color-ink-secondary)" />
        </label>
        <div className="flex h-12 min-w-70 flex-1 items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-3 text-(--color-ink-secondary)">
          <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0" />
          <label className="min-w-0 flex-1">
            <span className="sr-only">Tanggal mulai</span>
            <input
              className="w-full min-w-0 cursor-pointer border-0 bg-transparent text-xs font-semibold text-(--color-ink) outline-none"
              type="date"
              aria-label="Tanggal mulai"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </label>
          <span aria-hidden="true" className="text-xs">–</span>
          <label className="min-w-0 flex-1">
            <span className="sr-only">Tanggal akhir</span>
            <input
              className="w-full min-w-0 cursor-pointer border-0 bg-transparent text-xs font-semibold text-(--color-ink) outline-none"
              type="date"
              aria-label="Tanggal akhir"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Ringkasan transaksi">
        <SummaryCard label="Total Pemasukan" value="Rp 12.480.000" note="18 penjualan" valueClassName="text-(--color-income)" />
        <SummaryCard label="Total Pengeluaran" value="Rp 4.850.000" note="12 pengeluaran" valueClassName="text-(--color-expense)" />
        <SummaryCard label="Selisih Bersih" value="Rp 7.630.000" note="Pemasukan − pengeluaran" />
      </section>

      <section className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]" aria-label="Daftar dan perbandingan transaksi">
        <article className="min-w-0 overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)">
          <header className="flex items-center justify-between gap-4 border-b border-(--color-line) px-5 py-4">
            <h2 className="m-0 text-lg font-extrabold text-(--color-ink)">Daftar Transaksi</h2>
            <button
              className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-sm font-bold text-(--color-primary) hover:underline"
              type="button"
              onClick={exportCsv}
            >
              <Download aria-hidden="true" className="h-4 w-4" />
              Ekspor CSV
            </button>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full min-w-180 table-fixed border-collapse text-left">
              <thead className="bg-(--color-table-head)">
                <tr className="h-12 border-b border-(--color-line)">
                  <th className="w-27.5 px-4 text-xs font-extrabold text-(--color-ink-muted)">Tanggal</th>
                  <th className="w-27.5 px-4 text-xs font-extrabold text-(--color-ink-muted)">Jenis</th>
                  <th className="w-35 px-4 text-xs font-extrabold text-(--color-ink-muted)">Kategori / Sumber</th>
                  <th className="px-4 text-xs font-extrabold text-(--color-ink-muted)">Keterangan</th>
                  <th className="w-31 px-4 text-right text-xs font-extrabold text-(--color-ink-muted)">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.length > 0 ? filteredTransactions.map((transaction) => {
                  const isIncome = transaction.type === "income";
                  return (
                    <tr className="h-13.5 border-b border-(--color-line) last:border-b-0" key={transaction.id}>
                      <td className="whitespace-nowrap px-4 text-xs font-semibold text-(--color-ink)">
                        {dateFormatter.format(new Date(transaction.date))}
                      </td>
                      <td className={`whitespace-nowrap px-4 text-xs font-extrabold ${isIncome ? "text-(--color-income)" : "text-(--color-expense)"}`}>
                        {isIncome ? "Pemasukan" : "Pengeluaran"}
                      </td>
                      <td className="truncate px-4 text-xs font-semibold text-(--color-ink)">{transaction.category}</td>
                      <td className="truncate px-4 text-xs font-semibold text-(--color-ink-secondary)" title={transaction.description}>{transaction.description}</td>
                      <td className={`whitespace-nowrap px-4 text-right text-xs font-extrabold ${isIncome ? "text-(--color-income)" : "text-(--color-expense)"}`}>
                        {isIncome ? "+" : "−"}{formatCurrency(transaction.amount)}
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td className="h-32 px-4 text-center text-sm text-(--color-ink-muted)" colSpan={5}>
                      Tidak ada transaksi yang cocok dengan filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <footer className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-5 py-3">
            <p className="m-0 text-xs text-(--color-ink-secondary)">
              Menampilkan {filteredTransactions.length ? `1–${filteredTransactions.length}` : "0"} dari {filteredTransactions.length === transactions.length ? "248" : filteredTransactions.length} transaksi
            </p>
            <button
              className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-xs font-bold text-(--color-primary) hover:underline"
              type="button"
            >
              Lihat semua
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </footer>
        </article>

        <aside className="overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)" aria-labelledby="period-comparison-title">
          <header className="border-b border-(--color-line) px-5 py-4">
            <h2 className="m-0 text-lg font-extrabold text-(--color-ink)" id="period-comparison-title">Bandingkan Periode</h2>
          </header>
          <div className="flex flex-col gap-3 p-4">
            <PeriodCard title="Periode A · 01–07 Mar" income={6240000} expense={3100000} />
            <PeriodCard title="Periode B · 08–12 Mar" income={6240000} expense={1750000} />
            <article className="flex flex-col gap-1.5 rounded-xl bg-(--color-primary-soft) p-4">
              <h3 className="m-0 text-sm font-bold text-(--color-primary)">Selisih Periode B − A</h3>
              <div className="flex items-center justify-between gap-2">
                <p className="m-0 text-xl font-extrabold text-(--color-primary)">+Rp 1.350.000</p>
                <span className="text-sm font-extrabold text-(--color-primary)">+43,0%</span>
              </div>
              <p className="m-0 text-xs leading-5 text-(--color-ink-secondary)">Pengeluaran turun Rp 1.350.000.</p>
            </article>
          </div>
        </aside>
      </section>
    </div>
  );
}
