import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  LayoutDashboard,
  Menu,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { getCopy } from "../utils/i18n";
import { BrandLogo } from "./BrandLogo";
function getInitials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
function TopBar({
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
  displayName,
  avatarUrl,
  language = "en",
  marketplaceName = "Cambodia Deals",
  marketplaceLogoUrl,
  isAdmin = false,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const copy = getCopy(language);
  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);
  const initials = getInitials(displayName);
  const isContactActive = activeTab === "you" && activeYouSection === "support";
  const handleMenuNavigate = (action) => {
    setMenuOpen(false);
    action();
  };
  return (
    <>
      <header className="event-marketplace-header sticky top-0 z-40 pt-2 pb-1 px-3 lg:px-6 bg-[#FAF9F7]/85 dark:bg-[#11100E]/85 backdrop-blur-md">
        <div className="event-marketplace-header-inner max-w-5xl mx-auto relative">
          <div className="h-[52px] px-2 sm:px-4 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1 justify-self-start min-w-0">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-label={
                  menuOpen ? "Close navigation menu" : "Open navigation menu"
                }
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800/70 flex items-center justify-center shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#801428]"
              >
                {menuOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
              {showBackButton && !menuOpen && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Go back"
                  className="hidden sm:flex w-9 h-9 rounded-xl text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800/70 items-center justify-center shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#801428]"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleMenuNavigate(() => onSelectTab("home"))}
              aria-label={`${marketplaceName} Home`}
              className="event-brand-button h-10 px-1.5 sm:px-2 rounded-xl hover:opacity-85 flex items-center justify-center transition-opacity focus-visible:outline-2 focus-visible:outline-[#801428]"
            >
              <BrandLogo
                className="w-6 h-6"
                showWordmark
                marketplaceName={marketplaceName}
                logoUrl={marketplaceLogoUrl}
              />
            </button>
            <div className="flex items-center gap-1 sm:gap-2 justify-self-end">
              <button
                type="button"
                onClick={() => handleMenuNavigate(() => onSelectTab("search"))}
                aria-label="Search products"
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-[#801428] ${activeTab === "search" ? "text-[#801428] dark:text-[#E598A5] bg-[#801428]/8 dark:bg-[#9E1C34]/15" : "text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800/70"}`}
              >
                <Search className="w-[19px] h-[19px]" strokeWidth={1.9} />
              </button>
              <button
                type="button"
                onClick={() => handleMenuNavigate(onOpenCart)}
                aria-label={`Open cart (${cartCount} items)`}
                className="relative w-9 h-9 rounded-xl text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800/70 flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-[#801428]"
              >
                <ShoppingBag className="w-[19px] h-[19px]" strokeWidth={1.9} />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#801428] dark:bg-[#9E1C34] text-white text-[10px] font-mono-tabular font-semibold inline-flex items-center justify-center shadow-sm">
                    {cartCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleMenuNavigate(() => onSelectTab("you"))}
                aria-label={
                  unreadNotifications > 0
                    ? `You (${unreadNotifications} unread alerts)`
                    : "You"
                }
                className="relative w-9 h-9 rounded-full flex items-center justify-center transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-[#801428]"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className={`w-8 h-8 rounded-full object-cover ${activeTab === "you" ? "ring-2 ring-[#801428] dark:ring-[#E598A5]" : "ring-1 ring-stone-200 dark:ring-stone-700"}`}
                  />
                ) : (
                  <span
                    className={`w-8 h-8 rounded-full text-[11px] font-display font-semibold flex items-center justify-center ${activeTab === "you" ? "bg-[#801428] text-white dark:bg-[#9E1C34]" : "bg-stone-200 dark:bg-stone-700 text-stone-800 dark:text-stone-100"}`}
                  >
                    {initials}
                  </span>
                )}
                {unreadNotifications > 0 && (
                  <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-[#801428] dark:bg-[#9E1C34] ring-2 ring-white dark:ring-[#191816]" />
                )}
              </button>
            </div>
          </div>
          <AnimatePresence>
            {menuOpen && (
              <motion.nav
                aria-label="Main menu"
                initial={{
                  opacity: 0,
                  y: -8,
                  scale: 0.985,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                }}
                exit={{
                  opacity: 0,
                  y: -6,
                  scale: 0.985,
                }}
                transition={{
                  duration: 0.16,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute left-0 right-0 top-[60px] z-50 rounded-3xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_16px_44px_rgba(0,0,0,0.14)] p-4 sm:p-5"
              >
                <div className="flex flex-col space-y-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleMenuNavigate(() => onSelectTab("home"))
                    }
                    className={`w-full min-h-[46px] px-3 rounded-2xl text-left font-display text-base sm:text-lg font-semibold transition-colors ${activeTab === "home" ? "text-[#801428] dark:text-[#E598A5] bg-[#801428]/[0.05] dark:bg-[#9E1C34]/15" : "text-stone-700 dark:text-stone-200 hover:bg-stone-100/70 dark:hover:bg-stone-800/60"}`}
                  >
                    {copy.menu.home}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleMenuNavigate(() => onSelectTab("products"))
                    }
                    className={`w-full min-h-[46px] px-3 rounded-2xl text-left font-display text-base sm:text-lg font-semibold transition-colors ${activeTab === "products" ? "text-[#801428] dark:text-[#E598A5] bg-[#801428]/[0.05] dark:bg-[#9E1C34]/15" : "text-stone-700 dark:text-stone-200 hover:bg-stone-100/70 dark:hover:bg-stone-800/60"}`}
                  >
                    {copy.menu.allProducts}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleMenuNavigate(() => onSelectTab("about"))
                    }
                    className={`w-full min-h-[46px] px-3 rounded-2xl text-left font-display text-base sm:text-lg font-semibold transition-colors ${activeTab === "about" ? "text-[#801428] dark:text-[#E598A5] bg-[#801428]/[0.05] dark:bg-[#9E1C34]/15" : "text-stone-700 dark:text-stone-200 hover:bg-stone-100/70 dark:hover:bg-stone-800/60"}`}
                  >
                    {copy.menu.about}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMenuNavigate(onOpenContactUs)}
                    className={`w-full min-h-[46px] px-3 rounded-2xl text-left font-display text-base sm:text-lg font-semibold transition-colors ${isContactActive ? "text-[#801428] dark:text-[#E598A5] bg-[#801428]/[0.05] dark:bg-[#9E1C34]/15" : "text-stone-700 dark:text-stone-200 hover:bg-stone-100/70 dark:hover:bg-stone-800/60"}`}
                  >
                    {copy.menu.contactUs}
                  </button>
                  {isAdmin && (
                    <a
                      href="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="mt-2 inline-flex min-h-[46px] w-full items-center gap-3 rounded-2xl border border-[#801428]/15 bg-[#801428]/5 px-3 text-left font-display text-base font-semibold text-[#801428] transition-colors hover:bg-[#801428]/10"
                    >
                      <LayoutDashboard className="h-4 w-4 shrink-0" />
                      <span>Switch to Admin</span>
                    </a>
                  )}
                </div>
              </motion.nav>
            )}
          </AnimatePresence>
        </div>
      </header>
      {menuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-30 bg-stone-950/20 dark:bg-black/45 backdrop-blur-[1px]"
        />
      )}
    </>
  );
}
export { TopBar };
