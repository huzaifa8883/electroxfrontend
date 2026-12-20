import { useState, useEffect, useRef, lazy, Suspense } from "react";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Products = lazy(() => import("./pages/Products"));
const DemandSellability = lazy(() => import("./pages/DemandSellability"));
const BoxesView = lazy(() => import("./pages/BoxesView"));
const Sales = lazy(() => import("./pages/Sales"));
const SalesHistory = lazy(() => import("./pages/SalesHistory"));
const StockLedger = lazy(() => import("./pages/StockLedger"));
import Login from "./pages/Login";
const UserManagement = lazy(() => import("./pages/UserManagement"));
const Customers = lazy(() => import("./pages/SimplePages").then(m => ({ default: m.Customers })));
const Reports = lazy(() => import("./pages/SimplePages").then(m => ({ default: m.Reports })));
import { InventoryProvider } from "./context/InventoryContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ErrorBoundary from "./components/ErrorBoundary";
import InstallPrompt from "./components/InstallPrompt";

const TITLES = {
  dashboard: ["Dashboard", "Overview of your store performance"],
  "demand-sellability": ["Demand & Sellability", "Directional product scoring · Pakistan market"],
  products: ["Products", "Catalogue, pricing and stock levels"],
  boxes: ["Boxes", "Physical storage tracking"],
  customers: ["Customers", "Manage customer records"],
  sales: ["Add Sale", "Create sale — stock decreases automatically · invoice generates"],
  "sales-history": ["Sales History", "Daily / weekly / monthly · search customer, product, category"],
  "stock-ledger": ["Stock Ledger", "Full audit trail of stock movement"],
  reports: ["Reports", "Business analytics"],
  users: ["Users & Roles", "Manage staff accounts and access levels"],
};

const PAGES = {
  dashboard: { component: Dashboard, module: "dashboard" },
  products: { component: Products, module: "products" },
  "demand-sellability": { component: DemandSellability, module: "products" },
  boxes: { component: BoxesView, module: "boxes" },
  customers: { component: Customers, module: "customers" },
  sales: { component: Sales, module: "sales" },
  "sales-history": { component: SalesHistory, module: "sales" },
  "stock-ledger": { component: StockLedger, module: "stock_ledger" },
  reports: { component: Reports, module: "reports" },
  users: { component: UserManagement, module: "users" },
};

function AuthenticatedApp() {
  const { can } = useAuth();
  const firstAllowed =
    Object.entries(PAGES).find(([, v]) => can(v.module, "view"))?.[0] || "dashboard";

  // Only set initial page once — don't reset when can() stabilizes
  const [active, setActive] = useState(firstAllowed);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Analysis imports survive navigation but clear when the authenticated app unmounts.
  const [demandDataset, setDemandDataset] = useState(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (!initialized.current && firstAllowed) {
      setActive(firstAllowed);
      initialized.current = true;
    }
  }, [firstAllowed]);

  const entry = PAGES[active];
  const allowed = entry && can(entry.module, "view");
  const PageComponent = allowed
    ? entry.component
    : () => (
        <div className="p-8 text-slate-400 text-sm">
          You don't have access to this section.
        </div>
      );
  const [title, subtitle] = TITLES[active] || ["", ""];

  return (
    <InventoryProvider>
      <div className="min-h-screen bg-slate-950 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black">
        <Sidebar
          active={active}
          onNavigate={setActive}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
        <div className="lg:ml-64 min-w-0">
          <Header title={title} subtitle={subtitle} onMenuClick={() => setSidebarOpen(true)} />
          <ErrorBoundary key={active}>
            <Suspense fallback={<div className="p-8 text-sm text-slate-400">Loading section…</div>}>
            {active === "demand-sellability" && allowed ? <PageComponent dataset={demandDataset} setDataset={setDemandDataset} /> : <PageComponent />}
            </Suspense>
          </ErrorBoundary>
        </div>
      </div>
    </InventoryProvider>
  );
}

function Gate() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400 text-sm">
        Loading…
      </div>
    );
  }
  // Install banner — login se pehle AUR baad dono pe
  return (
    <>
      <InstallPrompt />
      {user ? <AuthenticatedApp /> : <Login />}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </ErrorBoundary>
  );
}

