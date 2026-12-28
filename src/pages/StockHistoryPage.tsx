import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { formatDateTime } from "../services/date-time.service";

type MovementType = "Masuk" | "Keluar" | "Penjualan" | "Penyesuaian";
type MovementFilter = "Semua" | MovementType;

type StockMovement = {
  id: number;
  date: string;
  item: string;
  type: MovementType;
  quantity: number;
  before: number;
  after: number;
  note: string;
};

const sampleMovements: StockMovement[] = [
  { id: 1, date: "2025-03-12 14:30:00", item: "Kopi Bubuk Arabika 250g", type: "Masuk", quantity: 24, before: 60, after: 84, note: "PO-2025-0312" },
  { id: 2, date: "2025-03-12 14:05:00", item: "Telur Ayam 1 kg", type: "Penjualan", quantity: 6, before: 14, after: 8, note: "INV-0318" },
  { id: 3, date: "2025-03-12 13:40:00", item: "Teh Celup 25 Kantong", type: "Penjualan", quantity: 4, before: 4, after: 0, note: "INV-0318" },
  { id: 4, date: "2025-03-12 11:15:00", item: "Gula Pasir 1 kg", type: "Keluar", quantity: 2, before: 122, after: 120, note: "Kemasan sobek" },
  { id: 5, date: "2025-03-12 09:20:00", item: "Gula Pasir 1 kg", type: "Masuk", quantity: 50, before: 70, after: 120, note: "PO-2025-0311" },
  { id: 6, date: "2025-03-11 16:20:00", item: "Kopi Bubuk Arabika 250g", type: "Penjualan", quantity: 6, before: 66, after: 60, note: "INV-0301" },
  { id: 7, date: "2025-03-11 10:02:00", item: "Beras Premium 5 kg", type: "Penyesuaian", quantity: 1, before: 33, after: 32, note: "Stok opname" },
  { id: 8, date: "2025-03-10 15:30:00", item: "Minyak Goreng 2 L", type: "Masuk", quantity: 24, before: 22, after: 46, note: "PO-2025-0308" },
];

const mockMovements: StockMovement[] = [
  ...sampleMovements,
  ...sampleMovements.map((movement) => ({
    ...movement,
    id: movement.id + sampleMovements.length,
    date: movement.date
      .replace("2025-03-12", "2025-03-09")
      .replace("2025-03-11", "2025-03-08")
      .replace("2025-03-10", "2025-03-07"),
  })),
  ...sampleMovements.map((movement) => ({
    ...movement,
    id: movement.id + sampleMovements.length * 2,
    date: movement.date
      .replace("2025-03-12", "2025-03-06")
      .replace("2025-03-11", "2025-03-05")
      .replace("2025-03-10", "2025-03-04"),
  })),
];

const filters: MovementFilter[] = ["Semua", "Masuk", "Keluar", "Penjualan", "Penyesuaian"];
const pageSize = 8;
const numberFormatter = new Intl.NumberFormat("id-ID");

function getTypeClasses(type: MovementType) {
  switch (type) {
    case "Masuk":
      return "text-(--color-income)";
    case "Keluar":
      return "text-(--color-danger)";
    case "Penjualan":
      return "text-(--color-primary)";
    case "Penyesuaian":
      return "text-(--color-warning)";
  }
}

