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
} from "../../../services/adminSupabase";
import { isActiveAdminRecord } from "../../../utils/adminRbac";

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
  const [successMessage, setSuccessMessage] = useState("");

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
      .select("id, auth_user_id, email, display_name, role, is_active, avatar_path")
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
        if (!isActiveAdminRecord(data)) {
          const accessError = new Error(
            "This account is not authorized as an active administrator.",
          );
          const { error: signOutError } = await adminSupabase.auth.signOut();
          setAdmin(null);
          setError(
            signOutError
              ? `${accessError.message} Sign-out failed: ${signOutError.message}`
              : accessError.message,
          );
          setLoading(false);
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
    setSuccessMessage("");
    const { data, error: signInError } =
      await adminSupabase.auth.signInWithPassword({ email, password });
    if (signInError) throw signInError;

    const { data: adminRecord, error: adminError } = await adminSupabase
      .from("admin_users")
      .select("id, auth_user_id, email, display_name, role, is_active, avatar_path")
      .eq("auth_user_id", data.user.id)
      .maybeSingle();
    if (adminError || !isActiveAdminRecord(adminRecord)) {
      const accessError = adminError ||
        new Error("This account is not authorized as an active administrator.");
      const { error: signOutError } = await adminSupabase.auth.signOut();
      const finalError = signOutError
        ? new Error(`${accessError.message} Sign-out failed: ${signOutError.message}`)
        : accessError;
      setError(finalError.message);
      throw finalError;
    }

    setSession(data.session);
    setAdmin(adminRecord);
    setError("");
    setSuccessMessage("Signed in successfully.");
    setLoading(false);
    return adminRecord;
  }, []);

  const signOut = useCallback(async () => {
    if (!adminSupabase) return;
    const { error: signOutError } = await adminSupabase.auth.signOut();
    if (signOutError) throw signOutError;
    setSession(null);
    setAdmin(null);
    setError("");
    setSuccessMessage("");
  }, []);

  const refreshAdminProfile = useCallback(async () => {
    if (!adminSupabase || !session?.user) {
      throw new Error("An active administrator session is required.");
    }
    const { data, error: profileError } = await adminSupabase
      .from("admin_users")
      .select("id, auth_user_id, email, display_name, role, is_active, avatar_path")
      .eq("auth_user_id", session.user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!isActiveAdminRecord(data)) {
      throw new Error("This account is not authorized as an active administrator.");
    }
    setAdmin(data);
    return data;
  }, [session]);

  const clearSuccessMessage = useCallback(() => {
    setSuccessMessage("");
  }, []);

  const value = useMemo(() => ({
    admin,
    clearSuccessMessage,
    error,
    loading,
    refreshAdminProfile,
    session,
    signIn,
    signOut,
    successMessage,
  }), [
    admin,
    clearSuccessMessage,
    error,
    loading,
    refreshAdminProfile,
    session,
    signIn,
    signOut,
    successMessage,
  ]);

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export { AdminAuthProvider, useAdminAuth };
