import { useEffect, useState, type FormEvent } from "react";
import { isTauri } from "@tauri-apps/api/core";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { getDatabase } from "../lib/database";

type StockItem = {
  id: number;
  code: string;
  name: string;
  unit: string;
  stockQty: number | string;
};

type OutgoingRow = {
  id: number;
  itemId: string;
  quantity: string;
};

type StockOutPageProps = {
  onCancel: () => void;
  onSaved: () => void;
};

const reasons = [
  "Barang rusak",
  "Kedaluwarsa",
  "Hilang",
  "Dipakai sendiri",
  "Lainnya",
];
const numberFormatter = new Intl.NumberFormat("id-ID");
const inputClasses =
  "h-11 w-full rounded-[10px] border border-(--color-line) bg-(--color-surface) px-3 text-sm text-(--color-ink) outline-none transition focus:border-(--color-primary) focus:ring-2 focus:ring-blue-100";

function getLocalDateTime() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function getRowStockAfter(row: OutgoingRow, item?: StockItem) {
  if (!item) return 0;
  const quantity = Number(row.quantity);
  return (
    Number(item.stockQty) -
    (Number.isInteger(quantity) && quantity > 0 ? quantity : 0)
  );
}

export default function StockOutPage({ onCancel, onSaved }: StockOutPageProps) {
  const [items, setItems] = useState<StockItem[]>([]);
  const [rows, setRows] = useState<OutgoingRow[]>([
    { id: 1, itemId: "", quantity: "" },
  ]);
  const [dateTime, setDateTime] = useState(getLocalDateTime);
  const [reason, setReason] = useState(reasons[0]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let isMounted = true;

    if (!isTauri()) {
      setLoadError("Data SQLite hanya dapat dimuat di aplikasi desktop.");
      setLoading(false);
      return () => {
        isMounted = false;
      };
    }

    async function loadItems() {
      try {
        const database = await getDatabase();
        const stockItems = await database.select<StockItem[]>(
          "SELECT id, code, name, unit, stockQty FROM items ORDER BY name COLLATE NOCASE",
        );
        if (isMounted) setItems(stockItems);
      } catch (error) {
        console.error("Failed to load items for outgoing stock:", error);
        if (isMounted) {
          setLoadError(
            "Gagal memuat barang. Periksa database, lalu coba buka ulang aplikasi.",
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void loadItems();
    return () => {
      isMounted = false;
    };
  }, []);

  const selectedItemIds = rows
    .map((row) => row.itemId)
    .filter((itemId) => itemId !== "");
  const totalQuantity = rows.reduce((total, row) => {
    const quantity = Number(row.quantity);
    return total + (Number.isInteger(quantity) && quantity > 0 ? quantity : 0);
  }, 0);
  const hasInvalidRow = rows.some((row) => {
    const quantity = Number(row.quantity);
    return !row.itemId || !Number.isInteger(quantity) || quantity <= 0;
  });
  const hasOverstock = rows.some((row) => {
    const item = items.find((candidate) => String(candidate.id) === row.itemId);
    return getRowStockAfter(row, item) < 0;
  });
  const canAddRow = items.some(
    (item) => !selectedItemIds.includes(String(item.id)),
  );
  const totalLabel = `${numberFormatter.format(totalQuantity)} unit`;

  function updateRow(rowId: number, field: keyof OutgoingRow, value: string) {
    setRows((current) =>
      current.map((row) =>
        row.id === rowId ? { ...row, [field]: value } : row,
      ),
    );
    setFormError("");
  }

  function addRow() {
    setRows((current) => [
      ...current,
      {
        id: current.reduce((maxId, row) => Math.max(maxId, row.id), 0) + 1,
        itemId: "",
        quantity: "",
      },
    ]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (loading || loadError || saving) return;

    if (!dateTime || Number.isNaN(new Date(dateTime).getTime())) {
      setFormError("Tanggal dan waktu wajib diisi dengan benar.");
      return;
    }
    if (!reason) {
      setFormError("Alasan barang keluar wajib dipilih.");
      return;
    }
    if (hasInvalidRow) {
      setFormError("Pilih barang dan masukkan jumlah bilangan bulat lebih dari 0.");
      return;
    }
    if (hasOverstock) {
      setFormError("Jumlah keluar melebihi stok tersedia. Periksa kembali jumlahnya.");
      return;
    }

    setSaving(true);
    try {
      const database = await getDatabase();
      const parameters: (number | string | null)[] = [];
      const valuePlaceholders = rows.map((row) => {
        const firstParameter = parameters.length + 1;
        parameters.push(
          Number(row.itemId),
          Number(row.quantity),
          reason,
          note.trim() || null,
          `${dateTime.replace("T", " ")}:00`,
        );
        return `($${firstParameter}, $${firstParameter + 1}, 'out', $${firstParameter + 2}, $${firstParameter + 3}, $${firstParameter + 4})`;
      });

      await database.execute(
        `INSERT INTO stock_movements (itemId, quantity, movementType, reason, note, createdAt) VALUES ${valuePlaceholders.join(", ")}`,
        parameters,
      );
      onSaved();
    } catch (error) {
      console.error("Failed to save outgoing stock:", error);
      const detail = error instanceof Error ? error.message : String(error);
      if (detail.toLowerCase().includes("insufficient stock")) {
        setFormError(
          "Stok berubah sebelum data tersimpan. Periksa kembali stok tersedia dan jumlah keluar.",
        );
      } else {
        setFormError(
          detail
            ? `Stok keluar belum berhasil disimpan. Detail: ${detail}`
            : "Stok keluar belum berhasil disimpan. Periksa data dan coba lagi.",
        );
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-5 p-8 max-lg:p-6 max-sm:gap-4 max-sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div className="min-w-0">
          <h1 className="m-0 text-3xl font-extrabold tracking-tight text-(--color-ink)">
            Stok Keluar
          </h1>
          <p className="mb-0 mt-1.5 text-base text-(--color-ink-secondary)">
            Catat barang yang keluar bukan karena penjualan: rusak, kedaluwarsa,
            hilang, atau dipakai sendiri.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <button
            className="h-11 cursor-pointer rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-sm font-bold text-(--color-ink) transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:cursor-not-allowed disabled:opacity-60"
            type="button"
            onClick={onCancel}
            disabled={saving}
          >
            Batal
          </button>
          <button
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border-0 bg-(--color-primary) px-4 text-sm font-bold text-white transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            type="submit"
            form="stock-out-form"
            disabled={
              saving ||
              loading ||
              Boolean(loadError) ||
              items.length === 0 ||
              hasInvalidRow ||
              hasOverstock
            }
          >
            <Check aria-hidden="true" className="h-4 w-4" />
            {saving ? "Menyimpan..." : "Simpan Stok Keluar"}
          </button>
        </div>
      </header>

      <form
        id="stock-out-form"
        className="flex flex-col gap-4"
        onSubmit={handleSubmit}
      >
        <section
          className="grid grid-cols-1 gap-4 rounded-2xl border border-(--color-line) bg-(--color-surface) p-5 sm:grid-cols-2 xl:grid-cols-3"
          aria-label="Informasi stok keluar"
        >
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-bold text-(--color-ink-secondary)">
            Tanggal &amp; Waktu <span className="text-(--color-danger)">*</span>
            <input
              className={inputClasses}
              type="datetime-local"
              value={dateTime}
              onChange={(event) => setDateTime(event.target.value)}
              required
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-bold text-(--color-ink-secondary)">
            Alasan <span className="text-(--color-danger)">*</span>
            <span className="relative">
              <select
                className={`${inputClasses} cursor-pointer appearance-none pr-10`}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
              >
                {reasons.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--color-ink-muted)"
              />
            </span>
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-bold text-(--color-ink-secondary) sm:col-span-2 xl:col-span-1">
            Catatan{" "}
            <span className="font-normal text-(--color-ink-muted)">
              (opsional)
            </span>
            <input
              className={inputClasses}
              type="text"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Contoh: Kemasan bocor saat pengiriman"
              maxLength={500}
            />
          </label>
        </section>

        <section
          className="overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface) p-5"
          aria-label="Barang yang dikeluarkan"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-190 table-fixed border-collapse text-left">
              <thead className="bg-(--color-table-head)">
                <tr className="h-11 border-b border-(--color-line)">
                  <th className="w-[48%] px-3 text-xs font-extrabold text-(--color-ink-muted)">
                    Barang
                  </th>
                  <th className="w-[13%] px-3 text-xs font-extrabold text-(--color-ink-muted)">
                    Jumlah
                  </th>
                  <th className="w-[14%] px-3 text-xs font-extrabold text-(--color-ink-muted)">
                    Stok Tersedia
                  </th>
                  <th className="w-[17%] px-3 text-xs font-extrabold text-(--color-ink-muted)">
                    Stok Setelah
                  </th>
                  <th className="w-12 px-2">
                    <span className="sr-only">Hapus baris</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const selectedItem = items.find(
                    (item) => String(item.id) === row.itemId,
                  );
                  const available = selectedItem
                    ? Number(selectedItem.stockQty)
                    : 0;
                  const stockAfter = getRowStockAfter(row, selectedItem);

                  return (
                    <tr
                      className="h-14 border-b border-(--color-line) last:border-b-0"
                      key={row.id}
                    >
                      <td className="px-2 py-1.5">
                        <label className="relative block">
                          <span className="sr-only">Pilih barang</span>
                          <select
                            className={`${inputClasses} h-10 cursor-pointer appearance-none pr-10`}
                            value={row.itemId}
                            onChange={(event) =>
                              updateRow(row.id, "itemId", event.target.value)
                            }
                            disabled={loading || Boolean(loadError)}
                            required
                          >
                            <option value="" disabled>
                              Pilih atau cari barang
                            </option>
                            {items.map((item) => (
                              <option
                                key={item.id}
                                value={item.id}
                                disabled={
                                  selectedItemIds.includes(String(item.id)) &&
                                  row.itemId !== String(item.id)
                                }
                              >
                                {item.name} ({item.code}) — stok{" "}
                                {numberFormatter.format(Number(item.stockQty))}{" "}
                                {item.unit}
                              </option>
                            ))}
                          </select>
                          <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--color-ink-muted)"
                          />
                        </label>
                      </td>
                      <td className="px-2 py-1.5">
                        <label>
                          <span className="sr-only">Jumlah keluar</span>
                          <input
                            className={`${inputClasses} h-10 ${
                              stockAfter < 0
                                ? "border-(--color-danger) bg-(--color-danger-soft)"
                                : ""
                            }`}
                            type="number"
                            min="1"
                            step="1"
                            inputMode="numeric"
                            value={row.quantity}
                            onChange={(event) =>
                              updateRow(row.id, "quantity", event.target.value)
                            }
                            aria-invalid={stockAfter < 0}
                            required
                          />
                        </label>
                      </td>
                      <td className="px-3 text-sm font-semibold text-(--color-ink-secondary)">
                        {selectedItem
                          ? numberFormatter.format(available)
                          : "—"}
                      </td>
                      <td
                        className={`px-3 text-sm font-bold ${
                          stockAfter < 0
                            ? "text-(--color-danger)"
                            : "text-(--color-ink)"
                        }`}
                      >
                        {selectedItem
                          ? numberFormatter.format(stockAfter)
                          : "—"}
                      </td>
                      <td className="px-2 text-center">
                        <button
                          className="inline-grid h-9 w-9 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-(--color-danger) transition hover:bg-(--color-danger-soft) disabled:cursor-not-allowed disabled:opacity-40"
                          type="button"
                          aria-label={`Hapus baris ${selectedItem?.name ?? ""}`}
                          disabled={rows.length === 1}
                          onClick={() =>
                            setRows((current) =>
                              current.filter(
                                (candidate) => candidate.id !== row.id,
                              ),
                            )
                          }
                        >
                          <Trash2 aria-hidden="true" className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {(loading || loadError || items.length === 0) && (
            <p
              className={`mb-0 mt-3 rounded-lg px-3 py-2 text-sm ${
                loadError
                  ? "bg-(--color-danger-soft) text-(--color-danger)"
                  : "bg-slate-50 text-(--color-ink-secondary)"
              }`}
              role={loadError ? "alert" : "status"}
            >
              {loading
                ? "Memuat daftar barang..."
                : loadError ||
                  "Belum ada barang di daftar inventaris. Tambahkan barang terlebih dahulu."}
            </p>
          )}
          {hasOverstock && (
            <p
              className="mb-0 mt-3 flex items-center gap-2 rounded-lg bg-(--color-danger-soft) px-3 py-2 text-sm font-semibold text-(--color-danger)"
              role="alert"
            >
              <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
              Jumlah keluar melebihi stok tersedia. Periksa kembali jumlahnya.
            </p>
          )}
          <button
            className="mt-3 inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-(--color-primary) bg-blue-50 px-3 text-sm font-bold text-(--color-primary) transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
            onClick={addRow}
            disabled={!canAddRow || loading || Boolean(loadError)}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Tambah Baris
          </button>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-(--color-line) bg-(--color-surface) px-5 py-4">
          <div>
            <p className="m-0 text-sm font-extrabold text-(--color-ink)">
              Total keluar: {totalLabel}
            </p>
            <p className="mb-0 mt-1 text-xs text-(--color-ink-muted)">
              Stok berkurang otomatis setelah data disimpan.
            </p>
          </div>
          <p className="m-0 text-right text-xs text-(--color-ink-muted)">
            Baris terisi
            <span className="mt-0.5 block text-lg font-extrabold text-(--color-ink)">
              {rows.filter((row) => row.itemId).length} barang
            </span>
          </p>
        </footer>
        {formError && (
          <p
            className="m-0 rounded-lg bg-(--color-danger-soft) px-4 py-3 text-sm font-semibold text-(--color-danger)"
            role="alert"
          >
            {formError}
          </p>
        )}
      </form>
    </div>
  );
}
