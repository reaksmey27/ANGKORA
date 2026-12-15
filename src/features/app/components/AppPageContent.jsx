import { AnimatePresence, motion } from "motion/react";
import { AccountPage } from "../../account";
import { AboutPage } from "../../about";
import { CatalogPage, HomePage, SearchPage } from "../../catalog";
import { ActivityHistoryPage } from "../../orders";

function AppPageContent({
  appState,
  navigation,
  telegram,
  showToast,
  unreadCount,
  mapsEnabled,
  onAddToCart,
  activeEvent = appState.activeEvent,
  marketplaceSettings,
  isAdmin = false,
}) {
  const {
    state,
    catalogItems,
    categories,
    banners,
    globalSettings,
    userModeration,
  } =
    appState;
  const language = state.settings.language;
  const eventFeaturedItems = activeEvent?.selectedProductIds?.length
    ? catalogItems.filter((item) =>
        activeEvent.selectedProductIds.includes(item.id),
      )
    : [];
  const selectedFeaturedItems =
    eventFeaturedItems.length > 0
      ? eventFeaturedItems
      : Array.isArray(marketplaceSettings?.featuredProductIds)
        ? catalogItems.filter((item) =>
            marketplaceSettings.featuredProductIds.includes(item.id),
          )
        : catalogItems.filter((item) => item.featured);
  // Keep the homepage useful when no products have been explicitly featured.
  const featuredItems =
    selectedFeaturedItems.length > 0 ? selectedFeaturedItems : catalogItems;
  const selectProduct = (item) => {
    telegram.haptic("light");
    navigation.setSelectedProduct(item);
  };
  const navigateTo = (tab) => {
    telegram.haptic("light");
    navigation.setActiveTab(tab);
  };
  const showError = (promise, fallback) => {
    void promise.catch((error) => showToast(error?.message || fallback));
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        key={navigation.activeTab}
      >
        {navigation.activeTab === "home" && (
          <HomePage
            profile={state.profile}
            featuredItems={featuredItems}
            categories={categories}
            banners={banners}
            activeEvent={activeEvent}
            cart={state.cart}
            unreadCount={unreadCount}
            inquiryCount={state.inquiries.length}
            language={language}
            heroNotice={globalSettings?.heroNotice}
            maintenanceMode={globalSettings?.maintenanceMode}
            marketplaceName={marketplaceSettings?.marketplaceName}
            homepageSections={marketplaceSettings?.homepageSections}
            showHomepageBanners={marketplaceSettings?.showHomepageBanners}
            currencySettings={marketplaceSettings}
            onSelectProduct={selectProduct}
            onAddToCart={onAddToCart}
            onNavigate={navigateTo}
          />
        )}
        {navigation.activeTab === "search" && (
          <SearchPage
            items={catalogItems}
            categories={categories}
            cart={state.cart}
            language={language}
            currencySettings={marketplaceSettings}
            onSelectProduct={selectProduct}
            onAddToCart={onAddToCart}
          />
        )}
        {navigation.activeTab === "products" && (
          <CatalogPage
            items={catalogItems}
            categories={categories}
            cart={state.cart}
            language={language}
            currencySettings={marketplaceSettings}
            onSelectProduct={selectProduct}
            onAddToCart={onAddToCart}
          />
        )}
        {navigation.activeTab === "orders" && (
          <ActivityHistoryPage
            inquiries={state.inquiries}
            activity={state.activity}
            catalogItems={catalogItems}
            language={language}
            currencySettings={marketplaceSettings}
            onUpdateInquiryStatus={(id, status) => {
              telegram.haptic("success");
              void appState.updateInquiryStatus(id, status)
                .then(() => showToast(`Order updated to ${status}`))
                .catch((error) =>
                  showToast(error.message || "Unable to update order."),
                );
            }}
            onSelectProduct={selectProduct}
            onBrowseProducts={() => navigateTo("products")}
          />
        )}
        {navigation.activeTab === "about" && (
          <AboutPage
            language={language}
            conciergeLocation={globalSettings?.conciergeLocation}
            supportHours={globalSettings?.supportHours}
            marketplaceName={marketplaceSettings?.marketplaceName}
            marketplaceDescription={marketplaceSettings?.marketplaceDescription}
            contactEmail={marketplaceSettings?.contactEmail}
            contactPhone={marketplaceSettings?.contactPhone}
            contactTelegram={marketplaceSettings?.contactTelegram}
            onBrowseProducts={() => navigateTo("products")}
            onContactUs={() => {
              navigation.setYouSection("support");
              navigation.setActiveTab("you");
            }}
          />
        )}
        {navigation.activeTab === "you" && (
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
            activeSection={navigation.youSection}
            onSectionChange={navigation.setYouSection}
            onUpdateProfile={(patch) => {
              telegram.haptic("success");
              return appState.updateProfile(patch);
            }}
            onUpdateSettings={(patch) => {
              telegram.haptic("light");
              showError(
                appState.updateSettings(patch),
                "Unable to save settings.",
              );
            }}
            onMarkNotificationRead={(id) => {
              telegram.haptic("light");
              showError(
                appState.markNotificationRead(id),
                "Unable to update notification.",
              );
            }}
            onMarkAllNotificationsRead={() => {
              telegram.haptic("success");
              void appState.markAllNotificationsRead()
                .then(() => showToast("All alerts marked read"))
                .catch((error) =>
                  showToast(error.message || "Unable to update notifications."),
                );
            }}
            onClearReadNotifications={() => {
              telegram.haptic("light");
              void appState.clearReadNotifications()
                .then(() => showToast("Cleared read alerts"))
                .catch((error) =>
                  showToast(error.message || "Unable to clear notifications."),
                );
            }}
            onSubmitSupport={async (input) => {
              telegram.haptic("success");
              await appState.submitSupportTicket(input);
              showToast("Support request sent");
            }}
            onOpenOrders={() => navigation.setActiveTab("orders")}
            onLogout={() => {
              telegram.haptic("light");
              appState.resetAppState();
              navigation.setYouSection("profile");
              navigation.setActiveTab("home");
              showToast("Session cleared");
            }}
            mapsEnabled={mapsEnabled}
            isAdmin={isAdmin}
          />
        )}
      </motion.div>
    </AnimatePresence>
  );
}

export { AppPageContent };
