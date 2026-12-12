import { useCallback, useEffect, useState } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import { AppShell } from "./layouts/AppShell";
import {
  AppOverlays,
  AppPageContent,
  useAppNavigation,
} from "./features/app";
import { useAppState } from "./hooks/useAppState";
import { useTelegramApp } from "./hooks/useTelegramApp";
import {
  countCartItems,
  countUnreadNotifications,
} from "./utils/catalogLogic";

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

function MapsQuotaBanner({ visible }) {
  if (!visible) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      Google Maps Platform quota reached. If you are the app owner, visit{" "}
      <a
        href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
        target="_blank"
        rel="noopener noreferrer"
        className="underline font-semibold text-amber-950 hover:text-amber-800"
      >
        maps developer site
      </a>{" "}
      for instructions to update your account.
    </div>
  );
}

function App() {
  const [toastMessage, setToastMessage] = useState(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [themeHint, setThemeHint] = useState("light");
  const [hapticHint, setHapticHint] = useState(true);
  const telegram = useTelegramApp(themeHint, hapticHint);
  const appState = useAppState(
    telegram.bridge.user,
    telegram.validationStatus === "verified",
    telegram.bridge.initData,
  );
  const { state, backendError, clearBackendError, addToCart, updateSettings } =
    appState;
  const navigation = useAppNavigation(telegram);
  const showToast = useCallback((message) => setToastMessage(message), []);
  const language = state.settings.language === "km" ? "km" : "en";
  const mapsEnabled = Boolean(GOOGLE_MAPS_API_KEY);
  const unreadCount = countUnreadNotifications(state.notifications);
  const cartCount = countCartItems(state.cart);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener("gmp-quota-exceeded", handleQuotaExceeded);
    return () =>
      window.removeEventListener("gmp-quota-exceeded", handleQuotaExceeded);
  }, []);

  useEffect(() => {
    setThemeHint(state.settings.theme);
    setHapticHint(state.settings.hapticFeedback);
    document.documentElement.lang = language;
  }, [language, state.settings.hapticFeedback, state.settings.theme]);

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
      <MapsQuotaBanner visible={mapsQuotaExceeded} />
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
        toastMessage={toastMessage}
      >
        <AppPageContent
          appState={appState}
          navigation={navigation}
          telegram={telegram}
          showToast={showToast}
          unreadCount={unreadCount}
          mapsEnabled={mapsEnabled}
          onAddToCart={handleAddToCart}
        />
        <AppOverlays
          appState={appState}
          navigation={navigation}
          telegram={telegram}
          language={language}
          mapsEnabled={mapsEnabled}
          onAddToCart={handleAddToCart}
          showToast={showToast}
        />
      </AppShell>
    </>
  );

  return mapsEnabled ? (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      language={language}
      region="KH"
      libraries={["places", "marker"]}
    >
      {content}
    </APIProvider>
  ) : (
    content
  );
}

export { App as default };
