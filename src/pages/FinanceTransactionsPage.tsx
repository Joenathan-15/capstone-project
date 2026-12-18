import { useEffect, useMemo, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { strToU8, zipSync } from "fflate";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Download,
  Plus,
  Search,
} from "lucide-react";
import { getDatabase } from "../lib/database";
import { formatCurrency } from "../services/currency.service";
import { formatDateTime } from "../services/date-time.service";

type TransactionType = "income" | "expense";

type FinanceTransaction = {
  id: number;
  date: string;
  type: TransactionType;
  category: string;
  description: string;
  amount: number | string;
};

type PeriodTotals = {
  income: number;
  expense: number;
};

const pageSize = 6;
const dateInputFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});
const inputClasses =
  "h-12 min-w-0 rounded-xl border border-(--color-line) bg-(--color-surface) px-3 text-sm font-semibold text-(--color-ink) outline-none transition focus:border-(--color-primary) focus:ring-2 focus:ring-blue-100";

function getDateDefaults() {
  const now = new Date();
  const toLocalDateInput = (date: Date) =>
    new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 10);
  const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  return {
    start: toLocalDateInput(previousMonthStart),
    end: toLocalDateInput(currentMonthEnd),
  };
}

function formatDateOnly(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return dateInputFormatter.format(new Date(Date.UTC(year, month - 1, day)));
}

