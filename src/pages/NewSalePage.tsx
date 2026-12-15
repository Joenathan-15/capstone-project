import { useMemo, useState, type FormEvent } from "react";
import {
  Check,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";

type SaleProduct = {
  id: number;
  code: string;
  name: string;
  price: number;
  unit: string;
};

type CartItem = SaleProduct & { quantity: number };

type PaymentMethod = "Tunai" | "Transfer" | "QRIS" | "Lainnya";

const products: SaleProduct[] = [
  { id: 1, code: "ATK-001", name: "Kertas A4 80 gsm", price: 58_000, unit: "rim" },
  { id: 2, code: "ATK-002", name: "Pulpen Gel Hitam", price: 6_000, unit: "pcs" },
  { id: 3, code: "ATK-003", name: "Map Snelhecter", price: 2_500, unit: "pcs" },
  { id: 4, code: "ATK-004", name: "Buku Tulis 38 Lembar", price: 4_500, unit: "pcs" },
  { id: 5, code: "ATK-005", name: "Pensil 2B", price: 3_000, unit: "pcs" },
  { id: 6, code: "FC-001", name: "Fotokopi A4 Hitam Putih", price: 500, unit: "lembar" },
  { id: 7, code: "FC-002", name: "Fotokopi A4 Berwarna", price: 2_000, unit: "lembar" },
  { id: 8, code: "FC-003", name: "Cetak A4 Hitam Putih", price: 1_000, unit: "lembar" },
];

const initialCart: CartItem[] = [
  { ...products[0], quantity: 2 },
  { ...products[1], quantity: 3 },
  { ...products[2], quantity: 4 },
  { ...products[5], quantity: 20 },
];

const paymentMethods: PaymentMethod[] = ["Tunai", "Transfer", "QRIS", "Lainnya"];
const numberFormatter = new Intl.NumberFormat("id-ID");
const currencyFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});
const inputClasses =
  "h-11 w-full rounded-xl border border-(--color-line) bg-(--color-surface) px-3 text-sm text-(--color-ink) outline-none transition focus:border-(--color-primary) focus:ring-2 focus:ring-blue-100";

function formatCurrency(amount: number) {
  return `Rp ${currencyFormatter.format(amount)}`;
}

