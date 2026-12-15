import { useCallback, useEffect, useState } from "react";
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
  const [globalSettings, setGlobalSettings] = useState(null);
  const [userModeration, setUserModeration] = useState(null);
  const [backendError, setBackendError] = useState("");
  const refreshBootstrap = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const data = await callTelegramAppFunction(
      "bootstrap",
      telegramVerified ? telegramInitData : "",
    );
    setCatalogItems(Array.isArray(data.items) ? data.items : []);
    setCategories(Array.isArray(data.categories) ? data.categories : []);
    setBanners(Array.isArray(data.banners) ? data.banners : []);
    setActiveEvent(data.activeEvent ?? null);
    setMarketplaceTheme(data.marketplaceTheme ?? null);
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

    setBackendError("");
  }, [setAppState, telegramInitData, telegramVerified]);

  useEffect(() => {
    void refreshBootstrap().catch((error) => {
      setBackendError(
        error instanceof Error ? error.message : "Unable to load Supabase data.",
      );
    });
  }, [refreshBootstrap]);

  const clearBackendError = useCallback(() => setBackendError(""), []);

  return {
    catalogItems,
    categories,
    banners,
    activeEvent,
    marketplaceTheme,
    globalSettings,
    userModeration,
    backendError,
    clearBackendError,
    refreshBootstrap,
  };
}

export { useAppBootstrap };