function getPeriodTotals(
  transactions: FinanceTransaction[],
  start: string,
  end: string,
): PeriodTotals {
  return transactions.reduce(
    (totals, transaction) => {
      const transactionDate = transaction.date.slice(0, 10);
      if (transactionDate < start || transactionDate > end) return totals;
      if (transaction.type === "income") totals.income += Number(transaction.amount);
      else totals.expense += Number(transaction.amount);
      return totals;
    },
    { income: 0, expense: 0 },
  );
}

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
  const defaults = useMemo(getDateDefaults, []);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [category, setCategory] = useState("Semua Kategori");
  const [startDate, setStartDate] = useState(defaults.start);
  const [endDate, setEndDate] = useState(defaults.end);
  const [showAll, setShowAll] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportPath, setExportPath] = useState("");
  const [exportError, setExportError] = useState("");

  useEffect(() => {
    let isMounted = true;

    if (!isTauri()) {
      setLoadError("Data transaksi hanya dapat dimuat di aplikasi desktop.");
      setLoading(false);
      return () => {
        isMounted = false;
      };
    }

    async function loadTransactions() {
      try {
        const database = await getDatabase();
        const rows = await database.select<FinanceTransaction[]>(
          `SELECT
             ft.id,
             ft.transactionDate AS date,
             ft.transactionType AS type,
             ft.amount,
             CASE
               WHEN ft.transactionType = 'income' THEN 'Penjualan'
               ELSE COALESCE(e.category, 'Pengeluaran')
             END AS category,
             CASE
               WHEN ft.transactionType = 'income'
                 THEN printf('INV-%04d · %s', s.id, COALESCE(s.paymentMethod, 'Tunai'))
               ELSE COALESCE(NULLIF(e.description, ''), e.category, 'Pengeluaran')
             END AS description
           FROM finance_transactions ft
           LEFT JOIN sales s ON s.id = ft.saleId
           LEFT JOIN expenses e ON e.id = ft.expenseId
           ORDER BY datetime(ft.transactionDate) DESC, ft.id DESC`,
        );
        if (isMounted) {
          setTransactions(
            rows.map((row) => ({
              ...row,
              id: Number(row.id),
              amount: Number(row.amount),
            })),
          );
        }
      } catch (error) {
        console.error("Failed to load finance transactions:", error);
        if (isMounted) {
          setLoadError("Transaksi keuangan gagal dimuat dari SQLite. Coba muat ulang aplikasi.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void loadTransactions();
    return () => {
      isMounted = false;
    };
  }, []);

  const availableCategories = useMemo(
    () => [
      "Semua Kategori",
      ...Array.from(new Set(transactions.map((transaction) => transaction.category))).sort(
        (a, b) => a.localeCompare(b, "id"),
      ),
    ],
    [transactions],
  );

  const dateTransactions = useMemo(
    () =>
      transactions.filter((transaction) => {
        const date = transaction.date.slice(0, 10);
        return (!startDate || date >= startDate) && (!endDate || date <= endDate);
      }),
    [transactions, startDate, endDate],
  );

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return dateTransactions.filter((transaction) => {
      const matchesSearch =
        !query ||
        transaction.description.toLocaleLowerCase().includes(query) ||
        transaction.category.toLocaleLowerCase().includes(query);
      const matchesType = type === "all" || transaction.type === type;
      const matchesCategory =
        category === "Semua Kategori" || transaction.category === category;
      return matchesSearch && matchesType && matchesCategory;
    });
  }, [dateTransactions, search, type, category]);

  const summary = useMemo(
    () =>
      dateTransactions.reduce(
        (totals, transaction) => {
          if (transaction.type === "income") {
            totals.income += Number(transaction.amount);
            totals.incomeCount += 1;
          } else {
            totals.expense += Number(transaction.amount);
            totals.expenseCount += 1;
          }
          return totals;
        },
        { income: 0, expense: 0, incomeCount: 0, expenseCount: 0 },
      ),
    [dateTransactions],
  );

  const comparison = useMemo(() => {
    if (!startDate || !endDate || startDate > endDate) return null;
    const [startYear, startMonth, startDay] = startDate.split("-").map(Number);
    const [endYear, endMonth, endDay] = endDate.split("-").map(Number);
    const startUtc = Date.UTC(startYear, startMonth - 1, startDay);
    const endUtc = Date.UTC(endYear, endMonth - 1, endDay);
    const totalDays = Math.floor((endUtc - startUtc) / 86_400_000) + 1;
    const firstPeriodDays = Math.max(1, Math.floor(totalDays / 2));
    const splitUtc = startUtc + (firstPeriodDays - 1) * 86_400_000;
    const nextUtc = splitUtc + 86_400_000;
    const toDateString = (timestamp: number) => new Date(timestamp).toISOString().slice(0, 10);
    const periodAEnd = toDateString(splitUtc);
    const periodBStart = toDateString(nextUtc);
    const periodA = getPeriodTotals(transactions, startDate, periodAEnd);
    const periodB = getPeriodTotals(transactions, periodBStart, endDate);
    const netA = periodA.income - periodA.expense;
    const netB = periodB.income - periodB.expense;
    const difference = netB - netA;
    const percentChange = netA === 0 ? null : (difference / Math.abs(netA)) * 100;
    const expenseDifference = periodA.expense - periodB.expense;

    return {
      periodA,
      periodB,
      periodATitle: `Periode A · ${formatDateOnly(startDate)}–${formatDateOnly(periodAEnd)}`,
      periodBTitle: `Periode B · ${formatDateOnly(periodBStart)}–${formatDateOnly(endDate)}`,
      difference,
      percentChange,
      expenseDifference,
    };
  }, [transactions, startDate, endDate]);

  const displayedTransactions = showAll
    ? filteredTransactions
    : filteredTransactions.slice(0, pageSize);

  async function exportExcel() {
    if (exporting || filteredTransactions.length === 0) return;
    setExporting(true);
    setExportPath("");
    setExportError("");

    try {
      const header = ["Tanggal", "Jenis", "Kategori / Sumber", "Keterangan", "Jumlah"];
    const rows = filteredTransactions.map((transaction) => [
      formatDateTime(transaction.date),
      transaction.type === "income" ? "Pemasukan" : "Pengeluaran",
      transaction.category,
      transaction.description,
      Number(transaction.amount),
    ]);
    const xmlEscape = (value: string) =>
      value.replace(/[<>&\"']/g, (character) => {
        const entities: Record<string, string> = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '\"': "&quot;",
          "'": "&apos;",
        };
        return entities[character] ?? character;
      });
    const worksheetRows = [header, ...rows]
      .map((row, rowIndex) => {
        const cells = row
          .map((value, columnIndex) => {
            const cellReference = `${String.fromCharCode(65 + columnIndex)}${rowIndex + 1}`;
            if (typeof value === "number") {
              return `<c r="${cellReference}" s="2"><v>${value}</v></c>`;
            }
            const style = rowIndex === 0 ? ' s="1"' : "";
            return `<c r="${cellReference}" t="inlineStr"${style}><is><t xml:space="preserve">${xmlEscape(String(value))}</t></is></c>`;
          })
          .join("");
        return `<row r="${rowIndex + 1}">${cells}</row>`;
      })
      .join("");
    const worksheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
        <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
        <cols><col min="1" max="1" width="21" customWidth="1"/><col min="2" max="2" width="16" customWidth="1"/><col min="3" max="3" width="24" customWidth="1"/><col min="4" max="4" width="42" customWidth="1"/><col min="5" max="5" width="20" customWidth="1"/></cols>
        <sheetData>${worksheetRows}</sheetData>
        <autoFilter ref="A1:E${rows.length + 1}"/>
      </worksheet>`;
    const workbookFiles = {
      "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
          <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
          <Default Extension="xml" ContentType="application/xml"/>
          <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
          <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
          <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
        </Types>`),
      "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
          <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
        </Relationships>`),
      "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
          <bookViews><workbookView/></bookViews>
          <sheets><sheet name="Transaksi" sheetId="1" r:id="rId1"/></sheets>
        </workbook>`),
      "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
          <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
          <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
        </Relationships>`),
      "xl/styles.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
          <numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;Rp&quot; #,##0;[Red](&quot;Rp&quot; #,##0)"/></numFmts>
          <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>
          <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1A5FC8"/><bgColor indexed="64"/></patternFill></fill></fills>
          <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
          <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
          <cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" applyNumberFormat="1"/></cellXfs>
          <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
        </styleSheet>`),
      "xl/worksheets/sheet1.xml": strToU8(worksheetXml),
    };
      const workbook = zipSync(workbookFiles, { level: 6 });
      const savedPath = await invoke<string | null>("save_finance_export", {
        bytes: Array.from(workbook),
      });
      if (savedPath) setExportPath(savedPath);
    } catch (error) {
      console.error("Failed to export finance transactions:", error);
      setExportError(
        typeof error === "string"
          ? error
          : "File Excel gagal disimpan. Coba pilih lokasi lain.",
      );
    } finally {
      setExporting(false);
    }
  }

  const comparisonDifference = comparison?.difference ?? 0;
  const comparisonSign = comparisonDifference > 0 ? "+" : comparisonDifference < 0 ? "−" : "";
  const expenseChangeNote =
    comparison && comparison.expenseDifference > 0
      ? `Pengeluaran turun ${formatCurrency(comparison.expenseDifference)}.`
      : comparison && comparison.expenseDifference < 0
        ? `Pengeluaran naik ${formatCurrency(Math.abs(comparison.expenseDifference))}.`
        : "Pengeluaran tidak berubah pada kedua periode.";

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

      {(exportPath || exportError) && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            exportError
              ? "border-(--color-danger) bg-(--color-danger-soft) text-(--color-danger)"
              : "border-(--color-income) bg-green-50 text-(--color-income)"
          }`}
          role={exportError ? "alert" : "status"}
          aria-live="polite"
        >
          {exportError ? (
            <p className="m-0 font-semibold">Ekspor gagal: {exportError}</p>
          ) : (
            <>
              <p className="m-0 font-bold">File Excel berhasil disimpan di:</p>
              <p className="mb-0 mt-1 wrap-break-word font-mono text-xs">{exportPath}</p>
            </>
          )}
        </div>
      )}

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
            {availableCategories.map((option) => (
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
        <SummaryCard
          label="Total Pemasukan"
          value={loading ? "Memuat..." : formatCurrency(summary.income)}
          note={`${summary.incomeCount} penjualan`}
          valueClassName="text-(--color-income)"
        />
        <SummaryCard
          label="Total Pengeluaran"
          value={loading ? "Memuat..." : formatCurrency(summary.expense)}
          note={`${summary.expenseCount} pengeluaran`}
          valueClassName="text-(--color-expense)"
        />
        <SummaryCard
          label="Selisih Bersih"
          value={loading ? "Memuat..." : formatCurrency(summary.income - summary.expense)}
          note="Pemasukan − pengeluaran"
        />
      </section>

      <section className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]" aria-label="Daftar dan perbandingan transaksi">
        <article className="min-w-0 overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)">
          <header className="flex items-center justify-between gap-4 border-b border-(--color-line) px-5 py-4">
            <h2 className="m-0 text-lg font-extrabold text-(--color-ink)">Daftar Transaksi</h2>
            <button
              className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-sm font-bold text-(--color-primary) hover:underline disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              disabled={loading || exporting || Boolean(loadError) || filteredTransactions.length === 0}
              onClick={() => void exportExcel()}
            >
              <Download aria-hidden="true" className="h-4 w-4" />
              {exporting ? "Menyimpan..." : "Ekspor Excel"}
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
                {loading || loadError ? (
                  <tr>
                    <td className="h-32 px-4 text-center text-sm text-(--color-ink-muted)" colSpan={5} role={loadError ? "alert" : undefined}>
                      {loading ? "Memuat transaksi..." : loadError}
                    </td>
                  </tr>
                ) : displayedTransactions.length > 0 ? displayedTransactions.map((transaction) => {
                  const isIncome = transaction.type === "income";
                  return (
                    <tr className="h-13.5 border-b border-(--color-line) last:border-b-0" key={`${transaction.type}-${transaction.id}`}>
                      <td className="whitespace-nowrap px-4 text-xs font-semibold text-(--color-ink)">
                        {formatDateTime(transaction.date)}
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
                      {transactions.length === 0
                        ? "Belum ada transaksi keuangan."
                        : "Tidak ada transaksi yang cocok dengan filter."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <footer className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-5 py-3">
            <p className="m-0 text-xs text-(--color-ink-secondary)">
              {loading
                ? "Memuat daftar transaksi..."
                : `Menampilkan ${filteredTransactions.length ? `1–${displayedTransactions.length}` : "0"} dari ${filteredTransactions.length} transaksi`}
            </p>
            {!loading && !loadError && filteredTransactions.length > pageSize && (
              <button
                className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-xs font-bold text-(--color-primary) hover:underline"
                type="button"
                onClick={() => setShowAll((current) => !current)}
              >
                {showAll ? "Tampilkan ringkas" : "Lihat semua"}
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </footer>
        </article>

        <aside className="overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)" aria-labelledby="period-comparison-title">
          <header className="border-b border-(--color-line) px-5 py-4">
            <h2 className="m-0 text-lg font-extrabold text-(--color-ink)" id="period-comparison-title">Bandingkan Periode</h2>
          </header>
          {comparison ? (
            <div className="flex flex-col gap-3 p-4">
              <PeriodCard title={comparison.periodATitle} income={comparison.periodA.income} expense={comparison.periodA.expense} />
              <PeriodCard title={comparison.periodBTitle} income={comparison.periodB.income} expense={comparison.periodB.expense} />
              <article className="flex flex-col gap-1.5 rounded-xl bg-(--color-primary-soft) p-4">
                <h3 className="m-0 text-sm font-bold text-(--color-primary)">Selisih Periode B − A</h3>
                <div className="flex items-center justify-between gap-2">
                  <p className="m-0 text-xl font-extrabold text-(--color-primary)">
                    {comparisonSign}{formatCurrency(Math.abs(comparisonDifference))}
                  </p>
                  <span
                    className="text-sm font-extrabold text-(--color-primary)"
                    title={comparison.percentChange === null ? "Persentase tidak tersedia karena net periode A adalah 0" : undefined}
                  >
                    {comparison.percentChange === null
                      ? "Tidak tersedia"  
                      : `${comparison.percentChange > 0 ? "+" : ""}${comparison.percentChange.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`}
                  </span>
                </div>
                <p className="m-0 text-xs leading-5 text-(--color-ink-secondary)">{expenseChangeNote}</p>
              </article>
            </div>
          ) : (
            <p className="m-0 px-5 py-8 text-sm text-(--color-ink-muted)">
              Pilih rentang tanggal yang valid untuk membandingkan periode.
            </p>
          )}
        </aside>
      </section>
    </div>
  );
}
