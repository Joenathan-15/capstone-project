import { useEffect, useMemo, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Search,
  X,
} from "lucide-react";
import { getDatabase } from "../lib/database";
import { formatCurrency } from "../services/currency.service";
import { formatDateTime } from "../services/date-time.service";

type TransactionType = "income" | "expense";

type FinanceTransaction = {
  id: number;
  saleId: number | null;
  expenseId: number | null;
  date: string;
  type: TransactionType;
  category: string;
  description: string;
  reference: string;
  method: string;
  status: string;
  amount: number;
};

type SaleDetail = {
  id: number;
  saleDate: string;
  totalAmount: number | string;
  discountAmount: number | string;
  paidAmount: number | string;
  changeAmount: number | string;
  paymentMethod: string;
};

type SaleDetailItem = {
  name: string;
  code: string;
  unit: string;
  quantity: number | string;
  unitPrice: number | string;
  subtotal: number | string;
};

type ExpenseDetail = {
  id: number;
  expenseDate: string;
  description: string;
  category: string;
  amount: number | string;
  paymentMethod: string;
};

const pageSize = 10;
const numberFormatter = new Intl.NumberFormat("id-ID");

const inputClasses =
  "h-12 min-w-0 rounded-xl border border-(--color-line) bg-(--color-surface) px-3 text-sm font-semibold text-(--color-ink) outline-none transition focus:border-(--color-primary) focus:ring-2 focus:ring-blue-100";

