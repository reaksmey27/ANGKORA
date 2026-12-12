import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  adminSupabase,
  isAdminSupabaseConfigured,
} from "../../services/adminSupabase";

const AdminAuthContext = createContext(null);

function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error("useAdminAuth must be used within AdminAuthProvider.");
  }
  return context;
}

function AdminAuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!adminSupabase) {
      setLoading(false);
      setError("Supabase URL and publishable key are not configured.");
      return;
    }

    let active = true;
    const {
      data: { subscription },
    } = adminSupabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });

    adminSupabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      setSession(data.session);
    }).catch((sessionError) => {
      if (active) {
        setError(sessionError.message || "Unable to restore admin session.");
        setLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!adminSupabase || !session?.user) {
      setAdmin(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    adminSupabase
      .from("admin_users")
      .select("id, auth_user_id, email, display_name, role, is_active")
      .eq("auth_user_id", session.user.id)
      .maybeSingle()
      .then(async ({ data, error: adminError }) => {
        if (!active) return;
        if (adminError) {
          setAdmin(null);
          setError(adminError.message);
          setLoading(false);
          return;
        }
        if (!data || !data.is_active) {
          setAdmin(null);
          setError("This account is not authorized as an active administrator.");
          setLoading(false);
          await adminSupabase.auth.signOut();
          return;
        }
        setAdmin(data);
        setError("");
        setLoading(false);
      })
      .catch((adminError) => {
        if (!active) return;
        setAdmin(null);
        setError(adminError.message || "Unable to verify admin access.");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session]);

  const signIn = useCallback(async (email, password) => {
    if (!adminSupabase || !isAdminSupabaseConfigured) {
      throw new Error("Supabase URL and publishable key are not configured.");
    }
    setError("");
    const { data, error: signInError } =
      await adminSupabase.auth.signInWithPassword({ email, password });
    if (signInError) throw signInError;

    const { data: adminRecord, error: adminError } = await adminSupabase
      .from("admin_users")
      .select("id, auth_user_id, email, display_name, role, is_active")
      .eq("auth_user_id", data.user.id)
      .maybeSingle();
    if (adminError || !adminRecord?.is_active) {
      await adminSupabase.auth.signOut();
      const accessError = adminError ||
        new Error("This account is not authorized as an active administrator.");
      setError(accessError.message);
      throw accessError;
    }

    setSession(data.session);
    setAdmin(adminRecord);
    setError("");
    setLoading(false);
    return adminRecord;
  }, []);

  const signOut = useCallback(async () => {
    if (!adminSupabase) return;
    const { error: signOutError } = await adminSupabase.auth.signOut();
    if (signOutError) throw signOutError;
    setSession(null);
    setAdmin(null);
  }, []);

  const value = useMemo(() => ({
    admin,
    error,
    loading,
    session,
    signIn,
    signOut,
  }), [admin, error, loading, session, signIn, signOut]);

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export { AdminAuthProvider, useAdminAuth };
