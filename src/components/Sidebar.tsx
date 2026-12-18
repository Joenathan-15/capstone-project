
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
  path?: string;
};

type NavigationGroup = {
  label: string;
  items: NavigationItem[];
};

const navigationGroups: NavigationGroup[] = [
  {
    label: "UTAMA",
    items: [
      { label: "Beranda", icon: LayoutDashboard, path: "/" },
      { label: "Daftar Barang", icon: Package, path: "/inventory" },
      { label: "Stok Masuk", icon: ArrowDownToLine, path: "/stock-in" },
      { label: "Stok Keluar", icon: ArrowUpFromLine, path: "/stock-out" },
      { label: "Riwayat Stok", icon: History },
    ],
  },
  {
    label: "TRANSAKSI",
    items: [
      { label: "Penjualan Baru", icon: ShoppingCart, path: "/sales/new" },
      { label: "Pengeluaran Baru", icon: Receipt, path: "/expenses/new" },
      { label: "Transaksi Keuangan", icon: Wallet, path: "/finance" },
      { label: "Riwayat Transaksi", icon: Search },
    ],
  },
  {
    label: "LAPORAN",
    items: [
      { label: "Laporan Penjualan", icon: ChartColumn, path: "/reports/sales" },
      { label: "Rekap Stok", icon: Boxes },
      { label: "Rekap Keuangan", icon: ChartPie },
    ],
  },
];

const linkBaseClasses =
  "flex min-h-9 w-full cursor-pointer items-center gap-3 rounded-lg border-0 px-2.5 text-left text-[13px] font-normal text-(--color-side-text) transition-colors duration-150 hover:bg-white/7 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8bb8ff]";

type SidebarProps = {
  activePath: string;
  onNavigate: (path: string) => void;
};

export default function Sidebar({ activePath, onNavigate }: SidebarProps) {
  const activeItem =
    navigationGroups
      .flatMap((group) => group.items)
      .find(
        (item) =>
          item.path === activePath ||
          (item.path === "/inventory" && activePath.startsWith("/inventory/")),
      )?.label ?? null;

  return (
    <aside
      className="flex h-screen min-h-0 w-70 shrink-0 flex-col gap-3 overflow-hidden bg-(--color-sidebar) p-4 text-(--color-side-text) max-[560px]:w-19 max-[560px]:items-center max-[560px]:px-2.5"
      aria-label="Navigasi utama"
    >
      <nav
        className="min-h-0 flex-1 space-y-2 overflow-y-auto scrollbar-thin [scrollbar-color:#475569_transparent]"
        aria-label="Menu"
      >
        {navigationGroups.map((group) => (
          <section key={group.label}>
            <h2 className="m-0 px-2.5 pb-1.5 pt-2.5 text-[11px] font-extrabold leading-4 tracking-[1.2px] text-(--color-side-muted) max-[560px]:hidden">
              {group.label}
            </h2>
            <ul className="m-0 grid list-none gap-0.5 p-0">
              {group.items.map(({ label, icon: Icon, path }) => {
                const isActive = activeItem === label;

                return (
                  <li key={label}>
                    <button
                      className={`${linkBaseClasses} ${
                        isActive
                          ? "bg-(--color-primary) text-white hover:bg-(--color-primary)"
                          : "bg-transparent"
                      } max-[560px]:justify-center max-[560px]:px-0`}
                      type="button"
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => path && onNavigate(path)}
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

      <div className="flex min-h-15 shrink-0 items-center gap-2.5 rounded-xl border border-white/5 bg-white/8 p-2.25 max-[560px]:w-full max-[560px]:justify-center max-[560px]:px-0 max-[560px]:py-1.75">
        <div
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-(--color-primary) text-xs font-extrabold text-white"
          aria-hidden="true"
        >
          SR
        </div>
        <div className="min-w-0 max-[560px]:hidden">
          <p className="m-0 truncate text-xs font-bold leading-4.25 text-white">
            Siti Rahayu
          </p>
          <p className="m-0 truncate text-[11px] leading-3.75 text-(--color-side-text)">
            Pemilik Toko
          </p>
        </div>
      </div>
    </aside>
  );
}
