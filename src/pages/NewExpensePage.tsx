import { useEffect, useState, type FormEvent } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { AlertCircle, Check, ChevronDown, Lightbulb } from "lucide-react";
import { getDatabase } from "../lib/database";

type RecentExpense = {
  id: number;
  category: string;
  amount: number | string;
  expenseDate: string;
};

type NewExpensePageProps = {
  onCancel: () => void;
  onSaved: () => void;
};

const categories = [
  "Listrik & Air",
  "Restok barang",
  "Transportasi",
  "Lainnya",
];
const paymentMethods = ["Tunai", "Transfer", "QRIS", "Kartu Debit"];
const currencyFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});
const inputClasses =
  "h-11 w-full rounded-[10px] border border-(--color-line) bg-(--color-surface) px-3 text-sm font-normal text-(--color-ink) outline-none transition focus:border-(--color-primary) focus:ring-2 focus:ring-blue-100";

function getLocalDate() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}

function formatCurrency(amount: number | string) {
  return `Rp ${currencyFormatter.format(Number(amount) || 0)}`;
}

function formatShortDate(value: string) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "2-digit",
  }).format(date);
}

export default function NewExpensePage({
  onCancel,
  onSaved,
}: NewExpensePageProps) {
  const [date, setDate] = useState(getLocalDate);
  const [category, setCategory] = useState(categories[0]);
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState(paymentMethods[0]);
  const [description, setDescription] = useState("");
  const [recentExpenses, setRecentExpenses] = useState<RecentExpense[]>([]);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadExpenseSummary() {
    const database = await getDatabase();
    const [recent, total] = await Promise.all([
      database.select<RecentExpense[]>(
        "SELECT id, category, amount, expenseDate FROM expenses ORDER BY expenseDate DESC, id DESC LIMIT 4",
      ),
      database.select<{ total: number | string | null }[]>(
        "SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE strftime('%Y-%m', expenseDate) = strftime('%Y-%m', 'now', 'localtime')",
      ),
    ]);
    setRecentExpenses(recent);
    setMonthlyTotal(Number(total[0]?.total ?? 0));
  }

  useEffect(() => {
    let isMounted = true;

    if (!isTauri()) {
      setLoadError("Data SQLite hanya dapat dimuat di aplikasi desktop.");
      setLoading(false);
      return () => {
        isMounted = false;
      };
    }

    async function loadSummary() {
      try {
        await loadExpenseSummary();
      } catch (error) {
        console.error("Failed to load expense summary:", error);
        if (isMounted) {
          setLoadError("Ringkasan pengeluaran gagal dimuat. Periksa database dan coba lagi.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void loadSummary();
    return () => {
      isMounted = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (loading || loadError || saving) return;

    const normalizedAmount = Number(amount.replace(/[,.\s]/g, ""));
    if (!date || Number.isNaN(new Date(`${date}T00:00:00`).getTime())) {
      setFormError("Tanggal pengeluaran wajib diisi dengan benar.");
      return;
    }
    if (!Number.isSafeInteger(normalizedAmount) || normalizedAmount <= 0) {
      setFormError("Jumlah harus berupa angka bulat lebih dari 0.");
      return;
    }

    const submitter = (event.nativeEvent as SubmitEvent)
      .submitter as HTMLButtonElement | null;
    const addAnother = submitter?.value === "add-another";
    setSaving(true);

    try {
      const database = await getDatabase();
      const expenseDate = `${date} 12:00:00`;
      const result = await database.execute(
        "INSERT INTO expenses (description, category, amount, expenseDate, paymentMethod) VALUES ($1, $2, $3, $4, $5)",
        [description.trim(), category, normalizedAmount, expenseDate, paymentMethod],
      );

      try {
        await database.execute(
          "INSERT INTO finance_transactions (expenseId, transactionType, amount, transactionDate) VALUES ($1, 'expense', $2, $3)",
          [result.lastInsertId, normalizedAmount, expenseDate],
        );
      } catch (error) {
        await database.execute("DELETE FROM expenses WHERE id = $1", [
          result.lastInsertId,
        ]);
        throw error;
      }

      await loadExpenseSummary();
      if (addAnother) {
        setAmount("");
        setDescription("");
        setDate(getLocalDate());
      } else {
        onSaved();
      }
    } catch (error) {
      console.error("Failed to save expense:", error);
      setFormError("Pengeluaran belum berhasil disimpan. Periksa database dan coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-3 p-6 max-lg:p-5 max-sm:gap-4 max-sm:p-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="m-0 text-2xl font-extrabold tracking-tight text-(--color-ink)">
            Pengeluaran Baru
          </h1>
        </div>
        <p className="m-0 pb-1 text-xs font-semibold text-(--color-ink-muted) max-sm:hidden">
          Langsung masuk ke Transaksi Keuangan
        </p>
      </header>

      <div className="grid min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_263px]">
        <form
          className="flex min-w-0 flex-col gap-3 rounded-[14px] border border-(--color-line) bg-(--color-surface) p-4"
          onSubmit={handleSubmit}
        >
          <h2 className="m-0 text-sm font-extrabold text-(--color-ink)">
            Detail Pengeluaran
          </h2>

          {loadError && (
            <div className="flex items-start gap-2 rounded-lg bg-(--color-danger-soft) p-3 text-sm text-(--color-danger)" role="alert">
              <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{loadError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex min-w-0 flex-col gap-1 text-xs font-bold text-(--color-ink-secondary)">
              <span>Tanggal <span className="text-(--color-danger)">*</span></span>
              <input
                className={inputClasses}
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                required
              />
            </label>
            <label className="flex min-w-0 flex-col gap-1 text-xs font-bold text-(--color-ink-secondary)">
              <span>Kategori <span className="text-(--color-danger)">*</span></span>
              <span className="relative">
                <select
                  className={`${inputClasses} cursor-pointer appearance-none pr-10`}
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  required
                >
                  {categories.map((option) => <option key={option}>{option}</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--color-ink-muted)" />
              </span>
            </label>
          </div>

          <label className="flex min-w-0 flex-col gap-1 text-xs font-bold text-(--color-ink-secondary)">
            <span>Jumlah (Rp) <span className="text-(--color-danger)">*</span></span>
            <input
              className={inputClasses}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Contoh: 200000"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setFormError("");
              }}
              required
            />
            <span className="font-normal text-(--color-ink-muted)">Tulis angka saja, contoh: 200000</span>
          </label>

          <label className="flex min-w-0 flex-col gap-1 text-xs font-bold text-(--color-ink-secondary)">
            <span>Metode Pembayaran</span>
            <span className="relative">
              <select
                className={`${inputClasses} cursor-pointer appearance-none pr-10`}
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
              >
                {paymentMethods.map((method) => <option key={method}>{method}</option>)}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--color-ink-muted)" />
            </span>
          </label>

          <label className="flex min-w-0 flex-col gap-1 text-xs font-bold text-(--color-ink-secondary)">
            <span>Deskripsi <span className="font-normal text-(--color-ink-muted)">(opsional)</span></span>
            <textarea
              className={`${inputClasses} h-18 resize-y py-2.5`}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Contoh: Bayar token listrik warung bulan ini."
              maxLength={500}
            />
          </label>

          {formError && <p className="m-0 text-xs font-semibold text-(--color-danger)" role="alert">{formError}</p>}

          <div className="flex flex-wrap gap-2">
            <button
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border-0 bg-(--color-primary) px-3.5 text-xs font-bold text-white transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              type="submit"
              value="save"
              disabled={saving || loading || Boolean(loadError)}
            >
              <Check aria-hidden="true" className="h-4 w-4" />
              {saving ? "Menyimpan..." : "Simpan Pengeluaran"}
            </button>
            <button
              className="h-10 cursor-pointer rounded-[10px] border border-(--color-line) bg-(--color-surface) px-3.5 text-xs font-bold text-(--color-ink) transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:cursor-not-allowed disabled:opacity-60"
              type="submit"
              value="add-another"
              disabled={saving || loading || Boolean(loadError)}
            >
              Simpan &amp; Tambah Lagi
            </button>
            <button
              className="h-10 cursor-pointer rounded-[10px] border border-(--color-line) bg-(--color-surface) px-3.5 text-xs font-bold text-(--color-ink) transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              onClick={onCancel}
              disabled={saving}
            >
              Batal
            </button>
          </div>
        </form>

        <aside className="grid gap-3">
          <section className="rounded-[14px] border border-(--color-line) bg-(--color-surface) p-3.5" aria-label="Total pengeluaran bulan ini">
            <h2 className="m-0 text-xs font-extrabold text-(--color-ink)">Pengeluaran Bulan Ini</h2>
            <p className="m-0 mt-1.5 text-2xl font-extrabold leading-tight text-(--color-danger)">
              {loading ? "Memuat..." : formatCurrency(monthlyTotal)}
            </p>
            <p className="mb-0 mt-1 text-[11px] text-(--color-ink-muted)">
              {recentExpenses.length} catatan terbaru
            </p>
          </section>

          <section className="overflow-hidden rounded-[14px] border border-(--color-line) bg-(--color-surface)" aria-label="Pengeluaran terakhir">
            <h2 className="m-0 border-b border-(--color-line) px-3.5 py-2.5 text-sm font-extrabold text-(--color-ink)">Pengeluaran Terakhir</h2>
            {recentExpenses.length > 0 ? recentExpenses.map((expense) => (
              <div className="flex min-h-12 items-center justify-between gap-2 border-b border-(--color-line) px-3.5 py-2 last:border-b-0" key={expense.id}>
                <div className="min-w-0">
                  <p className="m-0 truncate text-xs font-bold text-(--color-ink)">{expense.category}</p>
                  <p className="m-0 mt-0.5 text-[11px] text-(--color-ink-muted)">{formatShortDate(expense.expenseDate)}</p>
                </div>
                <span className="shrink-0 text-xs font-bold text-(--color-danger)">{formatCurrency(expense.amount)}</span>
              </div>
            )) : (
              <p className="m-0 px-3.5 py-4 text-xs text-(--color-ink-muted)">{loading ? "Memuat catatan..." : "Belum ada pengeluaran."}</p>
            )}
          </section>

          <div className="flex gap-2 rounded-[12px] bg-(--color-warning-soft) p-3 text-xs leading-4 text-(--color-warning)" role="note">
            <Lightbulb aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="m-0">Jika pengeluaran ini untuk menambah stok barang, gunakan menu Stok Masuk agar stok ikut bertambah.</p>
          </div>

          <section className="rounded-[14px] border border-(--color-line) bg-(--color-surface) p-3.5" aria-label="Panduan singkat">
            <h2 className="m-0 text-xs font-extrabold text-(--color-ink)">Panduan Singkat</h2>
            <ol className="m-0 mt-2 grid list-none gap-2 p-0 text-xs leading-4 text-(--color-ink-secondary)">
              {["Pilih kategori yang paling sesuai.", "Tulis jumlah tanpa titik, contoh: 200000.", "Tekan tombol Simpan Pengeluaran."].map((step, index) => (
                <li className="flex items-start gap-2" key={step}>
                  <span className="grid h-4.5 w-4.5 shrink-0 place-items-center rounded-full bg-blue-100 text-[10px] font-extrabold text-(--color-primary)">{index + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}