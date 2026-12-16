import { useState } from "react";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Palette,
  Settings,
  Store,
  Tags,
  Users,
  X,
} from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { adminSupabase } from "../../../services/adminSupabase";
import { useAdminAuth } from "../hooks/AdminAuthContext";

const adminSections = [
  { label: "Overview", to: "/admin", icon: LayoutDashboard, end: true },
  { label: "Orders", to: "/admin/orders", icon: ClipboardList },
  { label: "Products", to: "/admin/products", icon: Package },
  { label: "Categories", to: "/admin/categories", icon: Tags },
  { label: "Banners", to: "/admin/banners", icon: Store },
  { label: "Themes", to: "/admin/themes", icon: Palette },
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
  return (
    <div className="flex h-full flex-col rounded-3xl bg-white text-stone-700">
      <div
        className={`flex min-h-[84px] items-center border-b border-stone-100 py-5 ${
          collapsed ? "justify-center px-2" : "gap-3 px-5"
        }`}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-700/15">
          <Store className="h-5 w-5" />
        </span>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
              ANGKORA
            </p>
            <p className="mt-1 truncate font-display text-lg font-bold text-stone-900">
              Admin Console
            </p>
          </div>
        )}
      </div>
      <nav aria-label="Admin navigation" className="flex-1 space-y-1 px-3 py-4">
        {!collapsed && <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-400">Main menu</p>}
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
                  ? "bg-emerald-50 text-emerald-700 font-semibold"
                  : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-stone-100 p-3">
        <a
          href="/"
          aria-label="View User Website"
          title={collapsed ? "View User Website" : undefined}
          className={`mb-1 flex min-h-11 items-center rounded-xl px-3 text-sm text-stone-600 hover:bg-stone-50 hover:text-stone-900 ${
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
          className={`flex min-h-11 w-full items-center rounded-xl px-3 text-sm text-stone-600 hover:bg-stone-50 hover:text-stone-900 ${
            collapsed ? "justify-center px-2" : "gap-3"
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
        {signOutError && (
          <p role="alert" className="px-3 pt-2 text-xs text-red-600">
            {signOutError}
          </p>
        )}
        {!collapsed && (
          <p className="truncate px-3 pt-3 text-xs text-stone-400">
            {admin?.display_name || admin?.email}
          </p>
        )}
      </div>
    </div>
  );
}

function AdminDashboardLayout() {
  const {
    admin,
    clearSuccessMessage,
    signOut,
    successMessage,
  } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const normalizedPath = location.pathname.replace(/\/+$/, "") || "/admin";
  const currentSection =
    adminSections.find(({ to }) => to === normalizedPath) ?? adminSections[0];
  const adminDisplayName = admin?.display_name?.trim() || "";
  const adminName = adminDisplayName || admin?.email || "Admin";
  const adminAvatarUrl = admin?.avatar_path
    ? adminSupabase.storage
        .from("marketplace-assets")
        .getPublicUrl(admin.avatar_path).data?.publicUrl
    : null;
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
    <div className="min-h-screen bg-[#EDF5FA] text-stone-900">
      <aside
        className={`fixed inset-y-3 left-3 z-30 hidden rounded-3xl border border-white/80 bg-white shadow-[0_8px_30px_rgba(34,74,104,0.08)] transition-[width] duration-200 lg:block print:hidden ${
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
        <div className="fixed inset-0 z-40 lg:hidden print:hidden">
          <button
            type="button"
            aria-label="Close admin navigation"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-black/50"
          />
          <aside className="relative h-full w-72 max-w-[85vw] rounded-r-3xl bg-white shadow-2xl">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              className="absolute right-3 top-3 z-10 rounded-lg p-2 text-stone-500 hover:bg-stone-100"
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
          sidebarCollapsed ? "lg:pl-24" : "lg:pl-72"
        } print:pl-0`}
      >
        <header className="sticky top-3 z-20 mx-3 mt-3 flex h-14 items-center gap-3 rounded-2xl border border-white/90 bg-white/95 px-3 shadow-[0_6px_24px_rgba(34,74,104,0.06)] backdrop-blur sm:mx-6 sm:px-5 print:hidden">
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
            <p className="truncate text-sm font-semibold text-stone-900">{currentSection.label}</p>
          </div>
          <div className="ml-auto hidden min-w-0 items-center gap-2 sm:flex">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-600 text-xs font-semibold text-white">
              {adminAvatarUrl ? (
                <img
                  src={adminAvatarUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                adminInitials
              )}
            </span>
            <span className="hidden min-w-0 md:block">
              {adminDisplayName && (
                <span className="block truncate text-xs font-semibold text-stone-800">
                  {adminDisplayName}
                </span>
              )}
              {admin?.email && (
                <span className="block max-w-40 truncate text-[11px] text-stone-500">
                  {admin.email}
                </span>
              )}
            </span>
          </div>
          <a
            href="/"
            aria-label="View User Website"
            className="ml-auto inline-flex min-h-10 items-center gap-2 rounded-xl border border-white bg-white/80 px-3 text-xs font-semibold text-stone-700 shadow-sm transition-colors hover:bg-white sm:ml-0"
          >
            <Store className="h-4 w-4" />
            <span className="hidden sm:inline">View User Website</span>
          </a>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8 print:max-w-none print:p-0">
          {successMessage && (
            <div
              role="status"
              className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            >
              <span>{successMessage}</span>
              <button
                type="button"
                aria-label="Dismiss success message"
                onClick={clearSuccessMessage}
                className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          <div className="mt-5">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export { AdminDashboardLayout };
