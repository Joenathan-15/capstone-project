import { useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  ChartColumn,
  ChartPie,
  History,
  LayoutDashboard,
  Package,
  Receipt,
  Search,
  ShoppingCart,
  Wallet,
  type LucideIcon,
} from "lucide-react";

type NavigationItem = {
  label: string;
  icon: LucideIcon;
};

type NavigationGroup = {
  label: string;
  items: NavigationItem[];
};

const navigationGroups: NavigationGroup[] = [
  {
    label: "UTAMA",
    items: [
      { label: "Beranda", icon: LayoutDashboard },
      { label: "Daftar Barang", icon: Package },
      { label: "Stok Masuk", icon: ArrowDownToLine },
      { label: "Stok Keluar", icon: ArrowUpFromLine },
      { label: "Riwayat Stok", icon: History },
    ],
  },
  {
    label: "TRANSAKSI",
    items: [
      { label: "Penjualan Baru", icon: ShoppingCart },
      { label: "Pengeluaran Baru", icon: Receipt },
      { label: "Transaksi Keuangan", icon: Wallet },
      { label: "Riwayat Transaksi", icon: Search },
    ],
  },
  {
    label: "LAPORAN",
    items: [
      { label: "Laporan Penjualan", icon: ChartColumn },
      { label: "Rekap Stok", icon: Boxes },
      { label: "Rekap Keuangan", icon: ChartPie },
    ],
  },
];

const linkBaseClasses =
  "flex min-h-[36px] w-full cursor-pointer items-center gap-[11px] rounded-lg border-0 px-[10px] text-left text-[13px] font-normal text-[var(--color-side-text)] transition-colors duration-150 hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8bb8ff]";

export default function Sidebar() {
  const [activeItem, setActiveItem] = useState("Beranda");

  return (
    <aside
      className="flex h-screen min-h-0 w-[280px] shrink-0 flex-col gap-3 overflow-hidden bg-[var(--color-sidebar)] p-4 text-[var(--color-side-text)] max-[560px]:w-[76px] max-[560px]:items-center max-[560px]:px-[10px]"
      aria-label="Navigasi utama"
    >
      <nav
        className="min-h-0 flex-1 space-y-2 overflow-y-auto [scrollbar-color:#475569_transparent] [scrollbar-width:thin]"
        aria-label="Menu"
      >
        {navigationGroups.map((group) => (
          <section key={group.label}>
            <h2 className="m-0 px-[10px] pb-[6px] pt-[10px] text-[11px] font-extrabold leading-4 tracking-[1.2px] text-[var(--color-side-muted)] max-[560px]:hidden">
              {group.label}
            </h2>
            <ul className="m-0 grid list-none gap-0.5 p-0">
              {group.items.map(({ label, icon: Icon }) => {
                const isActive = activeItem === label;

                return (
                  <li key={label}>
                    <button
                      className={`${linkBaseClasses} ${
                        isActive
                          ? "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]"
                          : "bg-transparent"
                      } max-[560px]:justify-center max-[560px]:px-0`}
                      type="button"
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setActiveItem(label)}
                    >
                      <Icon
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 stroke-[1.8px]"
                      />
                      <span className="max-[560px]:hidden">{label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>

      <div className="flex min-h-[60px] shrink-0 items-center gap-[10px] rounded-[11px] border border-white/5 bg-white/[0.08] p-[9px] max-[560px]:w-full max-[560px]:justify-center max-[560px]:px-0 max-[560px]:py-[7px]">
        <div
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--color-primary)] text-xs font-extrabold text-white"
          aria-hidden="true"
        >
          SR
        </div>
        <div className="min-w-0 max-[560px]:hidden">
          <p className="m-0 truncate text-xs font-bold leading-[17px] text-white">
            Siti Rahayu
          </p>
          <p className="m-0 truncate text-[11px] leading-[15px] text-[var(--color-side-text)]">
            Pemilik Toko
          </p>
        </div>
      </div>
    </aside>
  );
}
