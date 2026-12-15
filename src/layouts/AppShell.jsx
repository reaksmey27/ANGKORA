import { AnimatePresence, motion } from "motion/react";
import { ShoppingCart } from "lucide-react";
import { getCopy } from "../utils/i18n";
import { TopBar } from "../components/TopBar";
import { BottomNav } from "../components/BottomNav";
function AppShell({
  activeTab,
  activeYouSection,
  onSelectTab,
  onOpenContactUs,
  showBackButton,
  onBack,
  resolvedTheme,
  onToggleTheme,
  unreadNotifications,
  onOpenAlerts,
  cartCount,
  onOpenCart,
  onQuickCheckout,
  hideFloatingCartBar = false,
  displayName,
  avatarUrl,
  language,
  marketplaceName,
  marketplaceLogoUrl,
  isAdmin,
  toastMessage,
  children,
}) {
  const showFloatingCart = cartCount > 0 && !hideFloatingCartBar;
  const copy = getCopy(language);
  return (
    <div className="event-marketplace-root min-h-screen bg-[#FAF9F7] text-stone-900 dark:bg-[#11100E] dark:text-stone-100 transition-colors">
      <div className="event-marketplace-scene" aria-hidden="true" />
      <div className="event-decoration-overlay" aria-hidden="true">
        {Array.from({ length: 18 }, (_, index) => (
          <span key={index} style={{ "--flake-index": index }}>❄</span>
        ))}
      </div>
      <TopBar
        activeTab={activeTab}
        activeYouSection={activeYouSection}
        onSelectTab={onSelectTab}
        onOpenContactUs={onOpenContactUs}
        showBackButton={showBackButton}
        onBack={onBack}
        resolvedTheme={resolvedTheme}
        onToggleTheme={onToggleTheme}
        unreadNotifications={unreadNotifications}
        onOpenAlerts={onOpenAlerts}
        cartCount={cartCount}
        onOpenCart={onOpenCart}
        displayName={displayName}
        avatarUrl={avatarUrl}
        language={language}
        marketplaceName={marketplaceName}
        marketplaceLogoUrl={marketplaceLogoUrl}
        isAdmin={isAdmin}
      />
      <div
        className={`event-marketplace-content max-w-5xl mx-auto px-3 lg:px-6 pt-4 flex flex-col lg:flex-row gap-8 transition-[padding] ${showFloatingCart ? "pb-40 lg:pb-24" : "pb-24 lg:pb-12"}`}
      >
        <BottomNav
          activeTab={activeTab}
          onSelectTab={onSelectTab}
          unreadNotifications={unreadNotifications}
          displayName={displayName}
          avatarUrl={avatarUrl}
          language={language}
        />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
      <AnimatePresence>
        {showFloatingCart && (
          <motion.div
            initial={{
              opacity: 0,
              y: 12,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
            exit={{
              opacity: 0,
              y: 12,
            }}
            transition={{
              duration: 0.18,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="fixed bottom-[70px] lg:bottom-6 left-0 right-0 z-30 pointer-events-none"
          >
            <div className="max-w-5xl mx-auto px-3 lg:px-6 flex flex-col lg:flex-row gap-8">
              <div
                className="hidden lg:block w-52 shrink-0"
                aria-hidden="true"
              />
              <div
                role="region"
                aria-label="Quick cart actions"
                className="flex-1 min-w-0 flex items-center gap-2.5 pointer-events-auto"
              >
                <button
                  type="button"
                  onClick={onQuickCheckout}
                  className="flex-1 h-[52px] px-6 rounded-2xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white font-display text-sm sm:text-base font-semibold shadow-[0_6px_18px_rgba(5,150,105,0.24)] transition-colors whitespace-nowrap"
                >
                  {copy.common.quickCheckout}
                </button>
                <button
                  type="button"
                  onClick={onOpenCart}
                  aria-label={`View cart (${cartCount} items)`}
                  className="relative w-[52px] h-[52px] rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-700/80 text-stone-900 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.08)] transition-colors shrink-0"
                >
                  <ShoppingCart className="w-5 h-5" />
                  <span className="absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#059669] dark:bg-[#047857] text-white text-xs font-mono-tabular font-semibold inline-flex items-center justify-center shadow-sm">
                    {cartCount}
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900 text-xs font-medium shadow-lg max-w-[90vw] whitespace-nowrap transition-all ${showFloatingCart ? "bottom-[134px] lg:bottom-[92px]" : "bottom-[74px] lg:bottom-6"}`}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
export { AppShell };
