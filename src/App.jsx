import { useCallback, useEffect, useState } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import { AnimatePresence, motion } from "motion/react";
import { AppShell } from "./layouts/AppShell";
import { ProductDetailSheet } from "./components/ProductDetailSheet";
import { CartSheet } from "./components/CartSheet";
import { HomePage } from "./pages/HomePage";
import { SearchPage } from "./pages/SearchPage";
import { CatalogPage } from "./pages/CatalogPage";
import { ActivityHistoryPage } from "./pages/ActivityHistoryPage";
import { AccountPage } from "./pages/AccountPage";
import { AboutPage } from "./pages/AboutPage";
import { useAppState } from "./hooks/useAppState";
import { useTelegramApp } from "./hooks/useTelegramApp";
import {
  countCartItems,
  countUnreadNotifications,
  getCartItemQuantity,
} from "./utils/catalogLogic";
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
function App() {
  const [activeTab, setActiveTab] = useState("home");
  const [youSection, setYouSection] = useState("profile");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [themeHint, setThemeHint] = useState("light");
  const [hapticHint, setHapticHint] = useState(true);
  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener("gmp-quota-exceeded", handleQuotaExceeded);
    return () =>
      window.removeEventListener("gmp-quota-exceeded", handleQuotaExceeded);
  }, []);
  const telegram = useTelegramApp(themeHint, hapticHint);
  const {
    state,
    catalogItems,
    categories,
    globalSettings,
    userModeration,
    backendError,
    clearBackendError,
    addToCart,
    updateCartQuantity,
    clearCart,
    submitCartInquiries,
    submitProductInquiry,
    updateInquiryStatus,
    markNotificationRead,
    markAllNotificationsRead,
    clearReadNotifications,
    updateProfile,
    updateSettings,
    submitSupportTicket,
    resetAppState,
  } = useAppState(
    telegram.bridge.user,
    telegram.validationStatus === "verified",
    telegram.bridge.initData,
  );
  useEffect(() => {
    setThemeHint(state.settings.theme);
    setHapticHint(state.settings.hapticFeedback);
    document.documentElement.lang =
      state.settings.language === "km" ? "km" : "en";
  }, [
    state.settings.theme,
    state.settings.hapticFeedback,
    state.settings.language,
  ]);
  const showToast = useCallback((msg) => {
    setToastMessage(msg);
  }, []);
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
  const showBackButton =
    isCartOpen || Boolean(selectedProduct) || activeTab !== "home";
  const handleBack = useCallback(() => {
    telegram.haptic("light");
    if (isCartOpen) {
      setIsCartOpen(false);
      return;
    }
    if (selectedProduct) {
      setSelectedProduct(null);
      return;
    }
    if (activeTab !== "home") {
      setActiveTab("home");
    }
  }, [isCartOpen, selectedProduct, activeTab, telegram]);
  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "auto",
    });
  }, [activeTab]);
  useEffect(() => {
    if (!selectedProduct && !isCartOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedProduct, isCartOpen]);
  useEffect(() => {
    return telegram.syncBackButton(showBackButton, handleBack);
  }, [telegram, showBackButton, handleBack]);
  useEffect(() => {
    return telegram.syncMainButton({
      text: activeTab === "products" ? "View Orders" : "Browse Products",
      visible:
        !selectedProduct &&
        !isCartOpen &&
        (activeTab === "home" ||
          activeTab === "products" ||
          activeTab === "search"),
      onClick: () => {
        telegram.haptic("light");
        setActiveTab(activeTab === "products" ? "orders" : "products");
      },
    });
  }, [telegram, selectedProduct, isCartOpen, activeTab]);
  const unreadCount = countUnreadNotifications(state.notifications);
  const cartCount = countCartItems(state.cart);
  const featuredItems = catalogItems.filter((item) => item.featured);
  const handleAddToCart = (item) => {
    telegram.haptic("success");
    addToCart(item, 1);
    showToast(`Added ${item.name} to cart`);
  };
  const hasMapsKey = Boolean(GOOGLE_MAPS_API_KEY);
  const appContent = (
    <>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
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
          </span>
        </div>
      )}
      <AppShell
        activeTab={activeTab}
        activeYouSection={youSection}
        onSelectTab={(tab) => {
          telegram.haptic("light");
          setSelectedProduct(null);
          setIsCartOpen(false);
          if (tab === "you") {
            setYouSection("profile");
          }
          setActiveTab(tab);
        }}
        onOpenContactUs={() => {
          telegram.haptic("light");
          setSelectedProduct(null);
          setIsCartOpen(false);
          setYouSection("support");
          setActiveTab("you");
        }}
        showBackButton={showBackButton}
        onBack={handleBack}
        resolvedTheme={telegram.resolvedTheme}
        onToggleTheme={() => {
          telegram.haptic("light");
          void updateSettings({
            theme: telegram.resolvedTheme === "dark" ? "light" : "dark",
          }).catch((error) => {
            showToast(error.message || "Unable to save settings.");
          });
        }}
        unreadNotifications={unreadCount}
        onOpenAlerts={() => {
          telegram.haptic("light");
          setSelectedProduct(null);
          setIsCartOpen(false);
          setYouSection("alerts");
          setActiveTab("you");
        }}
        cartCount={cartCount}
        onOpenCart={() => {
          telegram.haptic("light");
          setSelectedProduct(null);
          setIsCartOpen(true);
        }}
        onQuickCheckout={() => {
          telegram.haptic("light");
          setSelectedProduct(null);
          setIsCartOpen(true);
        }}
        hideFloatingCartBar={Boolean(selectedProduct) || isCartOpen}
        displayName={state.profile.displayName}
        avatarUrl={telegram.bridge.user?.photo_url}
        language={state.settings.language}
        toastMessage={toastMessage}
      >
        <AnimatePresence mode="wait">
          <motion.div
            initial={{
              opacity: 0,
              y: 6,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
            exit={{
              opacity: 0,
              y: -4,
            }}
            transition={{
              duration: 0.16,
              ease: [0.16, 1, 0.3, 1],
            }}
            key={activeTab}
          >
            {activeTab === "home" && (
              <HomePage
                profile={state.profile}
                featuredItems={featuredItems}
                cart={state.cart}
                unreadCount={unreadCount}
                inquiryCount={state.inquiries.length}
                language={state.settings.language}
                heroNotice={globalSettings?.heroNotice}
                maintenanceMode={globalSettings?.maintenanceMode}
                onSelectProduct={(item) => {
                  telegram.haptic("light");
                  setSelectedProduct(item);
                }}
                onAddToCart={handleAddToCart}
                onNavigate={(tab) => {
                  telegram.haptic("light");
                  setActiveTab(tab);
                }}
              />
            )}
            {activeTab === "search" && (
              <SearchPage
                items={catalogItems}
                categories={categories}
                cart={state.cart}
                language={state.settings.language}
                onSelectProduct={(item) => {
                  telegram.haptic("light");
                  setSelectedProduct(item);
                }}
                onAddToCart={handleAddToCart}
              />
            )}
            {activeTab === "products" && (
              <CatalogPage
                items={catalogItems}
                categories={categories}
                cart={state.cart}
                language={state.settings.language}
                onSelectProduct={(item) => {
                  telegram.haptic("light");
                  setSelectedProduct(item);
                }}
                onAddToCart={handleAddToCart}
              />
            )}
            {activeTab === "orders" && (
              <ActivityHistoryPage
                inquiries={state.inquiries}
                activity={state.activity}
                catalogItems={catalogItems}
                language={state.settings.language}
                onUpdateInquiryStatus={(id, status) => {
                  telegram.haptic("success");
                  void updateInquiryStatus(id, status)
                    .then(() => showToast(`Order updated to ${status}`))
                    .catch((error) => showToast(error.message || "Unable to update order."));
                }}
                onSelectProduct={(item) => {
                  telegram.haptic("light");
                  setSelectedProduct(item);
                }}
                onBrowseProducts={() => {
                  telegram.haptic("light");
                  setActiveTab("products");
                }}
              />
            )}
            {activeTab === "about" && (
              <AboutPage
                language={state.settings.language}
                conciergeLocation={globalSettings?.conciergeLocation}
                supportHours={globalSettings?.supportHours}
                onBrowseProducts={() => {
                  telegram.haptic("light");
                  setActiveTab("products");
                }}
                onContactUs={() => {
                  telegram.haptic("light");
                  setYouSection("support");
                  setActiveTab("you");
                }}
              />
            )}
            {activeTab === "you" && (
              <AccountPage
                profile={state.profile}
                avatarUrl={telegram.bridge.user?.photo_url}
                settings={state.settings}
                notifications={state.notifications}
                supportTickets={state.supportTickets}
                conciergeLocation={globalSettings?.conciergeLocation}
                supportHours={globalSettings?.supportHours}
                userModeration={userModeration}
                telegramValidation={{
                  status: telegram.validationStatus,
                  reason: telegram.validationReason,
                  isTelegramEnv: telegram.bridge.isTelegramEnvironment,
                  platform: telegram.bridge.platform,
                }}
                activeSection={youSection}
                onSectionChange={setYouSection}
                onUpdateProfile={(patch) => {
                  telegram.haptic("success");
                  return updateProfile(patch);
                }}
                onUpdateSettings={(patch) => {
                  telegram.haptic("light");
                  void updateSettings(patch).catch((error) => {
                    showToast(error.message || "Unable to save settings.");
                  });
                }}
                onMarkNotificationRead={(id) => {
                  telegram.haptic("light");
                  void markNotificationRead(id).catch((error) => {
                    showToast(error.message || "Unable to update notification.");
                  });
                }}
                onMarkAllNotificationsRead={() => {
                  telegram.haptic("success");
                  void markAllNotificationsRead()
                    .then(() => showToast("All alerts marked read"))
                    .catch((error) => showToast(error.message || "Unable to update notifications."));
                }}
                onClearReadNotifications={() => {
                  telegram.haptic("light");
                  void clearReadNotifications()
                    .then(() => showToast("Cleared read alerts"))
                    .catch((error) => showToast(error.message || "Unable to clear notifications."));
                }}
                onSubmitSupport={async (input) => {
                  telegram.haptic("success");
                  await submitSupportTicket(input);
                  showToast("Support request sent");
                }}
                onOpenOrders={() => {
                  telegram.haptic("light");
                  setActiveTab("orders");
                }}
                onLogout={() => {
                  telegram.haptic("light");
                  resetAppState();
                  setYouSection("profile");
                  setActiveTab("home");
                  showToast("Session cleared");
                }}
                mapsEnabled={hasMapsKey}
              />
            )}
          </motion.div>
        </AnimatePresence>
        <ProductDetailSheet
          product={selectedProduct}
          cartQuantity={
            selectedProduct
              ? getCartItemQuantity(state.cart, selectedProduct.id)
              : 0
          }
          defaultPhone={state.profile.phone}
          defaultDistrict={state.profile.city}
          defaultLat={state.profile.addressLat}
          defaultLng={state.profile.addressLng}
          defaultPlaceId={state.profile.addressPlaceId}
          defaultAddressNote={state.profile.addressNote}
          language={state.settings.language}
          mapsEnabled={hasMapsKey}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddToCart}
          onSubmitInquiry={(input) => {
            telegram.haptic("success");
            return submitProductInquiry(input).then((refCode) => {
              showToast(`Inquiry ${refCode} submitted`);
              return refCode;
            });
          }}
        />
        <CartSheet
          isOpen={isCartOpen}
          items={state.cart}
          defaultPhone={state.profile.phone}
          defaultDistrict={state.profile.city}
          defaultLat={state.profile.addressLat}
          defaultLng={state.profile.addressLng}
          defaultPlaceId={state.profile.addressPlaceId}
          defaultAddressNote={state.profile.addressNote}
          language={state.settings.language}
          mapsEnabled={hasMapsKey}
          onClose={() => setIsCartOpen(false)}
          onUpdateQuantity={(productId, delta) => {
            telegram.haptic("light");
            updateCartQuantity(productId, delta);
          }}
          onClearCart={() => {
            telegram.haptic("light");
            clearCart();
            showToast("Cart cleared");
          }}
          onBrowseCatalog={() => setActiveTab("products")}
          onSubmitCartInquiry={(input) => {
            telegram.haptic("success");
            return submitCartInquiries(input).then((refs) => {
              showToast(
                `Submitted ${refs.length} cart inquir${refs.length === 1 ? "y" : "ies"}`,
              );
              return refs;
            });
          }}
        />
      </AppShell>
    </>
  );
  if (!hasMapsKey) {
    return appContent;
  }
  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      language={state.settings.language === "km" ? "km" : "en"}
      region="KH"
      libraries={["places", "marker"]}
    >
      {appContent}
    </APIProvider>
  );
}
export { App as default };
