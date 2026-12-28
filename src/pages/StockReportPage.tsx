import { useMemo, useState } from "react";
import { CalendarDays, Download, Search } from "lucide-react";
import { formatCurrency } from "../services/currency.service";
import { formatShortDate } from "../services/date-time.service";

type Period = "Hari Ini" | "Minggu Ini" | "Bulan Ini" | "Rentang Khusus";

type StockSummaryRow = {
  code: string;
  name: string;
  openingStock: number;
  incoming: number;
  outgoing: number;
  sold: number;
  endingStock: number;
  belowMinimum?: boolean;
};

const periods: Period[] = ["Hari Ini", "Minggu Ini", "Bulan Ini", "Rentang Khusus"];
const numberFormatter = new Intl.NumberFormat("id-ID");
const mockRows: StockSummaryRow[] = [
  { code: "BRG-001", name: "Kopi Bubuk Arabika 250g", openingStock: 54, incoming: 72, outgoing: 26, sold: 16, endingStock: 84 },
  { code: "BRG-002", name: "Gula Pasir 1 kg", openingStock: 78, incoming: 50, outgoing: 2, sold: 30, endingStock: 96 },
  { code: "BRG-003", name: "Minyak Goreng 2 L", openingStock: 24, incoming: 24, outgoing: 0, sold: 2, endingStock: 46 },
  { code: "BRG-004", name: "Beras Premium 5 kg", openingStock: 32, incoming: 0, outgoing: 0, sold: 0, endingStock: 32 },
  { code: "BRG-005", name: "Telur Ayam 1 kg", openingStock: 10, incoming: 8, outgoing: 6, sold: 4, endingStock: 8, belowMinimum: true },
  { code: "BRG-006", name: "Sabun Mandi Batang", openingStock: 200, incoming: 24, outgoing: 0, sold: 14, endingStock: 8 },
  { code: "BRG-007", name: "Teh Celup 25 Kantong", openingStock: 6, incoming: 0, outgoing: 0, sold: 6, endingStock: 0, belowMinimum: true },
];

function getPeriodCaption(period: Period, customStart: string, customEnd: string) {
  if (period === "Hari Ini") return "Stok per barang untuk periode 12 Maret 2025.";
  if (period === "Minggu Ini") return "Stok per barang untuk periode 10–12 Maret 2025.";
  if (period === "Bulan Ini") return "Stok per barang untuk periode 01–12 Maret 2025.";
  if (!customStart || !customEnd) return "Pilih rentang tanggal untuk melihat rekap stok.";

  return `Stok per barang untuk periode ${formatShortDate(customStart)}–${formatShortDate(customEnd)}.`;
}

function SummaryCard({
  label,
  value,
  detail,
  valueClass = "text-(--color-ink)",
}: {
  label: string;
  value: string;
  detail: string;
  valueClass?: string;
}) {
  return (
    <article className="flex min-h-22 flex-col justify-between rounded-2xl border border-(--color-line) bg-(--color-surface) px-4 py-3.5">
      <h2 className="m-0 text-xs font-semibold text-(--color-ink-secondary)">{label}</h2>
      <p className={`m-0 text-xl font-extrabold leading-6 tracking-tight ${valueClass}`}>{value}</p>
      <p className="m-0 text-[11px] text-(--color-ink-muted)">{detail}</p>
    </article>
  );
}

