import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "./layouts/AppShell";
import {
  AppOverlays,
  AppPageContent,
  useAppNavigation,
} from "./features/app";
import { useAppState } from "./hooks/useAppState";
import { useTelegramApp } from "./hooks/useTelegramApp";
import { useMarketplaceDocumentTheme } from "./hooks/useMarketplaceDocumentTheme";
import {
  countCartItems,
  countUnreadNotifications,
} from "./utils/catalogLogic";
import { normalizeMarketplaceSettings } from "./utils/marketplaceSettings";
import { useAdminDashboardAccess } from "./features/admin/hooks/useAdminDashboardAccess";

function App() {
  const [toastMessage, setToastMessage] = useState(null);
  const [themeHint, setThemeHint] = useState("light");
  const [hapticHint, setHapticHint] = useState(true);
  const [eventClock, setEventClock] = useState(Date.now);
  const telegram = useTelegramApp(themeHint, hapticHint);
  const appState = useAppState(
    telegram.bridge.user,
    telegram.validationStatus === "verified",
    telegram.bridge.initData,
  );
  const { isAdmin } = useAdminDashboardAccess();
  const marketplaceSettings = useMemo(
    () => normalizeMarketplaceSettings(appState.globalSettings ?? {}),
    [appState.globalSettings],
  );
  const { activeEvent } = appState;
  const { marketplaceTheme } = appState;
  const activeEventEnd = activeEvent?.endsAt
    ? new Date(activeEvent.endsAt).getTime()
    : null;
  const visibleActiveEvent =
    activeEventEnd !== null && activeEventEnd > eventClock
      ? activeEvent
      : null;
  const { state, backendError, clearBackendError, addToCart, updateSettings } =
    appState;
  const navigation = useAppNavigation(telegram);
  const showToast = useCallback((message) => setToastMessage(message), []);
  const language = state.settings.language === "km" ? "km" : "en";
  const unreadCount = countUnreadNotifications(state.notifications);
  const cartCount = countCartItems(state.cart);

  useMarketplaceDocumentTheme(
    marketplaceSettings,
    marketplaceTheme,
    visibleActiveEvent,
  );

  useEffect(() => {
    setThemeHint(state.settings.theme);
    setHapticHint(state.settings.hapticFeedback);
    document.documentElement.lang = language;
  }, [language, state.settings.hapticFeedback, state.settings.theme]);

  useEffect(() => {
    if (activeEventEnd === null) return undefined;
    const remaining = activeEventEnd - Date.now();
    if (remaining <= 0) return undefined;
    const timer = window.setTimeout(
      () => setEventClock(Date.now()),
      Math.min(remaining, 2_147_000_000),
    );
    return () => window.clearTimeout(timer);
  }, [activeEventEnd, eventClock]);

  useEffect(() => {
    if (!backendError) return;
    showToast(`Supabase: ${backendError}`);
    clearBackendError();
  }, [backendError, clearBackendError, showToast]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleAddToCart = useCallback((item) => {
    telegram.haptic("success");
    addToCart(item, 1);
    showToast(`Added ${item.name} to cart`);
  }, [addToCart, showToast, telegram]);

  const content = (
    <>
      <AppShell
        activeTab={navigation.activeTab}
        activeYouSection={navigation.youSection}
        onSelectTab={navigation.selectTab}
        onOpenContactUs={navigation.openContactUs}
        showBackButton={navigation.showBackButton}
        onBack={navigation.handleBack}
        resolvedTheme={telegram.resolvedTheme}
        onToggleTheme={() => {
          telegram.haptic("light");
          void updateSettings({
            theme: telegram.resolvedTheme === "dark" ? "light" : "dark",
          }).catch((error) =>
            showToast(error.message || "Unable to save settings."),
          );
        }}
        unreadNotifications={unreadCount}
        onOpenAlerts={navigation.openAlerts}
        cartCount={cartCount}
        onOpenCart={navigation.openCart}
        onQuickCheckout={navigation.openCart}
        hideFloatingCartBar={Boolean(navigation.selectedProduct) || navigation.isCartOpen}
        displayName={state.profile.displayName}
        avatarUrl={telegram.bridge.user?.photo_url}
        language={language}
        marketplaceName={marketplaceSettings.marketplaceName}
        marketplaceLogoUrl={marketplaceSettings.marketplaceLogoUrl}
        isAdmin={isAdmin}
        toastMessage={toastMessage}
      >
        <AppPageContent
          appState={appState}
          activeEvent={visibleActiveEvent}
          marketplaceSettings={marketplaceSettings}
          isAdmin={isAdmin}
          navigation={navigation}
          telegram={telegram}
          showToast={showToast}
          unreadCount={unreadCount}
          onAddToCart={handleAddToCart}
        />
        <AppOverlays
          appState={appState}
          navigation={navigation}
          telegram={telegram}
          language={language}
          marketplaceSettings={marketplaceSettings}
          onAddToCart={handleAddToCart}
          showToast={showToast}
        />
      </AppShell>
    </>
  );

  return content;
}

export { App as default };
