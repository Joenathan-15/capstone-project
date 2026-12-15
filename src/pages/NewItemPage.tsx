import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, Info } from "lucide-react";
import { getDatabase } from "../lib/database";

type FormValues = {
  code: string;
  name: string;
  category: string;
  unit: string;
  costPrice: string;
  sellPrice: string;
  stockQty: string;
  minStockThreshold: string;
  description: string;
};

type NewItemPageProps = {
  itemId?: number;
  onCancel: () => void;
  onSaved: () => void;
};

type EditableItem = {
  code: string;
  name: string;
  category: string;
  unit: string;
  costPrice: number | string;
  sellPrice: number | string;
  stockQty: number | string;
  minStockThreshold: number | string;
  description: string;
};

const initialValues: FormValues = {
  code: "",
  name: "",
  category: "",
  unit: "",
  costPrice: "",
  sellPrice: "",
  stockQty: "0",
  minStockThreshold: "20",
  description: "",
};

const inputBaseClasses =
  "h-13 w-full rounded-[10px] border border-(--color-line) bg-(--color-surface) px-3.5 text-sm text-(--color-ink) outline-none transition focus:border-(--color-primary) focus:ring-2 focus:ring-blue-100";

function FormField({
  id,
  label,
  required = false,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label
        className="w-fit text-sm font-bold text-(--color-ink-secondary)"
        htmlFor={id}
      >
        {label}
        {required && <span className="ml-1 text-(--color-danger)">*</span>}
      </label>
      {children}
      {error && (
        <p className="m-0 text-xs font-semibold text-(--color-danger)" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function SelectField({
  id,
  value,
  options,
  placeholder,
  onChange,
}: {
  id: string;
  value: string;
  options: string[];
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative">
      <select
        className={`${inputBaseClasses} cursor-pointer appearance-none pr-10`}
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-(--color-ink-secondary)"
      />
    </div>
  );
}

export default function NewItemPage({ itemId, onCancel, onSaved }: NewItemPageProps) {
  const [values, setValues] = useState(initialValues);
  const [codeError, setCodeError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingItem, setLoadingItem] = useState(itemId !== undefined);
  const [itemLoadError, setItemLoadError] = useState("");
  const isEditing = itemId !== undefined;

  useEffect(() => {
    if (itemId === undefined) return;

    let isMounted = true;

    async function loadItem() {
      try {
        const database = await getDatabase();
        const rows = await database.select<EditableItem[]>(
          "SELECT code, name, category, unit, costPrice, sellPrice, stockQty, minStockThreshold, description FROM items WHERE id = $1 AND isDeleted = 0 LIMIT 1",
          [itemId],
        );

        if (!isMounted) return;
        const item = rows[0];
        if (!item) {
          setItemLoadError("Barang tidak ditemukan. Kembali ke daftar barang dan coba lagi.");
          return;
        }

        setValues({
          code: item.code,
          name: item.name,
          category: item.category,
          unit: item.unit,
          costPrice: String(item.costPrice),
          sellPrice: String(item.sellPrice),
          stockQty: String(item.stockQty),
          minStockThreshold: String(item.minStockThreshold),
          description: item.description,
        });
      } catch (error) {
        console.error("Failed to load inventory item for editing:", error);
        if (isMounted) {
          setItemLoadError("Gagal memuat data barang. Periksa database, lalu coba lagi.");
        }
      } finally {
        if (isMounted) setLoadingItem(false);
      }
    }

    void loadItem();

    return () => {
      isMounted = false;
    };
  }, [itemId]);

  function updateField<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    if (field === "code") setCodeError("");
    setFormError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loadingItem || itemLoadError) return;
    setSaving(true);
    setCodeError("");
    setFormError("");

    const code = values.code.trim().toUpperCase();
    const name = values.name.trim();
    const costPrice = Number(values.costPrice);
    const sellPrice = Number(values.sellPrice);
    const stockQty = Number(values.stockQty);
    const minStockThreshold = Number(values.minStockThreshold);

    try {
      const database = await getDatabase();
      const duplicate = await database.select<{ id: number }[]>(
        isEditing
          ? "SELECT id FROM items WHERE code = $1 AND id != $2 LIMIT 1"
          : "SELECT id FROM items WHERE code = $1 LIMIT 1",
        isEditing ? [code, itemId] : [code],
      );

      if (duplicate.length > 0) {
        setCodeError("Kode ini sudah dipakai. Coba gunakan kode unik seperti ATK-002 atau FC-001.");
        return;
      }

      if (isEditing) {
        const result = await database.execute(
          "UPDATE items SET code = $1, name = $2, category = $3, unit = $4, costPrice = $5, sellPrice = $6, minStockThreshold = $7, description = $8, updatedAt = CURRENT_TIMESTAMP WHERE id = $9 AND isDeleted = 0",
          [
            code,
            name,
            values.category,
            values.unit,
            costPrice,
            sellPrice,
            minStockThreshold,
            values.description.trim(),
            itemId,
          ],
        );

        if (result.rowsAffected === 0) {
          setFormError("Data barang tidak ditemukan atau tidak berhasil diperbarui.");
          return;
        }
      } else {
        await database.execute(
          "INSERT INTO items (code, name, category, unit, costPrice, sellPrice, stockQty, minStockThreshold, description) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
          [
            code,
            name,
            values.category,
            values.unit,
            costPrice,
            sellPrice,
            stockQty,
            minStockThreshold,
            values.description.trim(),
          ],
        );
      }

      onSaved();
    } catch (error) {
      console.error("Failed to save inventory item:", error);
      const detail = error instanceof Error ? error.message : String(error);
      const message = detail.toLowerCase();

      if (message.includes("unique") && message.includes("code")) {
        setCodeError("Kode ini sudah dipakai. Coba gunakan kode unik seperti ATK-002 atau FC-001.");
      } else if (
        message.includes("no such column") &&
        (message.includes("unit") || message.includes("description"))
      ) {
        setFormError(
          "Database belum menjalankan migrasi versi 2. Tutup lalu jalankan ulang aplikasi terbaru agar kolom Satuan dan Deskripsi ditambahkan.",
        );
      } else if (message.includes("no such table")) {
        setFormError(
          "Tabel barang belum tersedia. Tutup lalu buka ulang aplikasi terbaru agar migrasi database dijalankan.",
        );
      } else {
        setFormError(
          detail
            ? `Barang belum berhasil disimpan. Detail: ${detail}`
            : "Barang belum berhasil disimpan. Periksa data dan coba lagi.",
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
            {isEditing ? "Edit Data Barang" : "Tambah Barang Baru"}
          </h1>
          <p className="mb-0 mt-1.5 text-base text-(--color-ink-secondary)">
            {isEditing
              ? "Perbarui informasi barang. Kolom dengan tanda * wajib diisi."
              : "Isi data barang. Kolom dengan tanda * wajib diisi."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <button
            className="h-13 cursor-pointer rounded-xl border border-(--color-line) bg-(--color-surface) px-5 text-sm font-bold text-(--color-ink) transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
            type="button"
            onClick={onCancel}
            disabled={saving}
          >
            Batal
          </button>
          <button
            className="h-13 cursor-pointer rounded-xl border-0 bg-(--color-primary) px-5 text-sm font-bold text-white transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            type="submit"
            form="new-item-form"
            disabled={saving || loadingItem || Boolean(itemLoadError)}
          >
            {saving
              ? "Menyimpan..."
              : isEditing
                ? "Simpan Perubahan"
                : "Simpan Barang"}
          </button>
        </div>
      </header>

      <form id="new-item-form" onSubmit={handleSubmit}>
        <section className="flex flex-col gap-4 rounded-2xl border border-(--color-line) bg-(--color-surface) p-6 max-sm:p-4">
          <h2 className="m-0 text-lg font-extrabold text-(--color-ink)">
            Informasi Barang
          </h2>

          <div className="grid grid-cols-1 gap-x-5 gap-y-4 xl:grid-cols-2">
            <FormField id="item-code" label="Kode Barang" required error={codeError}>
              <input
                className={`${inputBaseClasses} ${
                  codeError
                    ? "border-2 border-(--color-danger) bg-(--color-danger-soft)"
                    : ""
                }`}
                id="item-code"
                type="text"
                value={values.code}
                onChange={(event) =>
                  updateField("code", event.target.value.toUpperCase())
                }
                placeholder="Contoh: ATK-001 atau FC-001"
                maxLength={32}
                autoComplete="off"
                aria-invalid={Boolean(codeError)}
                required
              />
            </FormField>

            <FormField id="item-name" label="Nama Barang" required>
              <input
                className={inputBaseClasses}
                id="item-name"
                type="text"
                value={values.name}
                onChange={(event) => updateField("name", event.target.value)}
                placeholder="Contoh: Kertas HVS A4 70 gsm"
                maxLength={160}
                required
              />
            </FormField>

            <FormField id="item-category" label="Kategori" required>
              <SelectField
                id="item-category"
                value={values.category}
                placeholder="Pilih kategori"
                options={Array.from(new Set([
                  "ATK",
                  "Fotocopy",
                  "Tinta & Toner",
                  "Perlengkapan Kantor",
                  "Lainnya",
                  ...(values.category ? [values.category] : []),
                ]))}
                onChange={(value) => updateField("category", value)}
              />
            </FormField>

            <FormField id="item-unit" label="Satuan" required>
              <SelectField
                id="item-unit"
                value={values.unit}
                placeholder="Pilih satuan"
                options={Array.from(new Set([
                  "pcs",
                  "pack",
                  "box",
                  "rim",
                  "lembar",
                  "set",
                  "roll",
                  "botol",
                  "Lainnya",
                  ...(values.unit ? [values.unit] : []),
                ]))}
                onChange={(value) => updateField("unit", value)}
              />
            </FormField>

            <FormField id="item-cost-price" label="Harga Beli (Rp)" required>
              <input
                className={inputBaseClasses}
                id="item-cost-price"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={values.costPrice}
                onChange={(event) => updateField("costPrice", event.target.value)}
                placeholder="0"
                required
              />
            </FormField>

            <FormField id="item-sell-price" label="Harga Jual (Rp)" required>
              <input
                className={inputBaseClasses}
                id="item-sell-price"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={values.sellPrice}
                onChange={(event) => updateField("sellPrice", event.target.value)}
                placeholder="0"
                required
              />
            </FormField>

            <FormField
              id="item-initial-stock"
              label={isEditing ? "Stok Saat Ini" : "Stok Awal"}
              required
            >
              <input
                className={`${inputBaseClasses} ${isEditing ? "cursor-not-allowed bg-slate-50" : ""}`}
                id="item-initial-stock"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={values.stockQty}
                onChange={(event) => updateField("stockQty", event.target.value)}
                readOnly={isEditing}
                required
              />
            </FormField>

            <FormField id="item-min-stock" label="Stok Minimum" required>
              <input
                className={inputBaseClasses}
                id="item-min-stock"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={values.minStockThreshold}
                onChange={(event) =>
                  updateField("minStockThreshold", event.target.value)
                }
                required
              />
            </FormField>
          </div>

          <FormField id="item-description" label="Deskripsi">
            <textarea
              className="min-h-24 w-full resize-y rounded-[10px] border border-(--color-line) bg-(--color-surface) px-3.5 py-3 text-sm text-(--color-ink) outline-none transition placeholder:text-(--color-ink-muted) focus:border-(--color-primary) focus:ring-2 focus:ring-blue-100"
              id="item-description"
              value={values.description}
              onChange={(event) => updateField("description", event.target.value)}
              placeholder="Tambahkan deskripsi barang (opsional)"
              rows={3}
              maxLength={500}
            />
          </FormField>

          {loadingItem && (
            <p className="m-0 text-sm font-semibold text-(--color-ink-muted)" role="status">
              Memuat data barang...
            </p>
          )}
          {itemLoadError && (
            <p
              className="m-0 rounded-lg bg-(--color-danger-soft) px-4 py-3 text-sm font-semibold text-(--color-danger)"
              role="alert"
            >
              {itemLoadError}
            </p>
          )}
          {formError && (
            <p
              className="m-0 rounded-lg bg-(--color-danger-soft) px-4 py-3 text-sm font-semibold text-(--color-danger)"
              role="alert"
            >
              {formError}
            </p>
          )}
        </section>
      </form>

      <aside className="flex items-center gap-3 rounded-xl bg-blue-50 px-4 py-3.5 text-sm font-semibold leading-6 text-(--color-primary)">
        <Info aria-hidden="true" className="h-5.5 w-5.5 shrink-0" />
        <p className="m-0">
          {isEditing
            ? "Saat mengubah barang, stok tidak bisa diubah di sini. Gunakan menu Stok Masuk atau Stok Keluar agar riwayat stok tetap lengkap."
            : "Stok awal diisi saat barang dibuat. Untuk perubahan stok berikutnya, gunakan menu Stok Masuk atau Stok Keluar agar riwayat stok tetap lengkap."}
        </p>
      </aside>
    </div>
  );
}
