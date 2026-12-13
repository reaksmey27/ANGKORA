import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AdminAuthProvider, useAdminAuth } from "./AdminAuthContext";
import { AdminLoginPage } from "./AdminLoginPage";
import { AdminProductsPage } from "./AdminProductsPage";
import { AdminCategoriesPage } from "./AdminCategoriesPage";
import { AdminBannersPage } from "./AdminBannersPage";
import { AdminEventsPage } from "./AdminEventsPage";
import { AdminUsersPage } from "./AdminUsersPage";
import { AdminReportsPage } from "./AdminReportsPage";
import { AdminSettingsPage } from "./AdminSettingsPage";
import { AdminThemesPage } from "./AdminThemesPage";
import {
  AdminDashboardLayout,
  AdminModulePlaceholder,
  AdminOverview,
} from "./AdminDashboard";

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
              <Route path="products" element={<AdminProductsPage />} />
              <Route path="categories" element={<AdminCategoriesPage />} />
              <Route path="banners" element={<AdminBannersPage />} />
              <Route path="events" element={<AdminEventsPage />} />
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
