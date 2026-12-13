import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Store,
  Tags,
  Users,
  X,
} from "lucide-react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { adminSupabase } from "../../services/adminSupabase";
import { useAdminAuth } from "./AdminAuthContext";

const adminSections = [
  { label: "Overview", to: "/admin", icon: LayoutDashboard, end: true },
  { label: "Products", to: "/admin/products", icon: Package },
  { label: "Categories", to: "/admin/categories", icon: Tags },
  { label: "Banners", to: "/admin/banners", icon: Store },
  { label: "Events & Themes", to: "/admin/events", icon: CalendarDays },
  { label: "Users", to: "/admin/users", icon: Users },
  { label: "Reports", to: "/admin/reports", icon: BarChart3 },
  { label: "Settings", to: "/admin/settings", icon: Settings },
];

function AdminSidebar({
  admin,
  collapsed = false,
  onNavigate,
  onSignOut,
  signOutError,
}) {
  const initials = (admin?.display_name || admin?.email || "Admin")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div className="flex h-full flex-col">
      <div
        className={`flex min-h-[84px] items-center border-b border-white/10 py-5 ${
          collapsed ? "justify-center px-2" : "gap-3 px-5"
        }`}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#801428] text-white">
          <Store className="h-5 w-5" />
        </span>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-200">
              Cambodia Deals
            </p>
            <p className="mt-1 truncate font-display text-lg font-bold text-white">
              Admin Console
            </p>
          </div>
        )}
      </div>
      <nav aria-label="Admin navigation" className="flex-1 space-y-1 px-3 py-4">
        {adminSections.map(({ label, to, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            aria-label={label}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              `flex min-h-11 items-center rounded-xl text-sm transition-colors ${
                collapsed ? "justify-center px-2" : "gap-3 px-3"
              } ${
                isActive
                  ? "bg-white text-[#801428] font-semibold"
                  : "text-stone-300 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <a
          href="/"
          aria-label="View User Website"
          title={collapsed ? "View User Website" : undefined}
          className={`mb-1 flex min-h-11 items-center rounded-xl px-3 text-sm text-stone-300 hover:bg-white/10 hover:text-white ${
            collapsed ? "justify-center px-2" : "gap-3"
          }`}
        >
          <Store className="h-4 w-4 shrink-0" />
          {!collapsed && <span>View User Website</span>}
        </a>
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Logout"
          title={collapsed ? "Logout" : undefined}
          className={`flex min-h-11 w-full items-center rounded-xl px-3 text-sm text-stone-300 hover:bg-white/10 hover:text-white ${
            collapsed ? "justify-center px-2" : "gap-3"
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
        {signOutError && (
          <p role="alert" className="px-3 pt-2 text-xs text-rose-200">
            {signOutError}
          </p>
        )}
        {!collapsed && (
          <p className="truncate px-3 pt-3 text-xs text-stone-500">
            {admin?.display_name || admin?.email}
          </p>
        )}
      </div>
    </div>
  );
}

function AdminBreadcrumbs({ currentSection }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex items-center gap-2 text-sm">
        <li>
          <Link
            to="/admin"
            className="text-stone-500 hover:text-[#801428]"
          >
            Dashboard
          </Link>
        </li>
        <li aria-hidden="true">
          <ChevronRight className="h-4 w-4 text-stone-400" />
        </li>
        <li aria-current="page" className="font-medium text-stone-800">
          {currentSection.label}
        </li>
      </ol>
    </nav>
  );
}

function AdminDashboardLayout() {
  const { admin, signOut } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const normalizedPath = location.pathname.replace(/\/+$/, "") || "/admin";
  const currentSection =
    adminSections.find(({ to }) => to === normalizedPath) ?? adminSections[0];
  const adminName = admin?.display_name || "Administrator";
  const adminInitials = adminName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const handleSignOut = async () => {
    setSignOutError("");
    try {
      await signOut();
      navigate("/admin/login", { replace: true });
    } catch (error) {
      setSignOutError(error.message || "Unable to sign out.");
    }
  };

  const handleNavigate = () => setMenuOpen(false);

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900">
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden bg-[#171923] transition-[width] duration-200 lg:block ${
          sidebarCollapsed ? "w-20" : "w-64"
        }`}
      >
        <AdminSidebar
          admin={admin}
          collapsed={sidebarCollapsed}
          onNavigate={handleNavigate}
          onSignOut={handleSignOut}
          signOutError={signOutError}
        />
      </aside>
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close admin navigation"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-black/50"
          />
          <aside className="relative h-full w-72 max-w-[85vw] bg-[#171923]">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              className="absolute right-3 top-3 z-10 rounded-lg p-2 text-white hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
            <AdminSidebar
              admin={admin}
              onNavigate={handleNavigate}
              onSignOut={handleSignOut}
              signOutError={signOutError}
            />
          </aside>
        </div>
      )}
      <div
        className={`min-h-screen transition-[padding] duration-200 ${
          sidebarCollapsed ? "lg:pl-20" : "lg:pl-64"
        }`}
      >
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-stone-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            aria-label="Open admin navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={sidebarCollapsed}
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            className="hidden rounded-lg p-2 text-stone-600 hover:bg-stone-100 lg:inline-flex"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-5 w-5" />
            ) : (
              <ChevronLeft className="h-5 w-5" />
            )}
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-stone-500">Admin Dashboard</p>
            <p className="truncate text-sm font-semibold">{adminName}</p>
          </div>
          <div className="hidden min-w-0 items-center gap-2 sm:flex">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#801428] text-xs font-semibold text-white">
              {adminInitials}
            </span>
            <span className="hidden min-w-0 md:block">
              <span className="block truncate text-xs font-semibold text-stone-800">
                {adminName}
              </span>
              <span className="block max-w-40 truncate text-[11px] text-stone-500">
                {admin?.email}
              </span>
            </span>
          </div>
          <a
            href="/"
            aria-label="View User Website"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-stone-200 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <Store className="h-4 w-4" />
            <span className="hidden sm:inline">View User Website</span>
          </a>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
          <AdminBreadcrumbs currentSection={currentSection} />
          <div className="mt-5">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStats = useCallback(async (background = false) => {
    if (!adminSupabase) {
      setError("Supabase is not configured.");
      if (!background) setLoading(false);
      return;
    }
    if (!background) setLoading(true);
    setError("");
    try {
      const results = await Promise.all([
        adminSupabase.from("profiles").select("id", { count: "exact", head: true }),
        adminSupabase.from("catalog_items").select("id", { count: "exact", head: true }),
        adminSupabase.from("catalog_items").select("id", { count: "exact", head: true }).eq("is_published", true),
        adminSupabase.from("catalog_categories").select("id", { count: "exact", head: true }),
        adminSupabase.from("inquiries").select("id", { count: "exact", head: true }),
        adminSupabase.from("inquiries").select("id", { count: "exact", head: true }).in("status", ["Pending Review", "Confirmed"]),
      ]);
      const failed = results.find((result) => result.error);
      if (failed) throw failed.error;
      setStats({
        users: results[0].count ?? 0,
        products: results[1].count ?? 0,
        publishedProducts: results[2].count ?? 0,
        categories: results[3].count ?? 0,
        inquiries: results[4].count ?? 0,
        openInquiries: results[5].count ?? 0,
      });
    } catch (loadError) {
      setError(loadError.message || "Unable to load dashboard data.");
    } finally {
      if (!background) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
    const refreshVisibleDashboard = () => {
      if (document.visibilityState === "visible") void loadStats(true);
    };
    const refreshInterval = window.setInterval(refreshVisibleDashboard, 30_000);
    window.addEventListener("focus", refreshVisibleDashboard);
    document.addEventListener("visibilitychange", refreshVisibleDashboard);

    return () => {
      window.clearInterval(refreshInterval);
      window.removeEventListener("focus", refreshVisibleDashboard);
      document.removeEventListener("visibilitychange", refreshVisibleDashboard);
    };
  }, [loadStats]);

  const cards = [
    { label: "Total users", value: stats?.users, icon: Users },
    { label: "Total products", value: stats?.products, icon: Package },
    { label: "Published products", value: stats?.publishedProducts, icon: ShoppingBag },
    { label: "Categories", value: stats?.categories, icon: Tags },
    { label: "Total inquiries", value: stats?.inquiries, icon: Store },
    { label: "Open inquiries", value: stats?.openInquiries, icon: BarChart3 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#801428]">
            Marketplace control
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Overview
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Live counts from the connected Cambodia Deals database. Updates automatically while this page is open.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadStats()}
          disabled={loading}
          className="min-h-10 rounded-xl border border-stone-300 bg-white px-4 text-sm font-medium hover:bg-stone-50 disabled:opacity-60"
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}
      <section aria-label="Marketplace statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ label, value, icon: Icon }) => (
          <article key={label} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-stone-500">{label}</p>
                <p className="mt-3 font-display text-3xl font-bold tabular-nums">
                  {loading
                    ? "—"
                    : stats
                      ? (value ?? 0).toLocaleString()
                      : "Unavailable"}
                </p>
              </div>
              <span className="rounded-xl bg-rose-50 p-3 text-[#801428]">
                <Icon className="h-5 w-5" />
              </span>
            </div>
          </article>
        ))}
      </section>
      <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-stone-100 p-3 text-stone-600">
            <BarChart3 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-base font-semibold">Sales & revenue</h2>
            <p className="mt-1 text-sm leading-6 text-stone-600">
              No order records are available yet. Sales and revenue are not
              estimated or fabricated; analytics will appear when real orders
              are implemented.
            </p>
          </div>
          <ChevronRight className="ml-auto mt-1 h-4 w-4 text-stone-400" />
        </div>
      </section>
    </div>
  );
}

function AdminModulePlaceholder({ title }) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#801428]">
        Admin module
      </p>
      <h1 className="mt-2 font-display text-2xl font-bold">{title}</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-stone-600">
        This section is not wired to live data yet. No sample records or
        placeholder metrics are shown.
      </p>
    </section>
  );
}

export {
  AdminDashboardLayout,
  AdminModulePlaceholder,
  AdminOverview,
};
