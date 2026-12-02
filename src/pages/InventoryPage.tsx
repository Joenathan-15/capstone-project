import { useState } from "react";
import { ChevronDown, Plus, Search } from "lucide-react";

type StockStatus = "normal" | "low" | "out";

type Product = {
  code: string;
  name: string;
  category: string;
  unit: string;
  price: string;
  stock: number;
  status: StockStatus;
};

const products: Product[] = [
  {
    code: "BRG-001",
    name: "Kopi Bubuk Arabika 250g",
    category: "Minuman",
    unit: "pcs",
    price: "Rp 42.000",
    stock: 84,
    status: "normal",
  },
  {
    code: "BRG-002",
    name: "Gula Pasir 1 kg",
    category: "Sembako",
    unit: "kg",
    price: "Rp 16.500",
    stock: 120,
    status: "normal",
  },
  {
    code: "BRG-003",
    name: "Minyak Goreng 2 L",
    category: "Sembako",
    unit: "botol",
    price: "Rp 36.000",
    stock: 46,
    status: "low",
  },
  {
    code: "BRG-004",
    name: "Beras Premium 5 kg",
    category: "Sembako",
    unit: "karung",
    price: "Rp 78.000",
    stock: 32,
    status: "normal",
  },
  {
    code: "BRG-005",
    name: "Telur Ayam 1 kg",
    category: "Sembako",
    unit: "kg",
    price: "Rp 29.000",
    stock: 8,
    status: "low",
  },
  {
    code: "BRG-006",
    name: "Sabun Mandi Batang",
    category: "Kebersihan",
    unit: "pcs",
    price: "Rp 5.500",
    stock: 210,
    status: "normal",
  },
  {
    code: "BRG-007",
    name: "Teh Celup 25 Kantong",
    category: "Minuman",
    unit: "box",
    price: "Rp 12.000",
    stock: 0,
    status: "out",
  },
  {
    code: "BRG-008",
    name: "Mie Instan Goreng",
    category: "Makanan",
    unit: "pcs",
    price: "Rp 3.500",
    stock: 340,
    status: "normal",
  },
];

const categories = ["Semua Kategori", "Minuman", "Sembako", "Kebersihan", "Makanan"];

const stockFilters = [
  { label: "Semua Stok", value: "all" },
  { label: "Stok Tersedia", value: "normal" },
  { label: "Stok Menipis", value: "low" },
  { label: "Stok Habis", value: "out" },
];