export default function FinanceTransactionsPage() {
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [method, setMethod] = useState("Semua Metode");
  const [nominal, setNominal] = useState("Semua Nominal");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const [selectedTransaction, setSelectedTransaction] = useState<FinanceTransaction | null>(null);
  const [saleDetail, setSaleDetail] = useState<SaleDetail | null>(null);
  const [saleItems, setSaleItems] = useState<SaleDetailItem[]>([]);
  const [expenseDetail, setExpenseDetail] = useState<ExpenseDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    let mounted = true;

    if (!isTauri()) {
      setLoadError("Data transaksi hanya dapat dimuat di aplikasi desktop.");
      setLoading(false);
      return;
    }

    async function loadTransactions() {
      try {
        const database = await getDatabase();
        const rows = await database.select<Array<Omit<FinanceTransaction, "amount" | "saleId" | "expenseId"> & { amount: number | string; saleId: number | null; expenseId: number | null }>>(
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
                 THEN COALESCE(
                   (SELECT GROUP_CONCAT(i.name, ', ') FROM sale_items si JOIN items i ON i.id = si.itemId WHERE si.saleId = s.id),
                   'Penjualan barang'
                 )
               ELSE COALESCE(NULLIF(e.description, ''), e.category, 'Pengeluaran')
             END AS description,
             CASE
               WHEN ft.transactionType = 'income' THEN printf('INV-%04d', s.id)
               ELSE printf('PGL-%04d', e.id)
             END AS reference,
             CASE
               WHEN ft.transactionType = 'income' THEN COALESCE(s.paymentMethod, 'Tunai')
               ELSE COALESCE(e.paymentMethod, 'Tunai')
             END AS method,
             CASE WHEN ft.transactionType = 'income' THEN 'Selesai' ELSE 'Tercatat' END AS status,
             ft.saleId AS saleId,
             ft.expenseId AS expenseId
           FROM finance_transactions ft
           LEFT JOIN sales s ON s.id = ft.saleId
           LEFT JOIN expenses e ON e.id = ft.expenseId
           ORDER BY datetime(ft.transactionDate) DESC, ft.id DESC`,
        );
        if (mounted) {
          setTransactions(rows.map((row) => ({
            ...row,
            id: Number(row.id),
            saleId: row.saleId === null ? null : Number(row.saleId),
            expenseId: row.expenseId === null ? null : Number(row.expenseId),
            amount: Number(row.amount),
          })));
        }
      } catch (error) {
        console.error("Failed to load transaction history:", error);
        if (mounted) setLoadError("Riwayat transaksi gagal dimuat dari SQLite.");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadTransactions();
    return () => {
      mounted = false;
    };
  }, []);

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id");
    return transactions.filter((transaction) => {
      const date = transaction.date.slice(0, 10);
      const amount = Number(transaction.amount);
      const matchesSearch =
        !query ||
        transaction.reference.toLocaleLowerCase("id").includes(query) ||
        transaction.description.toLocaleLowerCase("id").includes(query) ||
        transaction.category.toLocaleLowerCase("id").includes(query);
      const matchesType = type === "all" || transaction.type === type;
      const matchesMethod = method === "Semua Metode" || transaction.method === method;
      const matchesNominal =
        nominal === "Semua Nominal" ||
        (nominal === "Di bawah Rp100.000" && amount < 100000) ||
        (nominal === "Rp100.000 - Rp500.000" && amount >= 100000 && amount <= 500000) ||
        (nominal === "Di atas Rp500.000" && amount > 500000);
      const matchesStart = !startDate || date >= startDate;
      const matchesEnd = !endDate || date <= endDate;
      return matchesSearch && matchesType && matchesMethod && matchesNominal && matchesStart && matchesEnd;
    });
  }, [transactions, search, type, method, nominal, startDate, endDate]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const displayedTransactions = filteredTransactions.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => setPage(1), [search, type, method, nominal, startDate, endDate]);

  useEffect(() => {
    if (!selectedTransaction) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedTransaction(null);
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedTransaction]);

  async function showTransactionDetail(transaction: FinanceTransaction) {
    setSelectedTransaction(transaction);
    setSaleDetail(null);
    setSaleItems([]);
    setExpenseDetail(null);
    setDetailError("");
    setDetailLoading(true);

    try {
      const database = await getDatabase();
      if (transaction.type === "income" && transaction.saleId !== null) {
        const [sales, items] = await Promise.all([
          database.select<SaleDetail[]>(
            "SELECT id, saleDate, totalAmount, discountAmount, paidAmount, changeAmount, paymentMethod FROM sales WHERE id = ?",
            [transaction.saleId],
          ),
          database.select<SaleDetailItem[]>(
            "SELECT i.name, i.code, i.unit, si.quantity, si.unitPrice, si.subtotal FROM sale_items si JOIN items i ON i.id = si.itemId WHERE si.saleId = ? ORDER BY si.id",
            [transaction.saleId],
          ),
        ]);
        if (!sales[0]) throw new Error("Data penjualan tidak ditemukan.");
        setSaleDetail(sales[0]);
        setSaleItems(items);
      } else if (transaction.type === "expense" && transaction.expenseId !== null) {
        const expenses = await database.select<ExpenseDetail[]>(
          "SELECT id, expenseDate, description, category, amount, paymentMethod FROM expenses WHERE id = ?",
          [transaction.expenseId],
        );
        if (!expenses[0]) throw new Error("Data pengeluaran tidak ditemukan.");
        setExpenseDetail(expenses[0]);
      } else {
        throw new Error("Detail transaksi tidak tersedia.");
      }
    } catch (error) {
      console.error("Failed to load transaction details:", error);
      setDetailError(
        typeof error === "string"
          ? error
          : error instanceof Error
            ? error.message
            : "Detail transaksi gagal dimuat dari database.",
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function exportCsv() {
    if (exporting || filteredTransactions.length === 0) return;
    setExporting(true);
    setExportFeedback(null);

    const escapeCsv = (value: string | number) =>
      `"${String(value).replace(/"/g, '""')}"`;
    const rows = [
      ["No. Transaksi", "Tanggal", "Jenis", "Ringkasan", "Total", "Status"],
      ...filteredTransactions.map((transaction) => [
        transaction.reference,
        formatDateTime(transaction.date),
        transaction.type === "income" ? "Penjualan" : "Pengeluaran",
        transaction.description,
        Number(transaction.amount),
        transaction.status,
      ]),
    ];
    const csvContent = rows.map((row) => row.map(escapeCsv).join(";")).join("\r\n");

    try {
      const savedPath = await invoke<string>("export_sales_report", {
        fileName: "riwayat-transaksi.csv",
        csvContent,
      });
      setExportFeedback({
        message: `File CSV berhasil disimpan di: ${savedPath}`,
        type: "success",
      });
    } catch (exportError) {
      console.error("Failed to export transaction history:", exportError);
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

  function goToPage(nextPage: number) {
    setPage(Math.max(1, Math.min(totalPages, nextPage)));
  }

  const firstVisible = filteredTransactions.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const lastVisible = Math.min(currentPage * pageSize, filteredTransactions.length);
  const visiblePages = Array.from({ length: Math.min(totalPages, 5) }, (_, index) => {
    if (totalPages <= 5) return index + 1;
    if (currentPage <= 3) return index + 1;
    if (currentPage >= totalPages - 2) return totalPages - 4 + index;
    return currentPage - 2 + index;
  });

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-5 p-8 max-lg:p-6 max-sm:gap-4 max-sm:p-4">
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
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="m-0 text-3xl font-extrabold tracking-tight text-(--color-ink)">Riwayat Transaksi</h1>
          <p className="mb-0 mt-1.5 text-sm text-(--color-ink-secondary)">
            Semua transaksi lama bisa dicari dan dilihat. Data tidak bisa diubah.
          </p>
        </div>
        <button
          className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-sm font-bold text-(--color-ink) transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          type="button"
          disabled={loading || exporting || Boolean(loadError) || filteredTransactions.length === 0}
          onClick={() => void exportCsv()}
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          {exporting ? "Mengekspor..." : "Ekspor CSV"}
        </button>
      </header>

      <section className="flex flex-wrap items-center gap-3" aria-label="Filter riwayat transaksi">
        <label className="flex h-12 min-w-72 flex-[1.5] items-center gap-2.5 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-(--color-ink-muted) focus-within:border-(--color-primary) focus-within:ring-2 focus-within:ring-blue-100">
          <Search aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span className="sr-only">Cari riwayat transaksi</span>
          <input
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-sm text-(--color-ink) outline-none placeholder:text-(--color-ink-muted)"
            type="search"
            placeholder="Cari no. transaksi, barang, atau catatan"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="relative">
          <span className="sr-only">Filter jenis transaksi</span>
          <select aria-label="Filter jenis transaksi" className={`${inputClasses} cursor-pointer appearance-none pr-10`} value={type} onChange={(event) => setType(event.target.value)}>
            <option value="all">Semua Jenis</option>
            <option value="income">Penjualan</option>
            <option value="expense">Pengeluaran</option>
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2" />
        </label>
        <label className="relative">
          <span className="sr-only">Filter metode transaksi</span>
          <select aria-label="Filter metode transaksi" className={`${inputClasses} cursor-pointer appearance-none pr-10`} value={method} onChange={(event) => setMethod(event.target.value)}>
            <option>Semua Metode</option>
            <option>Tunai</option>
            <option>Transfer</option>
            <option>QRIS</option>
            <option>Lainnya</option>
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2" />
        </label>
        <div className="flex h-12 min-w-72 items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-3 text-(--color-ink-secondary)">
          <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0" />
          <label className="min-w-0 flex-1">
            <span className="sr-only">Tanggal mulai</span>
            <input className="w-full border-0 bg-transparent text-xs font-semibold outline-none" type="date" aria-label="Tanggal mulai" value={startDate} max={endDate || undefined} onChange={(event) => setStartDate(event.target.value)} />
          </label>
          <span aria-hidden="true">–</span>
          <label className="min-w-0 flex-1">
            <span className="sr-only">Tanggal akhir</span>
            <input className="w-full border-0 bg-transparent text-xs font-semibold outline-none" type="date" aria-label="Tanggal akhir" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} />
          </label>
        </div>
        <label className="relative">
          <span className="sr-only">Filter nominal transaksi</span>
          <select aria-label="Filter nominal transaksi" className={`${inputClasses} cursor-pointer appearance-none pr-10`} value={nominal} onChange={(event) => setNominal(event.target.value)}>
            <option>Semua Nominal</option>
            <option>Di bawah Rp100.000</option>
            <option>Rp100.000 - Rp500.000</option>
            <option>Di atas Rp500.000</option>
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2" />
        </label>
      </section>

      <article className="overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)">
        <div className="overflow-x-auto">
          <table className="w-full min-w-230 table-fixed border-collapse text-left">
            <thead className="bg-(--color-table-head)">
              <tr className="h-12 border-b border-(--color-line)">
                <th className="w-30 px-4 text-xs font-extrabold text-(--color-ink-muted)">No. Transaksi</th>
                <th className="w-38 px-4 text-xs font-extrabold text-(--color-ink-muted)">Tanggal</th>
                <th className="w-28 px-4 text-xs font-extrabold text-(--color-ink-muted)">Jenis</th>
                <th className="px-4 text-xs font-extrabold text-(--color-ink-muted)">Ringkasan</th>
                <th className="w-35 px-4 text-right text-xs font-extrabold text-(--color-ink-muted)">Total</th>
                <th className="w-32 px-4 text-right text-xs font-extrabold text-(--color-ink-muted)">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading || loadError ? (
                <tr>
                  <td className="h-40 px-4 text-center text-sm text-(--color-ink-muted)" colSpan={6} role={loadError ? "alert" : undefined}>
                    {loading ? "Memuat riwayat transaksi..." : loadError}
                  </td>
                </tr>
              ) : displayedTransactions.length > 0 ? displayedTransactions.map((transaction) => {
                const isIncome = transaction.type === "income";
                return (
                  <tr className="h-14.5 border-b border-(--color-line) last:border-b-0" key={`${transaction.type}-${transaction.id}`}>
                    <td className={`whitespace-nowrap px-4 text-xs font-extrabold ${isIncome ? "text-(--color-primary)" : "text-(--color-expense)"}`}>
                      {transaction.reference}
                    </td>
                    <td className="whitespace-nowrap px-4 text-xs font-semibold text-(--color-ink-secondary)">
                      {formatDateTime(transaction.date)}
                    </td>
                    <td className={`whitespace-nowrap px-4 text-xs font-extrabold ${isIncome ? "text-(--color-income)" : "text-(--color-expense)"}`}>
                      {isIncome ? "Penjualan" : "Pengeluaran"}
                    </td>
                    <td className="truncate px-4 text-xs font-semibold text-(--color-ink-secondary)" title={`${transaction.description} · ${transaction.method}`}>
                      {transaction.description} · {transaction.method}
                    </td>
                    <td className="whitespace-nowrap px-4 text-right text-xs font-extrabold text-(--color-ink)">
                      {formatCurrency(transaction.amount)}
                    </td>
                    <td className="px-4">
                      <div className="flex items-center justify-end gap-2">
                        <span className={`inline-flex rounded-md px-2 py-1 text-[11px] font-extrabold ${isIncome ? "bg-green-100 text-(--color-income)" : "bg-red-100 text-(--color-expense)"}`}>
                          {transaction.status}
                        </span>
                        <button
                          className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-(--color-line) bg-(--color-surface) text-(--color-primary) transition hover:bg-(--color-primary-soft) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
                          type="button"
                          aria-label={`Lihat detail ${transaction.reference}`}
                          title="Lihat detail transaksi"
                          onClick={() => void showTransactionDetail(transaction)}
                        >
                          <Eye aria-hidden="true" className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              }) : (
                <tr>
                  <td className="h-40 px-4 text-center text-sm text-(--color-ink-muted)" colSpan={6}>
                    Tidak ada transaksi yang cocok dengan filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3">
          <p className="m-0 text-xs text-(--color-ink-secondary)">
            Menampilkan {firstVisible}-{lastVisible} dari {filteredTransactions.length} transaksi
          </p>
          <nav className="flex items-center gap-1.5" aria-label="Pagination riwayat transaksi">
            <button className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-(--color-line) bg-(--color-surface) text-(--color-ink) disabled:cursor-not-allowed disabled:opacity-40" type="button" aria-label="Halaman sebelumnya" disabled={currentPage === 1} onClick={() => goToPage(currentPage - 1)}>
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            {visiblePages.map((pageNumber) => (
              <button
                className={`grid h-9 w-9 cursor-pointer place-items-center rounded-lg border text-sm font-bold ${
                  pageNumber === currentPage
                    ? "border-(--color-primary) bg-(--color-primary) text-white"
                    : "border-(--color-line) bg-(--color-surface) text-(--color-ink)"
                }`}
                type="button"
                aria-current={pageNumber === currentPage ? "page" : undefined}
                key={pageNumber}
                onClick={() => goToPage(pageNumber)}
              >
                {pageNumber}
              </button>
            ))}
            <button className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-(--color-line) bg-(--color-surface) text-(--color-ink) disabled:cursor-not-allowed disabled:opacity-40" type="button" aria-label="Halaman berikutnya" disabled={currentPage === totalPages} onClick={() => goToPage(currentPage + 1)}>
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </nav>
        </footer>
      </article>

      {selectedTransaction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelectedTransaction(null);
          }}
        >
          <section
            className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface) shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="transaction-detail-title"
          >
            <header className="flex items-start justify-between gap-4 border-b border-(--color-line) px-5 py-4">
              <div>
                <h2 className="m-0 text-lg font-extrabold text-(--color-ink)" id="transaction-detail-title">
                  Detail {selectedTransaction.type === "income" ? "Penjualan" : "Pengeluaran"} {selectedTransaction.reference}
                </h2>
                <p className="mb-0 mt-1 text-xs text-(--color-ink-muted)">
                  {formatDateTime(selectedTransaction.date)}
                </p>
              </div>
              <button
                className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) hover:bg-slate-50"
                type="button"
                aria-label="Tutup detail transaksi"
                autoFocus
                onClick={() => setSelectedTransaction(null)}
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </header>

            {detailLoading ? (
              <p className="m-0 px-5 py-12 text-center text-sm text-(--color-ink-muted)" role="status">
                Memuat detail transaksi...
              </p>
            ) : detailError ? (
              <p className="m-5 rounded-xl border border-red-200 bg-(--color-danger-soft) px-4 py-3 text-sm font-semibold text-(--color-danger)" role="alert">
                {detailError}
              </p>
            ) : selectedTransaction.type === "income" && saleDetail ? (
              <div className="max-h-[min(70vh,620px)] overflow-y-auto p-5">
                <div className="mb-4 grid grid-cols-2 gap-3 rounded-xl bg-(--color-table-head) p-4 text-sm">
                  <div>
                    <p className="m-0 text-xs text-(--color-ink-muted)">Metode pembayaran</p>
                    <p className="mb-0 mt-1 font-bold text-(--color-ink)">{saleDetail.paymentMethod}</p>
                  </div>
                  <div>
                    <p className="m-0 text-xs text-(--color-ink-muted)">Status</p>
                    <p className="mb-0 mt-1 font-bold text-(--color-income)">{selectedTransaction.status}</p>
                  </div>
                </div>
                <div className="overflow-x-auto rounded-xl border border-(--color-line)">
                  <table className="w-full min-w-140 border-collapse text-left">
                    <thead className="bg-(--color-table-head)">
                      <tr className="h-10 border-b border-(--color-line)">
                        <th className="px-4 text-xs font-extrabold text-(--color-ink-muted)">Barang</th>
                        <th className="whitespace-nowrap px-3 text-right text-xs font-extrabold text-(--color-ink-muted)">Harga</th>
                        <th className="whitespace-nowrap px-3 text-right text-xs font-extrabold text-(--color-ink-muted)">Jumlah</th>
                        <th className="whitespace-nowrap px-4 text-right text-xs font-extrabold text-(--color-ink-muted)">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {saleItems.map((item, index) => (
                        <tr className="h-12 border-b border-(--color-line) last:border-b-0" key={`${item.code}-${index}`}>
                          <td className="px-4">
                            <p className="m-0 text-xs font-bold text-(--color-ink)">{item.name}</p>
                            <p className="m-0 mt-0.5 text-[10px] text-(--color-ink-muted)">{item.code}</p>
                          </td>
                          <td className="whitespace-nowrap px-3 text-right text-xs text-(--color-ink-secondary)">
                            {formatCurrency(Number(item.unitPrice))}
                          </td>
                          <td className="whitespace-nowrap px-3 text-right text-xs text-(--color-ink-secondary)">
                            {numberFormatter.format(Number(item.quantity))} {item.unit}
                          </td>
                          <td className="whitespace-nowrap px-4 text-right text-xs font-bold text-(--color-ink)">
                            {formatCurrency(Number(item.subtotal))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <dl className="mb-0 mt-4 grid gap-2 text-sm">
                  <div className="flex justify-between gap-3 text-(--color-ink-secondary)">
                    <dt>Subtotal</dt>
                    <dd className="m-0 font-semibold text-(--color-ink)">
                      {formatCurrency(Number(saleDetail.totalAmount) + Number(saleDetail.discountAmount))}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 text-(--color-ink-secondary)">
                    <dt>Diskon</dt>
                    <dd className="m-0 font-semibold text-(--color-ink)">{formatCurrency(saleDetail.discountAmount)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-(--color-line) pt-3 text-base font-extrabold text-(--color-ink)">
                    <dt>Total</dt>
                    <dd className="m-0 text-(--color-primary)">{formatCurrency(saleDetail.totalAmount)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 text-(--color-ink-secondary)">
                    <dt>Uang dibayar</dt>
                    <dd className="m-0 font-semibold text-(--color-ink)">{formatCurrency(saleDetail.paidAmount)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 text-(--color-ink-secondary)">
                    <dt>Kembalian</dt>
                    <dd className="m-0 font-semibold text-(--color-ink)">{formatCurrency(saleDetail.changeAmount)}</dd>
                  </div>
                </dl>
              </div>
            ) : expenseDetail ? (
              <dl className="m-0 grid gap-3 p-5 text-sm">
                <div className="flex justify-between gap-4 border-b border-(--color-line) pb-3">
                  <dt className="text-(--color-ink-muted)">Kategori</dt>
                  <dd className="m-0 text-right font-semibold text-(--color-ink)">{expenseDetail.category}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-(--color-line) pb-3">
                  <dt className="text-(--color-ink-muted)">Keterangan</dt>
                  <dd className="m-0 text-right font-semibold text-(--color-ink)">{expenseDetail.description}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-(--color-line) pb-3">
                  <dt className="text-(--color-ink-muted)">Metode pembayaran</dt>
                  <dd className="m-0 text-right font-semibold text-(--color-ink)">{expenseDetail.paymentMethod}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="font-bold text-(--color-ink)">Total</dt>
                  <dd className="m-0 text-right font-extrabold text-(--color-expense)">{formatCurrency(expenseDetail.amount)}</dd>
                </div>
              </dl>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
