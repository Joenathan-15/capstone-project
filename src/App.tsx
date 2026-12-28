import { useEffect, useState } from "react";
import DashboardPage from "./pages/DashboardPage";
import InventoryPage from "./pages/InventoryPage";
import InventoryDetailPage from "./pages/InventoryDetailPage";
import NewItemPage from "./pages/NewItemPage.tsx";
import StockInPage from "./pages/StockInPage";
import StockOutPage from "./pages/StockOutPage";
import NewExpensePage from "./pages/NewExpensePage";
import NewSalePage from "./pages/NewSalePage";
import SalesReportPage from "./pages/SalesReportPage";
import FinanceTransactionsPage from "./pages/FinanceTransactionsPage";
import StockHistoryPage from "./pages/StockHistoryPage";
import StockReportPage from "./pages/StockReportPage";
import FinanceReportPage from "./pages/FinanceReportPage";
import Sidebar from "./components/Sidebar";

function getCurrentPath() {
  const segments = window.location.pathname.split("/").filter(Boolean);
  return segments.length === 0 ? "/" : `/${segments.join("/")}`;
}

function App() {
  const [pathname, setPathname] = useState(getCurrentPath);
  const editItemMatch = pathname.match(/^\/inventory\/(\d+)\/edit$/);
  const detailItemMatch = pathname.match(/^\/inventory\/(\d+)$/);

  useEffect(() => {
    const syncPath = () => setPathname(getCurrentPath());
    window.addEventListener("popstate", syncPath);
    return () => window.removeEventListener("popstate", syncPath);
  }, []);

  function navigate(path: string) {
    if (getCurrentPath() !== path) {
      window.history.pushState({}, "", path);
    }
    setPathname(path);
  }

  return (
    <div className="font-app flex h-screen w-full min-w-0 overflow-hidden bg-(--color-bg)">
      <Sidebar activePath={pathname} onNavigate={navigate} />
      <main
        className="min-w-0 flex-1 overflow-y-auto bg-(--color-bg)"
        aria-label="Konten utama"
      >
        {pathname === "/" ? (
          <DashboardPage onNavigate={navigate} />
        ) : pathname === "/inventory" ? (
          <InventoryPage onNavigate={navigate} />
        ) : detailItemMatch ? (
          <InventoryDetailPage
            itemId={Number(detailItemMatch[1])}
            onNavigate={navigate}
          />
        ) : pathname === "/inventory/new" ? (
          <NewItemPage onCancel={() => navigate("/inventory")} onSaved={() => navigate("/inventory")} />
        ) : editItemMatch ? (
          <NewItemPage
            itemId={Number(editItemMatch[1])}
            onCancel={() => navigate("/inventory")}
            onSaved={() => navigate("/inventory")}
          />
        ) : pathname === "/stock-out" ? (
          <StockOutPage onCancel={() => navigate("/inventory")} onSaved={() => navigate("/inventory")} />
        ) : pathname === "/stock-in" ? (
          <StockInPage onCancel={() => navigate("/inventory")} onSaved={() => navigate("/inventory")} />
        ) : pathname === "/expenses/new" ? (
          <NewExpensePage onCancel={() => navigate("/inventory")} onSaved={() => navigate("/inventory")} />
        ) : pathname === "/sales/new" ? (
          <NewSalePage />
        ) : pathname === "/reports/sales" ? (
          <SalesReportPage />
        ) : pathname === "/reports/stock" ? (
          <StockReportPage />
        ) : pathname === "/reports/finance" ? (
          <FinanceReportPage />
        ) : pathname === "/finance" || pathname === "/transactions" ? (
          <FinanceTransactionsPage />
        ) : pathname === "/stock-history" ? (
          <StockHistoryPage onNavigate={navigate} />
        ) : null}
      </main>
    </div>
  );
}

export default App;
