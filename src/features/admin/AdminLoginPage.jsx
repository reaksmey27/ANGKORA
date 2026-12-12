import { useEffect, useState } from "react";
import { ArrowLeft, LockKeyhole, ShieldCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { isAdminSupabaseConfigured } from "../../services/adminSupabase";
import { useAdminAuth } from "./AdminAuthContext";

function AdminLoginPage() {
  const { admin, error: authError, loading, signIn } = useAdminAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && admin) navigate("/admin", { replace: true });
  }, [admin, loading, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      window.location.assign("/admin");
    } catch (loginError) {
      setError(loginError.message || "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-stone-100 px-4 py-10 flex items-center justify-center">
      <section className="w-full max-w-md rounded-3xl bg-white border border-stone-200 shadow-xl p-7 sm:p-9">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-stone-500 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Marketplace
        </Link>
        <div className="mt-8 flex items-center gap-3">
          <span className="w-12 h-12 rounded-2xl bg-[#801428] text-white flex items-center justify-center">
            <LockKeyhole className="w-5 h-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#801428]">
              Cambodia Deals
            </p>
            <h1 className="font-display text-2xl font-bold text-stone-900">
              Admin sign in
            </h1>
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-stone-600">
          Sign in with an administrator account provisioned in Supabase.
          Public admin registration is disabled.
        </p>
        {!isAdminSupabaseConfigured && (
          <p role="alert" className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            Configure the Supabase URL and publishable key before signing in.
          </p>
        )}
        {(error || authError) && (
          <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error || authError}
          </p>
        )}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-stone-700">Email</span>
            <input
              type="email"
              autoComplete="username"
              placeholder="Enter your admin email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full min-h-11 rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-stone-700">Password</span>
            <input
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full min-h-11 rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
            />
          </label>
          <button
            type="submit"
            disabled={submitting || !isAdminSupabaseConfigured}
            className="w-full min-h-11 rounded-xl bg-[#801428] px-4 text-sm font-semibold text-white hover:bg-[#6B1021] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Verifying access…" : "Sign in securely"}
          </button>
        </form>
        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-stone-500">
          <ShieldCheck className="w-4 h-4" />
          Admin access is checked by Supabase RLS.
        </p>
      </section>
    </main>
  );
}

export { AdminLoginPage };
