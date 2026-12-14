import { useEffect, useState } from "react";
import { isActiveAdminRecord } from "../../../utils/adminRbac";

function useAdminDashboardAccess() {
  const [adminSupabase, setAdminSupabase] = useState(null);
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    import("../../../services/adminSupabase")
      .then(({ adminSupabase: client }) => {
        if (active) setAdminSupabase(client);
      })
      .catch((importError) => {
        if (!active) return;
        console.error("Unable to load admin access verification.", importError);
        setError("Unable to verify admin access. Reload the page to try again.");
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!adminSupabase) return undefined;

    let active = true;
    const {
      data: { subscription },
    } = adminSupabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });

    adminSupabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) {
        console.error("Unable to restore the admin session.", sessionError);
        setError("Unable to verify admin access. Reload the page to try again.");
        return;
      }
      setSession(data.session);
    }).catch((sessionError) => {
      if (!active) return;
      console.error("Unable to restore the admin session.", sessionError);
      setError("Unable to verify admin access. Reload the page to try again.");
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [adminSupabase]);

  useEffect(() => {
    if (!adminSupabase || !session?.user) {
      setIsAdmin(false);
      setError("");
      return undefined;
    }

    let active = true;
    setIsAdmin(false);
    setError("");

    adminSupabase
      .from("admin_users")
      .select("role, is_active")
      .eq("auth_user_id", session.user.id)
      .maybeSingle()
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) {
          console.error("Unable to verify admin dashboard access.", queryError);
          setError("Unable to verify admin access. Reload the page to try again.");
          return;
        }
        setIsAdmin(isActiveAdminRecord(data));
      })
      .catch((queryError) => {
        if (!active) return;
        console.error("Unable to verify admin dashboard access.", queryError);
        setError("Unable to verify admin access. Reload the page to try again.");
      });

    return () => {
      active = false;
    };
  }, [adminSupabase, session]);

  return { isAdmin, error };
}

export { useAdminDashboardAccess };
