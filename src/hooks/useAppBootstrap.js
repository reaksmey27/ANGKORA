import { useCallback, useEffect, useRef, useState } from "react";
import {
  callTelegramAppFunction,
  isSupabaseConfigured,
} from "../services/supabaseApi";

function useAppBootstrap({ telegramVerified, telegramInitData, setAppState }) {
  const [catalogItems, setCatalogItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [banners, setBanners] = useState([]);
  const [activeEvent, setActiveEvent] = useState(null);
  const [marketplaceTheme, setMarketplaceTheme] = useState(null);
  const [nextEventStartsAt, setNextEventStartsAt] = useState(null);
  const [globalSettings, setGlobalSettings] = useState(null);
  const [userModeration, setUserModeration] = useState(null);
  const [backendError, setBackendError] = useState("");
  const lastBootstrapAt = useRef(Date.now());

  const refreshBootstrap = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    lastBootstrapAt.current = Date.now();
    const data = await callTelegramAppFunction(
      "bootstrap",
      telegramVerified ? telegramInitData : "",
    );
    setCatalogItems(Array.isArray(data.items) ? data.items : []);
    setCategories(Array.isArray(data.categories) ? data.categories : []);
    setBanners(Array.isArray(data.banners) ? data.banners : []);
    setActiveEvent(data.activeEvent ?? null);
    setMarketplaceTheme(data.marketplaceTheme ?? null);
    setNextEventStartsAt(data.nextEventStartsAt ?? null);
    setGlobalSettings(data.settings ?? null);
    setUserModeration(data.userStatus ?? null);

    if (data.profile && data.appState) {
      setAppState((previous) => ({
        ...previous,
        profile: { ...previous.profile, ...data.profile },
        settings: { ...previous.settings, ...data.appState.settings },
        inquiries: data.appState.inquiries,
        activity: data.appState.activity,
        notifications: data.appState.notifications,
        supportTickets: data.appState.supportTickets,
      }));
    }

    lastBootstrapAt.current = Date.now();
    setBackendError("");
  }, [setAppState, telegramInitData, telegramVerified]);

  useEffect(() => {
    void refreshBootstrap().catch((error) => {
      setBackendError(
        error instanceof Error ? error.message : "Unable to load Supabase data.",
      );
    });
  }, [refreshBootstrap]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return undefined;
    const refreshSignedCatalogIfNeeded = () => {
      const refreshIntervalMs = 30 * 1000;
      if (
        document.visibilityState !== "visible" ||
        Date.now() - lastBootstrapAt.current < refreshIntervalMs
      ) {
        return;
      }
      void refreshBootstrap().catch((error) => {
        setBackendError(
          error instanceof Error ? error.message : "Unable to refresh Supabase data.",
        );
      });
    };

    const interval = window.setInterval(refreshSignedCatalogIfNeeded, 15 * 1000);
    window.addEventListener("focus", refreshSignedCatalogIfNeeded);
    document.addEventListener("visibilitychange", refreshSignedCatalogIfNeeded);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshSignedCatalogIfNeeded);
      document.removeEventListener("visibilitychange", refreshSignedCatalogIfNeeded);
    };
  }, [refreshBootstrap]);

  useEffect(() => {
    if (!nextEventStartsAt) return undefined;
    const startsAt = new Date(nextEventStartsAt).getTime();
    if (!Number.isFinite(startsAt)) {
      setBackendError("The scheduled event start time is invalid.");
      return undefined;
    }
    const timer = window.setTimeout(
      () => {
        void refreshBootstrap().catch((error) => {
          setBackendError(
            error instanceof Error
              ? error.message
              : "Unable to activate the scheduled event.",
          );
        });
      },
      Math.min(2_147_000_000, Math.max(0, startsAt - Date.now() + 1000)),
    );
    return () => window.clearTimeout(timer);
  }, [nextEventStartsAt, refreshBootstrap]);

  const clearBackendError = useCallback(() => setBackendError(""), []);

  return {
    catalogItems,
    categories,
    banners,
    activeEvent,
    marketplaceTheme,
    nextEventStartsAt,
    globalSettings,
    userModeration,
    backendError,
    clearBackendError,
    refreshBootstrap,
  };
}

export { useAppBootstrap };