function formatDateTime(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function NewSalePage() {
  const [cart, setCart] = useState(initialCart);
  const [search, setSearch] = useState("");
  const [discount, setDiscount] = useState("0");
  const [paid, setPaid] = useState("200000");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Tunai");
  const [notice, setNotice] = useState("");

  const matches = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return [];
    return products
      .filter(
        (product) =>
          product.code.toLocaleLowerCase().includes(query) ||
          product.name.toLocaleLowerCase().includes(query),
      )
      .slice(0, 5);
  }, [search]);

  const subtotal = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );
  const discountAmount = Math.min(
    subtotal,
    Math.max(0, Number(discount.replace(/[^\d]/g, "")) || 0),
  );
  const total = subtotal - discountAmount;
  const paidAmount = Math.max(0, Number(paid.replace(/[^\d]/g, "")) || 0);
  const change = Math.max(0, paidAmount - total);
  const itemCount = cart.reduce((count, item) => count + item.quantity, 0);

  function addProduct(product: SaleProduct) {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        return current.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...current, { ...product, quantity: 1 }];
    });
    setSearch("");
    setNotice("");
  }

  function updateQuantity(productId: number, delta: number) {
    setCart((current) =>
      current
        .map((item) =>
          item.id === productId
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (matches[0]) addProduct(matches[0]);
  }

  function showMockupNotice() {
    setNotice("Ini masih mockup. Penjualan belum disimpan ke database.");
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-5 p-6 max-lg:p-5 max-sm:gap-4 max-sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="m-0 text-2xl font-extrabold tracking-tight text-(--color-ink)">
            Penjualan Baru
          </h1>
          <p className="mb-0 mt-1 text-sm text-(--color-ink-secondary)">
            {formatDateTime(new Date())} · Kasir: Siti Rahayu
          </p>
        </div>
        <p className="m-0 text-xs font-semibold text-(--color-ink-muted) max-sm:hidden">
          Ketik kode barang atau cari layanan fotokopi
        </p>
      </header>

      <div className="grid min-w-0 flex-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="flex min-w-0 flex-col gap-4" aria-label="Keranjang penjualan">
          <form className="relative" onSubmit={submitSearch} role="search">
            <label className="sr-only" htmlFor="sale-product-search">
              Cari barang atau layanan
            </label>
            <div className="flex h-13 items-center gap-3 rounded-xl border-2 border-(--color-primary) bg-(--color-surface) px-4 focus-within:ring-2 focus-within:ring-blue-100">
              <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-(--color-ink-muted)" />
              <input
                className="h-full min-w-0 flex-1 border-0 bg-transparent text-sm text-(--color-ink) outline-none placeholder:text-(--color-ink-muted)"
                id="sale-product-search"
                type="search"
                autoComplete="off"
                placeholder="Cari barang atau scan barcode di sini..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <kbd className="hidden rounded-md bg-slate-100 px-2 py-1 text-[10px] font-semibold text-(--color-ink-muted) sm:inline">
                ENTER
              </kbd>
            </div>
            {matches.length > 0 && (
              <ul className="absolute inset-x-0 top-full z-10 m-0 mt-1 list-none overflow-hidden rounded-xl border border-(--color-line) bg-(--color-surface) p-1 shadow-lg">
                {matches.map((product) => (
                  <li key={product.id}>
                    <button
                      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border-0 bg-transparent px-3 py-2.5 text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-(--color-primary)"
                      type="button"
                      onClick={() => addProduct(product)}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-(--color-ink)">
                          {product.name}
                        </span>
                        <span className="text-xs text-(--color-ink-muted)">
                          {product.code} · per {product.unit}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-bold text-(--color-primary)">
                        {formatCurrency(product.price)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>

          <div className="min-w-0 overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)">
            <div className="flex min-h-13 items-center justify-between gap-3 border-b border-(--color-line) px-4 sm:px-5">
              <h2 className="m-0 flex items-center gap-2 text-sm font-extrabold text-(--color-ink)">
                <ShoppingCart aria-hidden="true" className="h-4 w-4 text-(--color-primary)" />
                Keranjang Belanja
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-(--color-primary)">
                  {numberFormatter.format(itemCount)}
                </span>
              </h2>
              <button
                className="cursor-pointer border-0 bg-transparent text-xs font-bold text-(--color-danger) hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                type="button"
                disabled={cart.length === 0}
                onClick={() => {
                  setCart([]);
                  setNotice("");
                }}
              >
                Kosongkan keranjang
              </button>
            </div>

            {cart.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-160 border-collapse text-left">
                  <thead className="bg-(--color-table-head)">
                    <tr className="h-10 border-b border-(--color-line)">
                      <th className="px-4 text-xs font-extrabold text-(--color-ink-muted) sm:px-5">Barang / Layanan</th>
                      <th className="whitespace-nowrap px-3 text-xs font-extrabold text-(--color-ink-muted)">Harga</th>
                      <th className="px-3 text-center text-xs font-extrabold text-(--color-ink-muted)">Jumlah</th>
                      <th className="whitespace-nowrap px-3 text-right text-xs font-extrabold text-(--color-ink-muted)">Subtotal</th>
                      <th className="w-12 px-3" aria-label="Aksi" />
                    </tr>
                  </thead>
                  <tbody>
                    {cart.map((item) => (
                      <tr className="h-14 border-b border-(--color-line) last:border-b-0" key={item.id}>
                        <td className="max-w-0 px-4 sm:px-5">
                          <p className="m-0 truncate text-sm font-bold text-(--color-ink)">{item.name}</p>
                          <p className="m-0 mt-0.5 text-[11px] text-(--color-ink-muted)">{item.code} · per {item.unit}</p>
                        </td>
                        <td className="whitespace-nowrap px-3 text-xs font-semibold text-(--color-ink-secondary)">
                          {formatCurrency(item.price)}
                        </td>
                        <td className="px-3">
                          <div className="mx-auto flex w-fit items-center overflow-hidden rounded-lg border border-(--color-line)">
                            <button
                              className="grid h-8 w-8 cursor-pointer place-items-center border-0 bg-slate-50 text-(--color-ink-secondary) hover:bg-slate-100"
                              type="button"
                              aria-label={`Kurangi ${item.name}`}
                              onClick={() => updateQuantity(item.id, -1)}
                            >
                              <Minus aria-hidden="true" className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-9 px-1 text-center text-xs font-bold text-(--color-ink)">{item.quantity}</span>
                            <button
                              className="grid h-8 w-8 cursor-pointer place-items-center border-0 bg-slate-50 text-(--color-ink-secondary) hover:bg-slate-100"
                              type="button"
                              aria-label={`Tambah ${item.name}`}
                              onClick={() => updateQuantity(item.id, 1)}
                            >
                              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 text-right text-xs font-extrabold text-(--color-ink)">
                          {formatCurrency(item.price * item.quantity)}
                        </td>
                        <td className="px-3">
                          <button
                            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-(--color-ink-muted) hover:bg-(--color-danger-soft) hover:text-(--color-danger)"
                            type="button"
                            aria-label={`Hapus ${item.name} dari keranjang`}
                            onClick={() => updateQuantity(item.id, -item.quantity)}
                          >
                            <X aria-hidden="true" className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid min-h-48 place-items-center px-5 py-8 text-center">
                <div>
                  <ShoppingCart aria-hidden="true" className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mb-0 mt-2 text-sm font-bold text-(--color-ink-secondary)">Keranjang masih kosong</p>
                  <p className="mb-0 mt-1 text-xs text-(--color-ink-muted)">Cari barang atau layanan untuk memulai transaksi.</p>
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-(--color-line) bg-slate-50/70 px-4 py-3 text-xs text-(--color-ink-secondary) sm:px-5">
              <span>Barang ATK dan layanan fotokopi</span>
              <span>{numberFormatter.format(cart.length)} jenis item</span>
            </div>
          </div>
        </section>

        <aside className="flex min-w-0 flex-col gap-3 rounded-2xl border border-(--color-line) bg-(--color-surface) p-5" aria-label="Ringkasan pembayaran">
          <h2 className="m-0 text-base font-extrabold text-(--color-ink)">Ringkasan Pembayaran</h2>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-(--color-ink-secondary)">Subtotal ({numberFormatter.format(itemCount)} barang)</span>
            <span className="shrink-0 font-bold text-(--color-ink)">{formatCurrency(subtotal)}</span>
          </div>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="text-(--color-ink-secondary)">Diskon</span>
            <span className="relative w-36">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-(--color-ink-muted)">Rp</span>
              <input
                className={`${inputClasses} h-10 pl-9 text-right text-xs font-bold`}
                aria-label="Diskon rupiah"
                inputMode="numeric"
                value={discount}
                onChange={(event) => setDiscount(event.target.value.replace(/[^\d]/g, ""))}
              />
            </span>
          </label>
          <div className="rounded-xl bg-blue-50 px-4 py-3">
            <p className="m-0 text-xs font-bold text-(--color-primary)">Total harus dibayar</p>
            <p className="m-0 mt-1 text-2xl font-extrabold tracking-tight text-(--color-primary)">{formatCurrency(total)}</p>
          </div>

          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-2 text-xs font-bold text-(--color-ink-secondary)">Metode pembayaran</legend>
            <div className="grid grid-cols-4 gap-1.5">
              {paymentMethods.map((method) => (
                <button
                  className={`h-9 cursor-pointer rounded-lg border text-[11px] font-bold transition ${paymentMethod === method ? "border-(--color-primary) bg-(--color-primary) text-white" : "border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) hover:bg-slate-50"}`}
                  type="button"
                  key={method}
                  aria-pressed={paymentMethod === method}
                  onClick={() => setPaymentMethod(method)}
                >
                  {method}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="flex flex-col gap-1.5 text-xs font-bold text-(--color-ink-secondary)">
            Uang dibayar
            <span className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-(--color-ink-muted)">Rp</span>
              <input
                className={`${inputClasses} pl-9 font-bold`}
                inputMode="numeric"
                aria-label="Jumlah uang dibayar dalam rupiah"
                value={paid}
                onChange={(event) => setPaid(event.target.value.replace(/[^\d]/g, ""))}
              />
            </span>
          </label>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-3">
            <span className="text-xs font-bold text-emerald-800">Kembalian</span>
            <span className="text-sm font-extrabold text-emerald-800">{formatCurrency(change)}</span>
          </div>

          {notice && (
            <p className="m-0 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-800" role="status">
              {notice}
            </p>
          )}

          <button
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border-0 bg-(--color-primary) px-4 text-sm font-bold text-white transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
            disabled={cart.length === 0}
            onClick={showMockupNotice}
          >
            <Check aria-hidden="true" className="h-4 w-4" />
            Simpan Penjualan
          </button>
          <button
            className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-xs font-bold text-(--color-ink) transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
            disabled={cart.length === 0}
            onClick={showMockupNotice}
          >
            <Printer aria-hidden="true" className="h-4 w-4" />
            Simpan &amp; Cetak Struk
          </button>
          <button
            className="mx-auto inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent px-2 py-1 text-xs font-semibold text-(--color-ink-muted) hover:text-(--color-ink)"
            type="button"
            onClick={() => {
              setCart(initialCart);
              setDiscount("0");
              setPaid("200000");
              setPaymentMethod("Tunai");
              setNotice("");
            }}
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
            Reset mockup
          </button>
        </aside>
      </div>
    </div>
  );
}
