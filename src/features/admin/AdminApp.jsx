import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AdminAuthProvider, useAdminAuth } from "./AdminAuthContext";
import { AdminLoginPage } from "./AdminLoginPage";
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
              <Route path="products" element={<AdminModulePlaceholder title="Products" />} />
              <Route path="categories" element={<AdminModulePlaceholder title="Categories" />} />
              <Route path="banners" element={<AdminModulePlaceholder title="Banners" />} />
              <Route path="events" element={<AdminModulePlaceholder title="Events & Themes" />} />
              <Route path="users" element={<AdminModulePlaceholder title="Users" />} />
              <Route path="reports" element={<AdminModulePlaceholder title="Sales & Reports" />} />
              <Route path="settings" element={<AdminModulePlaceholder title="Settings" />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </AdminAuthProvider>
    </BrowserRouter>
  );
}

export { AdminApp };