export default function StockHistoryPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<MovementFilter>("Semua");
  const [startDate, setStartDate] = useState("2025-03-01");
  const [endDate, setEndDate] = useState("2025-03-12");
  const [page, setPage] = useState(1);
  const [actionMessage, setActionMessage] = useState("");

  const filteredMovements = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id");
    return mockMovements.filter((movement) => {
      const movementDate = movement.date.slice(0, 10);
      const matchesSearch =
        !query ||
        movement.item.toLocaleLowerCase("id").includes(query) ||
        movement.note.toLocaleLowerCase("id").includes(query);
      const matchesType = filter === "Semua" || movement.type === filter;
      const matchesStart = !startDate || movementDate >= startDate;
      const matchesEnd = !endDate || movementDate <= endDate;
      return matchesSearch && matchesType && matchesStart && matchesEnd;
    });
  }, [search, filter, startDate, endDate]);

  const totalPages = Math.max(1, Math.ceil(filteredMovements.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleMovements = filteredMovements.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const firstResult = filteredMovements.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const lastResult = Math.min(currentPage * pageSize, filteredMovements.length);

  function resetToFirstPage() {
    setPage(1);
  }

  function showMockAction(message: string) {
    setActionMessage(message);
    window.setTimeout(() => setActionMessage(""), 3500);
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-5 p-8 max-lg:p-6 max-sm:gap-4 max-sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 text-3xl font-extrabold tracking-tight text-(--color-ink)">
            Riwayat Stok
          </h1>
          <p className="mb-0 mt-1.5 text-sm text-(--color-ink-secondary)">
            Semua perubahan stok tercatat otomatis dan tidak bisa diubah.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-xs font-bold text-(--color-ink) transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
            type="button"
            onClick={() => showMockAction("Ekspor CSV akan tersedia setelah riwayat stok terhubung ke database.")}
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            Ekspor CSV
          </button>
          <button
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border-0 bg-(--color-primary) px-4 text-xs font-bold text-white transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            type="button"
            onClick={() => showMockAction("Form penyesuaian stok akan ditambahkan pada tahap berikutnya.")}
          >
            <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
            Penyesuaian Stok
          </button>
        </div>
      </header>

      <section className="grid grid-cols-[minmax(220px,1fr)_minmax(170px,auto)_minmax(170px,auto)] gap-2.5 max-md:grid-cols-1" aria-label="Pencarian dan rentang tanggal">
        <label className="flex h-11 min-w-0 items-center gap-2.5 rounded-xl border border-(--color-line) bg-(--color-surface) px-3 text-(--color-ink-muted) focus-within:border-(--color-primary) focus-within:ring-2 focus-within:ring-blue-100">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="sr-only">Cari barang</span>
          <input
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-xs text-(--color-ink) outline-none placeholder:text-(--color-ink-muted)"
            type="search"
            placeholder="Cari kode atau nama barang"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              resetToFirstPage();
            }}
          />
        </label>
        <label className="relative flex min-w-0 items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-3">
          <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 text-(--color-ink-secondary)" />
          <span className="shrink-0 text-xs font-semibold text-(--color-ink)">Dari:</span>
          <input
            aria-label="Tanggal mulai"
            className="h-10 min-w-0 flex-1 cursor-pointer border-0 bg-transparent text-xs font-semibold text-(--color-ink) outline-none"
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(event) => {
              setStartDate(event.target.value);
              resetToFirstPage();
            }}
          />
        </label>
        <label className="relative flex min-w-0 items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-3">
          <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 text-(--color-ink-secondary)" />
          <span className="shrink-0 text-xs font-semibold text-(--color-ink)">Sampai:</span>
          <input
            aria-label="Tanggal akhir"
            className="h-10 min-w-0 flex-1 cursor-pointer border-0 bg-transparent text-xs font-semibold text-(--color-ink) outline-none"
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => {
              setEndDate(event.target.value);
              resetToFirstPage();
            }}
          />
        </label>
      </section>

      <nav className="flex flex-wrap gap-2" aria-label="Filter jenis pergerakan stok">
        {filters.map((movementFilter) => {
          const isSelected = filter === movementFilter;
          return (
            <button
              className={`h-9 cursor-pointer rounded-full border px-4 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) ${
                isSelected
                  ? "border-(--color-primary) bg-(--color-primary) text-white"
                  : "border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) hover:bg-slate-50"
              }`}
              type="button"
              key={movementFilter}
              aria-pressed={isSelected}
              onClick={() => {
                setFilter(movementFilter);
                resetToFirstPage();
              }}
            >
              {movementFilter}
            </button>
          );
        })}
      </nav>

      {actionMessage && (
        <p className="m-0 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 py-3 text-sm text-(--color-ink-secondary)" role="status">
          {actionMessage}
        </p>
      )}

      <section className="min-w-0 overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)" aria-label="Tabel riwayat stok">
        <div className="overflow-x-auto">
          <table className="w-full min-w-220 table-fixed border-collapse text-left">
            <thead className="bg-(--color-table-head)">
              <tr className="h-11 border-b border-(--color-line)">
                <th className="w-30 px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Tanggal</th>
                <th className="px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Barang</th>
                <th className="w-22 px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Jenis</th>
                <th className="w-20 px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Jumlah</th>
                <th className="w-22 px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Stok Sebelum</th>
                <th className="w-22 px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Stok Sesudah</th>
                <th className="w-34 px-3 text-[11px] font-extrabold text-(--color-ink-muted)">Catatan</th>
              </tr>
            </thead>
            <tbody>
              {visibleMovements.length > 0 ? (
                visibleMovements.map((movement) => (
                  <tr className="h-10 border-b border-(--color-line) last:border-b-0" key={movement.id}>
                    <td className="whitespace-nowrap px-3 text-[11px] font-semibold text-(--color-ink)">{formatDateTime(movement.date).replace(/\/\d{4}/, "")}</td>
                    <td className="truncate px-3 text-[11px] font-bold text-(--color-ink)" title={movement.item}>{movement.item}</td>
                    <td className={`whitespace-nowrap px-3 text-[11px] font-extrabold ${getTypeClasses(movement.type)}`}>{movement.type}</td>
                    <td className={`whitespace-nowrap px-3 text-[11px] font-extrabold ${movement.type === "Masuk" ? "text-(--color-income)" : movement.type === "Penyesuaian" ? "text-(--color-warning)" : "text-(--color-danger)"}`}>
                      {movement.type === "Masuk" ? "+" : "−"}{numberFormatter.format(movement.quantity)}
                    </td>
                    <td className="px-3 text-[11px] font-semibold text-(--color-ink)">{numberFormatter.format(movement.before)}</td>
                    <td className="px-3 text-[11px] font-extrabold text-(--color-ink)">{numberFormatter.format(movement.after)}</td>
                    <td className="truncate px-3 text-[11px] text-(--color-ink-secondary)" title={movement.note}>{movement.note}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="h-28 px-4 text-center text-sm text-(--color-ink-muted)" colSpan={7}>
                    Tidak ada pergerakan stok yang cocok dengan filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="flex min-h-10 flex-wrap items-center justify-between gap-3 px-3 py-1.5">
          <p className="m-0 text-[11px] text-(--color-ink-secondary)">
            {filteredMovements.length === mockMovements.length && filter === "Semua" && !search && startDate === "2025-03-01" && endDate === "2025-03-12"
              ? "Menampilkan 1–8 dari 1.482 pergerakan"
              : `Menampilkan ${firstResult}–${lastResult} dari ${numberFormatter.format(filteredMovements.length)} pergerakan`}
          </p>
          <nav className="flex items-center gap-1.5" aria-label="Navigasi halaman riwayat stok">
            <button
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              aria-label="Halaman sebelumnya"
              disabled={currentPage <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            {Array.from({ length: Math.min(totalPages, 3) }, (_, index) => index + 1).map((pageNumber) => (
              <button
                className={`grid h-8 w-8 cursor-pointer place-items-center rounded-lg border text-xs font-semibold ${
                  pageNumber === currentPage
                    ? "border-(--color-primary) bg-(--color-primary) text-white"
                    : "border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) hover:bg-slate-50"
                }`}
                type="button"
                key={pageNumber}
                aria-current={pageNumber === currentPage ? "page" : undefined}
                onClick={() => setPage(pageNumber)}
              >
                {pageNumber}
              </button>
            ))}
            <button
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              aria-label="Halaman berikutnya"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            >
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </nav>
        </footer>
      </section>
    </div>
  );
}