function StockBadge({ status }: { status: StockStatus }) {
  if (status === "normal") return null;

  const isOut = status === "out";

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        isOut
          ? "bg-(--color-danger-soft) text-(--color-danger)"
          : "bg-(--color-warning-soft) text-(--color-warning)"
      }`}
    >
      {isOut ? "Habis" : "Menipis"}
    </span>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="relative flex h-13 min-w-42.5 items-center rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-sm font-semibold text-(--color-ink)">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        className="h-full w-full cursor-pointer appearance-none border-0 bg-transparent pr-7 outline-none"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-4 h-4.5 w-4.5 text-(--color-ink-secondary)"
      />
    </label>
  );
}

export default function InventoryPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua Kategori");
  const [stockFilter, setStockFilter] = useState("all");

  const filteredProducts = products.filter((product) => {
    const query = search.trim().toLocaleLowerCase();
    const matchesSearch =
      !query ||
      product.code.toLocaleLowerCase().includes(query) ||
      product.name.toLocaleLowerCase().includes(query);
    const matchesCategory =
      category === "Semua Kategori" || product.category === category;
    const matchesStock = stockFilter === "all" || product.status === stockFilter;

    return matchesSearch && matchesCategory && matchesStock;
  });
  const hasActiveFilters =
    Boolean(search.trim()) ||
    category !== "Semua Kategori" ||
    stockFilter !== "all";
  const filteredRange =
    filteredProducts.length > 0 ? `1–${filteredProducts.length}` : "0";
  const resultSummary = hasActiveFilters
    ? `Menampilkan ${filteredRange} dari ${filteredProducts.length} barang`
    : "Menampilkan 1–8 dari 128 barang";

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-5 p-8 max-lg:p-6 max-sm:gap-4 max-sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-6">
        <div className="min-w-0">
          <h1 className="m-0 text-3xl font-extrabold tracking-tight text-(--color-ink)">
            Daftar Barang
          </h1>
          <p className="mb-0 mt-1.5 text-base text-(--color-ink-secondary)">
            128 barang terdaftar · 3.420 unit stok
          </p>
        </div>
        <button
          className="inline-flex h-13 shrink-0 cursor-pointer items-center gap-2 rounded-xl border-0 bg-(--color-primary) px-5 text-sm font-bold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          type="button"
        >
          <Plus aria-hidden="true" className="h-5 w-5" />
          Tambah Barang
        </button>
      </header>

      <section
        className="flex flex-wrap items-center gap-3"
        aria-label="Pencarian dan filter barang"
      >
        <label className="flex h-13 min-w-55 flex-1 items-center gap-2.5 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-(--color-ink-muted) focus-within:border-(--color-primary) focus-within:ring-2 focus-within:ring-blue-100">
          <Search aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span className="sr-only">Cari barang</span>
          <input
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-sm text-(--color-ink) outline-none placeholder:text-(--color-ink-muted)"
            type="search"
            placeholder="Cari kode atau nama barang"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <FilterSelect
          label="Filter kategori"
          value={category}
          options={categories.map((label) => ({ label, value: label }))}
          onChange={setCategory}
        />
        <FilterSelect
          label="Filter stok"
          value={stockFilter}
          options={stockFilters}
          onChange={setStockFilter}
        />
      </section>

      <section
        className="min-w-0 overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)"
        aria-label="Daftar barang"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-260 table-fixed border-collapse text-left">
            <thead className="bg-(--color-table-head)">
              <tr className="h-13.5 border-b border-(--color-line)">
                <th className="w-30 px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Kode
                </th>
                <th className="px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Nama Barang
                </th>
                <th className="w-37.5 px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Kategori
                </th>
                <th className="w-22.5 px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Satuan
                </th>
                <th className="w-35 px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Harga Jual
                </th>
                <th className="w-35 px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Stok
                </th>
                <th className="w-32.5 px-5 text-sm font-extrabold text-(--color-ink-muted)">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product) => (
                <tr
                  className="h-15 border-b border-(--color-line) last:border-b-0"
                  key={product.code}
                >
                  <td className="whitespace-nowrap px-5 text-sm font-extrabold text-(--color-primary)">
                    {product.code}
                  </td>
                  <td className="truncate px-5 text-sm font-semibold text-(--color-ink)">
                    {product.name}
                  </td>
                  <td className="whitespace-nowrap px-5 text-sm font-semibold text-(--color-ink)">
                    {product.category}
                  </td>
                  <td className="whitespace-nowrap px-5 text-sm font-semibold text-(--color-ink)">
                    {product.unit}
                  </td>
                  <td className="whitespace-nowrap px-5 text-sm font-semibold text-(--color-ink)">
                    {product.price}
                  </td>
                  <td className="px-5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-bold ${
                          product.status === "out"
                            ? "text-(--color-danger)"
                            : "text-(--color-ink)"
                        }`}
                      >
                        {product.stock}
                      </span>
                      <StockBadge status={product.status} />
                    </div>
                  </td>
                  <td className="px-5">
                    <div className="flex items-center gap-2.5">
                      <button
                        className="cursor-pointer border-0 bg-transparent p-0 text-sm font-extrabold text-(--color-primary) hover:underline"
                        type="button"
                      >
                        Ubah
                      </button>
                      <button
                        className="cursor-pointer border-0 bg-transparent p-0 text-sm font-bold text-(--color-danger) hover:underline"
                        type="button"
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredProducts.length === 0 && (
                <tr>
                  <td
                    className="h-32 px-5 text-center text-sm text-(--color-ink-muted)"
                    colSpan={7}
                  >
                    Tidak ada barang yang cocok dengan pencarian atau filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3">
          <p className="m-0 text-sm text-(--color-ink-secondary)">
            {resultSummary}
          </p>
          <nav className="flex items-center gap-2" aria-label="Navigasi halaman">
            <button
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-[10px] border border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              aria-label="Halaman sebelumnya"
              disabled
            >
              ‹
            </button>
            <button
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-[10px] border-0 bg-(--color-primary) text-sm font-bold text-white"
              type="button"
              aria-current="page"
            >
              1
            </button>
            {[2, 3].map((page) => (
              <button
                className="grid h-10 w-10 cursor-pointer place-items-center rounded-[10px] border border-(--color-line) bg-(--color-surface) text-sm font-semibold text-(--color-ink-secondary) hover:bg-slate-50"
                type="button"
                key={page}
              >
                {page}
              </button>
            ))}
            <button
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-[10px] border border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary)"
              type="button"
              aria-label="Halaman berikutnya"
            >
              ›
            </button>
          </nav>
        </footer>
      </section>
    </div>
  );
}
