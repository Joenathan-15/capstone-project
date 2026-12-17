import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { AlertTriangle, ArrowRight, PackageCheck } from "lucide-react";
import { getDatabase } from "../lib/database";

type LowStockItem = {
  id: number;
  code: string;
  name: string;
  unit: string;
  stockQty: number;
  minStockThreshold: number;
};

type DashboardPageProps = {
  onNavigate: (path: string) => void;
};

const numberFormatter = new Intl.NumberFormat("id-ID");

export default function DashboardPage({ onNavigate }: DashboardPageProps) {
  const [items, setItems] = useState<LowStockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadLowStockItems() {
      if (!isTauri()) {
        setError("Peringatan stok hanya tersedia di aplikasi desktop.");
        setLoading(false);
        return;
      }

      try {
        const retryDelays = [250, 750];
        let lastError: unknown;

        for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
          if (!isMounted) return;

          try {
            const database = await getDatabase();
            const rows = await database.select<LowStockItem[]>(
              "SELECT id, code, name, unit, stockQty, minStockThreshold FROM items WHERE isDeleted = 0 AND minStockThreshold > 0 AND stockQty <= minStockThreshold ORDER BY CASE WHEN stockQty = 0 THEN 0 ELSE 1 END, stockQty ASC, name COLLATE NOCASE",
            );
            if (isMounted) setItems(rows);
            return;
          } catch (loadError) {
            lastError = loadError;
            if (attempt < retryDelays.length) {
              await new Promise((resolve) =>
                window.setTimeout(resolve, retryDelays[attempt]),
              );
            }
          }
        }

        console.error("Failed to load low-stock items after retries:", lastError);
        if (isMounted) {
          setError("Peringatan stok gagal dimuat dari SQLite. Coba muat ulang aplikasi.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void loadLowStockItems();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-6 p-8 max-lg:p-6 max-sm:gap-4 max-sm:p-4">
      <header>
        <h1 className="m-0 text-3xl font-extrabold tracking-tight text-(--color-ink)">
          Beranda
        </h1>
        <p className="mb-0 mt-1.5 text-base text-(--color-ink-secondary)">
          Ringkasan kondisi stok barang toko.
        </p>
      </header>

      <section
        className="overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)"
        aria-labelledby="low-stock-title"
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-(--color-line) px-6 py-5 max-sm:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-(--color-warning-soft) text-(--color-warning)">
              <AlertTriangle aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <h2
                className="m-0 text-lg font-extrabold text-(--color-ink)"
                id="low-stock-title"
              >
                Peringatan Stok
              </h2>
              <p className="m-0 mt-0.5 text-sm text-(--color-ink-secondary)">
                {loading
                  ? "Memeriksa stok barang..."
                  : error
                    ? "Data peringatan tidak tersedia"
                    : `${items.length} barang perlu diperiksa`}
              </p>
            </div>
          </div>
          <button
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent px-3 text-sm font-bold text-(--color-primary) hover:bg-blue-50"
            type="button"
            onClick={() => onNavigate("/inventory")}
          >
            Lihat daftar barang
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <p className="m-0 px-6 py-10 text-center text-sm text-(--color-ink-muted)">
            Memuat peringatan stok...
          </p>
        ) : error ? (
          <p className="m-0 px-6 py-10 text-center text-sm font-medium text-(--color-danger)" role="alert">
            {error}
          </p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-green-50 text-green-700">
              <PackageCheck aria-hidden="true" className="h-6 w-6" />
            </span>
            <div>
              <h3 className="m-0 text-base font-bold text-(--color-ink)">
                Semua stok aman
              </h3>
              <p className="mb-0 mt-1 text-sm text-(--color-ink-secondary)">
                Belum ada barang yang mencapai batas stok minimumnya.
              </p>
            </div>
          </div>
        ) : (
          <ul className="m-0 divide-y divide-(--color-line) p-0">
            {items.map((item) => {
              const isOut = Number(item.stockQty) <= 0;

              return (
                <li
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 max-sm:px-4"
                  key={item.id}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="hidden rounded-md bg-blue-50 px-2 py-1 text-xs font-extrabold text-(--color-primary) sm:inline-flex">
                      {item.code}
                    </span>
                    <div className="min-w-0">
                      <p className="m-0 truncate text-sm font-bold text-(--color-ink)">
                        {item.name}
                      </p>
                      <p className="m-0 mt-0.5 text-xs text-(--color-ink-muted) sm:hidden">
                        {item.code}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-4">
                    <p className="m-0 text-sm font-semibold text-(--color-ink-secondary)">
                      <span className={isOut ? "text-(--color-danger)" : "text-(--color-warning)"}>
                        {numberFormatter.format(item.stockQty)} {item.unit}
                      </span>
                      <span className="mx-1 text-(--color-ink-muted)">/</span>
                      {numberFormatter.format(item.minStockThreshold)} {item.unit}
                    </p>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        isOut
                          ? "bg-(--color-danger-soft) text-(--color-danger)"
                          : "bg-(--color-warning-soft) text-(--color-warning)"
                      }`}
                    >
                      {isOut ? "Stok habis" : "Stok menipis"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