export default function StockReportPage() {
  const [period, setPeriod] = useState<Period>("Bulan Ini");
  const [search, setSearch] = useState("");
  const [customStart, setCustomStart] = useState("2025-03-01");
  const [customEnd, setCustomEnd] = useState("2025-03-12");
  const [actionMessage, setActionMessage] = useState("");

  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id");
    if (!query) return mockRows;
    return mockRows.filter(
      (row) =>
        row.code.toLocaleLowerCase("id").includes(query) ||
        row.name.toLocaleLowerCase("id").includes(query),
    );
  }, [search]);

  function showExportNotice() {
    setActionMessage("Ekspor CSV akan dihubungkan setelah laporan menggunakan data database.");
    window.setTimeout(() => setActionMessage(""), 3500);
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-360 flex-col gap-4 p-8 max-lg:p-6 max-sm:gap-4 max-sm:p-4">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 text-3xl font-extrabold tracking-tight text-(--color-ink)">
            Rekap Stok
          </h1>
          <p className="mb-0 mt-1 text-sm text-(--color-ink-secondary)">
            {getPeriodCaption(period, customStart, customEnd)}
          </p>
        </div>
        <button
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 text-xs font-bold text-(--color-ink) transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
          type="button"
          onClick={showExportNotice}
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          Ekspor CSV
        </button>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-3" aria-label="Filter periode dan pencarian barang">
        <div className="flex flex-wrap gap-2">
          {periods.map((option) => {
            const selected = period === option;
            return (
              <button
                className={`h-9 cursor-pointer rounded-full border px-4 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) ${
                  selected
                    ? "border-(--color-primary) bg-(--color-primary) text-white"
                    : "border-(--color-line) bg-(--color-surface) text-(--color-ink-secondary) hover:bg-slate-50"
                }`}
                type="button"
                key={option}
                aria-pressed={selected}
                onClick={() => setPeriod(option)}
              >
                {option}
              </button>
            );
          })}
        </div>

        <label className="flex h-10 w-full max-w-60 min-w-48 items-center gap-2 rounded-full border border-(--color-line) bg-(--color-surface) px-3.5 text-(--color-ink-muted) focus-within:border-(--color-primary) focus-within:ring-2 focus-within:ring-blue-100">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="sr-only">Cari barang</span>
          <input
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-xs text-(--color-ink) outline-none placeholder:text-(--color-ink-muted)"
            type="search"
            placeholder="Cari barang"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </section>

      {period === "Rentang Khusus" && (
        <section className="flex flex-wrap items-center gap-2.5" aria-label="Rentang tanggal khusus">
          <label className="flex h-10 items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-3 text-xs font-semibold text-(--color-ink-secondary)">
            <CalendarDays aria-hidden="true" className="h-4 w-4" />
            Dari
            <input
              aria-label="Tanggal mulai"
              className="min-w-32 cursor-pointer border-0 bg-transparent text-xs font-semibold text-(--color-ink) outline-none"
              type="date"
              value={customStart}
              max={customEnd || undefined}
              onChange={(event) => setCustomStart(event.target.value)}
            />
          </label>
          <label className="flex h-10 items-center gap-2 rounded-xl border border-(--color-line) bg-(--color-surface) px-3 text-xs font-semibold text-(--color-ink-secondary)">
            <CalendarDays aria-hidden="true" className="h-4 w-4" />
            Sampai
            <input
              aria-label="Tanggal akhir"
              className="min-w-32 cursor-pointer border-0 bg-transparent text-xs font-semibold text-(--color-ink) outline-none"
              type="date"
              value={customEnd}
              min={customStart || undefined}
              onChange={(event) => setCustomEnd(event.target.value)}
            />
          </label>
        </section>
      )}

      <section className="grid grid-cols-4 gap-3 max-lg:grid-cols-2 max-sm:grid-cols-1" aria-label="Ringkasan stok">
        <SummaryCard label="Total Barang" value="128 jenis" detail="7 barang di bawah minimum" />
        <SummaryCard label="Total Unit" value="3.420 unit" detail="Seluruh stok saat ini" />
        <SummaryCard label="Nilai Stok" value={formatCurrency(68400000)} detail="Dihitung dari harga beli" />
        <SummaryCard label="Stok Habis" value="4 barang" detail="Perlu segera diisi" valueClass="text-(--color-danger)" />
      </section>

      {actionMessage && (
        <p className="m-0 rounded-xl border border-(--color-line) bg-(--color-surface) px-4 py-3 text-sm text-(--color-ink-secondary)" role="status">
          {actionMessage}
        </p>
      )}

      <section className="min-w-0 overflow-hidden rounded-2xl border border-(--color-line) bg-(--color-surface)" aria-label="Tabel rekap stok">
        <div className="overflow-x-auto">
          <table className="w-full min-w-225 table-fixed border-collapse text-left">
            <thead className="bg-(--color-table-head)">
              <tr className="h-10 border-b border-(--color-line)">
                <th className="w-25 px-3.5 text-[11px] font-extrabold text-(--color-ink-muted)">Kode</th>
                <th className="px-3.5 text-[11px] font-extrabold text-(--color-ink-muted)">Nama Barang</th>
                <th className="w-22 px-3.5 text-center text-[11px] font-extrabold text-(--color-ink-muted)">Stok Awal</th>
                <th className="w-20 px-3.5 text-center text-[11px] font-extrabold text-(--color-ink-muted)">Masuk</th>
                <th className="w-20 px-3.5 text-center text-[11px] font-extrabold text-(--color-ink-muted)">Keluar</th>
                <th className="w-20 px-3.5 text-center text-[11px] font-extrabold text-(--color-ink-muted)">Terjual</th>
                <th className="w-22 px-3.5 text-right text-[11px] font-extrabold text-(--color-ink-muted)">Stok Akhir</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length > 0 ? (
                filteredRows.map((row) => (
                  <tr
                    className={`h-10 border-b border-(--color-line) last:border-b-0 ${row.belowMinimum ? "bg-[#fbf0d9]" : "bg-(--color-surface)"}`}
                    key={row.code}
                  >
                    <td className="whitespace-nowrap px-3.5 text-xs font-semibold text-(--color-ink-secondary)">{row.code}</td>
                    <td className="truncate px-3.5 text-xs font-extrabold text-(--color-ink)" title={row.name}>{row.name}</td>
                    <td className="px-3.5 text-center text-xs font-semibold text-(--color-ink)">{numberFormatter.format(row.openingStock)}</td>
                    <td className="px-3.5 text-center text-xs font-bold text-(--color-income)">{numberFormatter.format(row.incoming)}</td>
                    <td className="px-3.5 text-center text-xs font-bold text-(--color-danger)">{numberFormatter.format(row.outgoing)}</td>
                    <td className="px-3.5 text-center text-xs font-semibold text-(--color-ink)">{numberFormatter.format(row.sold)}</td>
                    <td className={`px-3.5 text-right text-xs font-extrabold ${row.belowMinimum ? "text-(--color-danger)" : "text-(--color-ink)"}`}>
                      {numberFormatter.format(row.endingStock)}{row.belowMinimum && <span className="ml-1">!</span>}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="h-24 px-4 text-center text-sm text-(--color-ink-muted)" colSpan={7}>
                    Tidak ada barang yang cocok dengan pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="flex min-h-10 flex-wrap items-center justify-between gap-3 px-3.5 py-2">
          <p className="m-0 inline-flex items-center gap-2 text-[11px] text-(--color-ink-secondary)">
            <span aria-hidden="true" className="h-3 w-3 rounded border border-[#b7791f] bg-[#fbf0d9]" />
            Baris kuning: stok di bawah batas minimum
          </p>
          <p className="m-0 text-[11px] text-(--color-ink-secondary)">
            {search.trim()
              ? `Menampilkan ${filteredRows.length > 0 ? `1–${filteredRows.length}` : "0"} dari ${numberFormatter.format(filteredRows.length)} barang ditemukan`
              : "Menampilkan 1–7 dari 128 barang"}
          </p>
        </footer>
      </section>
    </div>
  );
}
