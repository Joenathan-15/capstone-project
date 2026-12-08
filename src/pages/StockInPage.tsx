import { useEffect, useState, type FormEvent } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { AlertCircle, Check, Plus, Search, Trash2 } from "lucide-react";
import { formatCurrency } from "../services/currency.service";
import { getDatabase } from "../lib/database";

type StockItem = {
  id: number;
  code: string;
  name: string;
  unit: string;
  costPrice: number | string;
};

type IncomingRow = {
  id: number;
  itemId: string;
  quantity: string;
  unitCost: string;
};

type StockInPageProps = {
  onCancel: () => void;
  onSaved: () => void;
};

const inputClasses =
  "h-11 w-full rounded-[10px] border border-(--color-line) bg-(--color-surface) px-3 text-sm text-(--color-ink) outline-none transition focus:border-(--color-primary) focus:ring-2 focus:ring-blue-100";

function getLocalDateTime() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

export default function StockInPage({ onCancel, onSaved }: StockInPageProps) {
  const [items, setItems] = useState<StockItem[]>([]);
  const [rows, setRows] = useState<IncomingRow[]>([
    { id: 1, itemId: "", quantity: "", unitCost: "" },
  ]);
  const [dateTime, setDateTime] = useState(getLocalDateTime);
  const [supplierName, setSupplierName] = useState("");
  const [reference, setReference] = useState("");
  const [recordExpense, setRecordExpense] = useState(true);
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
          "SELECT id, code, name, unit, costPrice FROM items ORDER BY name COLLATE NOCASE",
        );
        if (isMounted) setItems(stockItems);
      } catch (error) {
        console.error("Failed to load items for incoming stock:", error);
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
  const totalCost = rows.reduce((total, row) => {
    const quantity = Number(row.quantity);
    const unitCost = Number(row.unitCost);
    return Number.isInteger(quantity) &&
      quantity > 0 &&
      Number.isFinite(unitCost) &&
      unitCost >= 0
      ? total + quantity * Math.round(unitCost * 100)
      : total;
  }, 0) / 100;
  const hasInvalidRow = rows.some((row) => {
    const quantity = Number(row.quantity);
    const unitCost = Number(row.unitCost);
    const unitCostInCents = unitCost * 100;
    return (
      !row.itemId ||
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      row.unitCost === "" ||
      !Number.isFinite(unitCost) ||
      unitCost < 0 ||
      Math.abs(unitCostInCents - Math.round(unitCostInCents)) > 1e-7
    );
  });
  const canAddRow = items.some(
    (item) => !selectedItemIds.includes(String(item.id)),
  );

  function updateRow(
    rowId: number,
    field: keyof IncomingRow,
    value: string,
  ) {
    setRows((current) =>
      current.map((row) => {
        if (row.id !== rowId) return row;
        if (field === "itemId") {
          const item = items.find(
            (candidate) => String(candidate.id) === value,
          );
          return {
            ...row,
            itemId: value,
            unitCost: item ? String(item.costPrice) : "",
          };
        }
        return { ...row, [field]: value };
      }),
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
        unitCost: "",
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
    if (hasInvalidRow) {
      setFormError(
        "Pilih barang, masukkan jumlah bilangan bulat lebih dari 0, dan isi harga beli yang valid.",
      );
      return;
    }

    setSaving(true);
    try {
      const database = await getDatabase();
      const receiptId = crypto.randomUUID();
      const createdAt = `${dateTime.replace("T", " ")}:00`;
      const note = [supplierName.trim(), reference.trim()]
        .filter(Boolean)
        .join(" • ");
      const parameters: (number | string | null)[] = [];
      const valuePlaceholders = rows.map((row) => {
        const firstParameter = parameters.length + 1;
        parameters.push(
          Number(row.itemId),
          Number(row.quantity),
          "Barang masuk",
          note || null,
          supplierName.trim() || null,
          reference.trim() || null,
          Number(row.unitCost),
          receiptId,
          totalCost,
          recordExpense ? 1 : 0,
          createdAt,
        );
        return `($${firstParameter}, 'in', $${firstParameter + 1}, $${firstParameter + 2}, $${firstParameter + 3}, $${firstParameter + 4}, $${firstParameter + 5}, $${firstParameter + 6}, $${firstParameter + 7}, $${firstParameter + 8}, $${firstParameter + 9}, $${firstParameter + 10})`;
      });

      await database.execute(
        `INSERT INTO stock_movements (itemId, movementType, quantity, reason, note, supplierName, reference, unitCost, receiptId, receiptTotal, recordExpense, createdAt) VALUES ${valuePlaceholders.join(", ")}`,
        parameters,
      );
      onSaved();
    } catch (error) {
      console.error("Failed to save incoming stock:", error);
      const detail = error instanceof Error ? error.message : String(error);
      setFormError(
        detail
          ? `Stok masuk belum berhasil disimpan. Detail: ${detail}`
          : "Stok masuk belum berhasil disimpan. Periksa data dan coba lagi.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-5 p-8 max-lg:p-6 max-sm:gap-4 max-sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div className="min-w-0">
          <h1 className="m-0 text-3xl font-extrabold tracking-tight text-(--color-ink)">
            Stok Masuk
          </h1>
          <p className="mb-0 mt-1.5 text-base text-(--color-ink-secondary)">
            Catat barang yang datang. Stok bertambah otomatis saat disimpan.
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
            form="stock-in-form"
            disabled={
              saving ||
              loading ||
              Boolean(loadError) ||
              items.length === 0 ||
              hasInvalidRow
            }
          >
            <Check aria-hidden="true" className="h-4 w-4" />
            {saving ? "Menyimpan..." : "Simpan Stok Masuk"}
          </button>
        </div>
      </header>

      <form
        id="stock-in-form"
        className="flex flex-col gap-4"
        onSubmit={handleSubmit}
      >
        <section
          className="grid grid-cols-1 gap-4 rounded-2xl border border-(--color-line) bg-(--color-surface) p-5 sm:grid-cols-2 lg:grid-cols-3"
          aria-label="Informasi stok masuk"
        >
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-bold text-(--color-ink-secondary)">
            <span>
              Tanggal &amp; Waktu{" "}
              <span className="text-(--color-danger)">*</span>
            </span>
            <input
              className={inputClasses}
              type="datetime-local"
              value={dateTime}
              onChange={(event) => setDateTime(event.target.value)}
              required
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-bold text-(--color-ink-secondary)">
            <span>Nama Pemasok</span>
            <input
              className={inputClasses}
              type="text"
              value={supplierName}
              onChange={(event) => setSupplierName(event.target.value)}
              placeholder="Contoh: PT Sumber Kopi Nusantara"
              maxLength={150}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-bold text-(--color-ink-secondary)">
            <span>No. Referensi / Catatan</span>
            <input
              className={inputClasses}
              type="text"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder="Contoh: PO-2025-0312"
              maxLength={200}
            />
          </label>
        </section>

        <section
          className="overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface) p-5"
          aria-label="Barang yang masuk"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-190 table-fixed border-collapse text-left">
              <thead className="bg-(--color-table-head)">
                <tr className="h-11 border-b border-(--color-line)">
                  <th className="w-[39%] px-3 text-xs font-extrabold text-(--color-ink-muted)">
                    Barang
                  </th>
                  <th className="w-[13%] px-3 text-xs font-extrabold text-(--color-ink-muted)">
                    Jumlah
                  </th>
                  <th className="w-[19%] px-3 text-xs font-extrabold text-(--color-ink-muted)">
                    Harga Beli / Unit
                  </th>
                  <th className="w-[21%] px-3 text-xs font-extrabold text-(--color-ink-muted)">
                    Subtotal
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
                  const quantity = Number(row.quantity);
                  const unitCost = Number(row.unitCost);
                  const subtotal =
                    Number.isInteger(quantity) &&
                    quantity > 0 &&
                    Number.isFinite(unitCost) &&
                    unitCost >= 0
                      ? (quantity * Math.round(unitCost * 100)) / 100
                      : 0;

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
                                {item.name}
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
                          <span className="sr-only">Jumlah masuk</span>
                          <input
                            className={`${inputClasses} h-10`}
                            type="number"
                            min="1"
                            step="1"
                            inputMode="numeric"
                            value={row.quantity}
                            onChange={(event) =>
                              updateRow(row.id, "quantity", event.target.value)
                            }
                            required
                          />
                        </label>
                      </td>
                      <td className="px-2 py-1.5">
                        <label>
                          <span className="sr-only">Harga beli per unit</span>
                          <input
                            className={`${inputClasses} h-10 text-right`}
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            value={row.unitCost}
                            onChange={(event) =>
                              updateRow(row.id, "unitCost", event.target.value)
                            }
                            required
                          />
                        </label>
                      </td>
                      <td className="px-3 text-sm font-bold text-(--color-ink)">
                        {formatCurrency(subtotal)}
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
          {hasInvalidRow && !loading && !loadError && items.length > 0 && (
            <p
              className="mb-0 mt-3 flex items-center gap-2 rounded-lg bg-(--color-danger-soft) px-3 py-2 text-sm font-semibold text-(--color-danger)"
              role="alert"
            >
              <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
              Pilih barang dan isi jumlah serta harga beli yang valid.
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

        <footer className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-(--color-line) bg-(--color-surface) px-5 py-4">
          <label className="flex cursor-pointer items-start gap-2">
            <input
              className="mt-0.5 h-4 w-4 accent-(--color-primary)"
              type="checkbox"
              checked={recordExpense}
              onChange={(event) => setRecordExpense(event.target.checked)}
            />
            <span>
              <span className="block text-sm font-extrabold text-(--color-ink)">
                Catat juga sebagai pengeluaran
              </span>
              <span className="mt-0.5 block text-xs text-(--color-ink-muted)">
                {formatCurrency(totalCost)} otomatis masuk ke Transaksi Keuangan.
              </span>
            </span>
          </label>
          <div className="text-right">
            <p className="m-0 text-xs text-(--color-ink-muted)">
              Total {new Intl.NumberFormat("id-ID").format(totalQuantity)} unit
            </p>
            <p className="m-0 text-xl font-extrabold text-(--color-ink)">
              {formatCurrency(totalCost)}
            </p>
          </div>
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
