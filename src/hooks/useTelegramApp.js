import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getTelegramBridgeState,
  initTelegramWebApp,
  syncTelegramBackButton,
  syncTelegramMainButton,
  triggerTelegramHaptic,
  validateTelegramInitDataOnServer
} from "../lib/telegram";
function useTelegramApp(themePreference, hapticEnabled) {
  const [bridge, setBridge] = useState(() => getTelegramBridgeState());
  const [validationStatus, setValidationStatus] = useState("idle");
  const [validationReason, setValidationReason] = useState("");
  useEffect(() => {
    initTelegramWebApp();
    const state = getTelegramBridgeState();
    setBridge(state);
    if (!state.initData) {
      setValidationStatus("preview");
      setValidationReason(
        state.isTelegramEnvironment
          ? "Telegram did not provide signed login data. Reopen using the bot's menu button or an inline app button."
          : "Open this page from the Telegram bot to sign in automatically.",
      );
      return;
    }
    let cancelled = false;
    setValidationStatus("checking");
    validateTelegramInitDataOnServer(state.initData).then((res) => {
      if (cancelled) return;
      if (res.verified) {
        setValidationStatus("verified");
        setValidationReason("Telegram initData signature verified.");
      } else {
        setValidationStatus(res.mode === "unconfigured-token" ? "preview" : "error");
        setValidationReason(res.reason || "Could not verify Telegram session.");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const resolvedTheme = themePreference === "telegram" ? bridge.colorScheme : themePreference;
  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [resolvedTheme]);
  const haptic = useCallback((type = "light") => {
    triggerTelegramHaptic(type, hapticEnabled);
  }, [hapticEnabled]);
  return useMemo(() => ({
    bridge,
    resolvedTheme,
    validationStatus,
    validationReason,
    haptic,
    syncBackButton: syncTelegramBackButton,
    syncMainButton: syncTelegramMainButton
  }), [bridge, haptic, resolvedTheme, validationReason, validationStatus]);
}
export {
  useTelegramApp
};
