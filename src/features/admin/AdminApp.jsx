import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AdminAuthProvider, useAdminAuth } from "./hooks/AdminAuthContext";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { AdminProductsPage } from "./pages/AdminProductsPage";
import { AdminOrdersPage } from "./pages/AdminOrdersPage";
import { AdminCategoriesPage } from "./pages/AdminCategoriesPage";
import { AdminBannersPage } from "./pages/AdminBannersPage";
import { AdminUsersPage } from "./pages/AdminUsersPage";
import { AdminReportsPage } from "./pages/AdminReportsPage";
import { AdminSettingsPage } from "./pages/AdminSettingsPage";
import { AdminThemesPage } from "./pages/AdminThemesPage";
import {
  AdminDashboardLayout,
  AdminModulePlaceholder,
  AdminOverview,
} from "./components";

function AdminLoading() {
  return (
    <main className="min-h-screen bg-stone-100 p-8 text-sm text-stone-600">
      Verifying administrator access…
    </main>
  );
}

function RequireAdmin() {
  const { admin, loading, error } = useAdminAuth();
  if (loading) return <AdminLoading />;
  if (!admin) {
    return (
      <>
        {error && (
          <p role="status" className="sr-only">
            {error}
          </p>
        )}
        <Navigate to="/admin/login" replace />
      </>
    );
  }
  return <Outlet />;
}

function AdminApp() {
  return (
    <BrowserRouter>
      <AdminAuthProvider>
        <Routes>
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<RequireAdmin />}>
            <Route element={<AdminDashboardLayout />}>
              <Route index element={<AdminOverview />} />
              <Route path="orders" element={<AdminOrdersPage />} />
              <Route path="products" element={<AdminProductsPage />} />
              <Route path="categories" element={<AdminCategoriesPage />} />
              <Route path="banners" element={<AdminBannersPage />} />
              <Route path="themes" element={<AdminThemesPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </AdminAuthProvider>
    </BrowserRouter>
  );
}

export { AdminApp };
