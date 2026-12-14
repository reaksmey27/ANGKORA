import { useCallback, useEffect, useMemo, useState } from "react";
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
import { normalizeEventTheme } from "./utils/eventThemes";
import { normalizeMarketplaceSettings } from "./utils/marketplaceSettings";
import { useAdminDashboardAccess } from "./features/admin/useAdminDashboardAccess";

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
    const root = document.documentElement;
    root.dataset.marketplaceLayout =
      marketplaceSettings.appearanceSettings.homepageLayout;
    root.dataset.marketplaceButtons =
      marketplaceSettings.appearanceSettings.buttonStyle;
    root.dataset.marketplaceProductCards =
      marketplaceSettings.appearanceSettings.productCardStyle;
    root.dataset.marketplaceCategoryCards =
      marketplaceSettings.appearanceSettings.categoryCardStyle;
    root.style.setProperty(
      "--marketplace-primary",
      marketplaceSettings.primaryColor,
    );
    root.style.setProperty(
      "--marketplace-secondary",
      marketplaceSettings.secondaryColor,
    );
    root.style.setProperty(
      "--marketplace-background",
      marketplaceSettings.backgroundColor,
    );
    document.title = marketplaceSettings.marketplaceName;
  }, [marketplaceSettings]);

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
    const root = document.documentElement;
    const selectedThemeKey = marketplaceTheme?.key ?? "default";
    root.dataset.marketplaceTheme = selectedThemeKey;
    const themeAttributes = [
      "data-event-theme",
      "data-event-header",
      "data-event-banner",
      "data-event-buttons",
      "data-event-product-cards",
      "data-event-category-cards",
      "data-event-icons",
      "data-event-badges",
      "data-event-decoration",
      "data-event-layout",
      "data-event-animation",
      "data-event-animation-speed",
    ];
    const selectedThemeSettings = marketplaceTheme
      ? marketplaceTheme.themeSettings
      : visibleActiveEvent?.themeSettings;
    if (!selectedThemeSettings) {
      themeAttributes.forEach((attribute) => root.removeAttribute(attribute));
      [
        "--event-primary",
        "--event-secondary",
        "--event-background",
        "--event-text",
      ].forEach((property) => root.style.removeProperty(property));
      root.style.setProperty("--tg-accent", marketplaceSettings.primaryColor);
      root.style.setProperty("--tg-champagne", marketplaceSettings.secondaryColor);
      return;
    }

    const theme = normalizeEventTheme(selectedThemeSettings);
    const marketplaceDecorations = {
      "khmer-new-year": "khmer-pattern",
      "pchum-ben": "pchum-ben",
      "water-festival": "water",
      christmas: "christmas",
      "new-year": "fireworks",
      "valentines-day": "hearts",
      "womens-day": "hearts",
      "black-friday": "sale",
      "back-to-school": "sale",
      "summer-sale": "water",
      "independence-day": "fireworks",
      halloween: "halloween",
    };
    const decoration = marketplaceDecorations[selectedThemeKey] ?? theme.decoration;
    root.dataset.eventTheme = "active";
    root.dataset.eventHeader = theme.headerDesign;
    root.dataset.eventBanner = theme.homepageBanner;
    root.dataset.eventButtons = theme.buttonStyle;
    root.dataset.eventProductCards = theme.productCardStyle;
    root.dataset.eventCategoryCards = theme.categoryCardStyle;
    root.dataset.eventIcons = theme.iconStyle;
    root.dataset.eventBadges = theme.badgeStyle;
    root.dataset.eventDecoration = decoration;
    root.dataset.eventLayout = theme.homepageLayout;
    root.dataset.eventAnimation = theme.animationEnabled ? decoration : "none";
    root.dataset.eventAnimationSpeed = theme.animationSpeed;
    root.style.setProperty("--event-primary", theme.primaryColor);
    root.style.setProperty("--event-secondary", theme.secondaryColor);
    root.style.setProperty("--event-background", theme.backgroundColor);
    root.style.setProperty("--event-text", theme.textColor);
    root.style.setProperty("--tg-accent", theme.primaryColor);
    root.style.setProperty("--tg-champagne", theme.secondaryColor);
  }, [visibleActiveEvent, marketplaceSettings, marketplaceTheme]);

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
          mapsEnabled={mapsEnabled}
          onAddToCart={handleAddToCart}
        />
        <AppOverlays
          appState={appState}
          navigation={navigation}
          telegram={telegram}
          language={language}
          marketplaceSettings={marketplaceSettings}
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
