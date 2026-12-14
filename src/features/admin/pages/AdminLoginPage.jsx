import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { isAdminSupabaseConfigured } from "../../../services/adminSupabase";
import { useAdminAuth } from "../hooks/AdminAuthContext";

function AdminLoginPage() {
  const { admin, error: authError, loading, signIn } = useAdminAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
      navigate("/admin", { replace: true });
    } catch (loginError) {
      setError(loginError.message || "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-stone-100 px-4 py-10 flex items-center justify-center">
      <section className="w-full max-w-md rounded-3xl bg-white border border-stone-200 shadow-xl p-7 sm:p-9">
        <a
          href="/"
          className="inline-flex items-center gap-2 text-sm text-stone-500 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Marketplace
        </a>
        <div className="mt-8 flex items-center gap-3">
          <span className="w-12 h-12 rounded-2xl bg-[#059669] text-white flex items-center justify-center">
            <LockKeyhole className="w-5 h-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#059669]">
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
              autoCapitalize="none"
              spellCheck="false"
              placeholder="Enter your admin email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full min-h-11 rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
            />
          </label>
          <div className="block space-y-1.5">
            <label
              htmlFor="admin-password"
              className="block text-sm font-medium text-stone-700"
            >
              Password
            </label>
            <span className="relative block">
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full min-h-11 rounded-xl border border-stone-300 px-3 pr-12 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                aria-controls="admin-password"
                className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-xl text-stone-500 hover:text-stone-800 focus-visible:outline-2 focus-visible:outline-[#059669]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </span>
          </div>
          <button
            type="submit"
            disabled={submitting || !isAdminSupabaseConfigured}
            className="w-full min-h-11 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-60"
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
