import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import {
  getCartItemQuantity,
  getDiscountInfo,
  getHomepageSlides,
  getNextSlideIndex,
} from "../../../utils/catalogLogic";
import { getCopy } from "../../../utils/i18n";
import { ToolIllustration } from "../../../components/ToolIllustration";
import { normalizeEventTheme } from "../../../utils/eventThemes";
import { getCategoryDisplayName } from "../../../utils/categoryDisplay";
import { formatMarketplaceCurrency } from "../../../utils/marketplaceSettings";

function getSafeBannerDestination(destination) {
  const value = destination?.trim();
  if (!value) return null;
  if (value.startsWith("/")) {
    if (value.startsWith("//") || value.includes("\\")) return null;
    return { href: value, external: false };
  }
  try {
    const url = new URL(value);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return { href: url.toString(), external: true };
  } catch {
    return null;
  }
}

function HomePage({
  featuredItems,
  categories = [],
  banners = [],
  activeEvent = null,
  cart,
  language = "en",
  heroNotice,
  maintenanceMode,
  marketplaceName = "Cambodia Deals",
  homepageSections = {},
  showHomepageBanners = true,
  currencySettings,
  onSelectProduct,
  onAddToCart,
  onNavigate,
}) {
  const copy = getCopy(language);
  const managedBanners = Array.isArray(banners) ? banners : [];
  const eventTheme = activeEvent
    ? normalizeEventTheme(activeEvent.themeSettings)
    : null;
  const eventBanner = activeEvent
    ? [{
        id: `event-${activeEvent.id}`,
        title: activeEvent.name,
        titleKm: activeEvent.nameKm,
        description:
          language === "km"
            ? activeEvent.descriptionKm || activeEvent.description
            : activeEvent.description,
        desktopImageUrl: activeEvent.bannerImageUrl,
        mobileImageUrl: activeEvent.bannerImageUrl,
        destinationUrl: null,
        isEventBanner: true,
      }]
    : [];
  const homepageBanners = showHomepageBanners
    ? [...eventBanner, ...managedBanners]
    : [];
  const showHero =
    homepageSections.heroBanner !== false && showHomepageBanners !== false;
  const showCategories = homepageSections.categories !== false;
  const showFeaturedProducts = homepageSections.featuredProducts !== false;
  const hasManagedBanners = homepageBanners.length > 0;
  const slides = getHomepageSlides(homepageBanners, featuredItems);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef(null);
  const swipedRef = useRef(false);
  const safeIndex = slides.length > 0 ? activeSlideIndex % slides.length : 0;
  const activeSlide = slides[safeIndex] ?? null;
  const activeBanner = hasManagedBanners ? activeSlide : null;
  const activeProduct = hasManagedBanners ? null : activeSlide;
  const bannerDestination = getSafeBannerDestination(
    activeBanner?.destinationUrl,
  );
  const bannerImageUrl =
    activeBanner?.desktopImageUrl ||
    activeBanner?.mobileImageUrl ||
    activeProduct?.imageUrl;
  const mobileBannerImageUrl =
    activeBanner?.mobileImageUrl || bannerImageUrl;
  const activeTitle = activeBanner
    ? language === "km"
      ? activeBanner.titleKm || activeBanner.title
      : activeBanner.title
    : activeProduct?.name || copy.heroTitle;
  const activeDescription = activeBanner
    ? activeBanner.description
    : activeProduct
      ? activeProduct.subtitle
      : copy.heroSubtitle;
  const stepSlide = useCallback(
    (delta) => {
      if (slides.length <= 1) return;
      setActiveSlideIndex((prev) =>
        getNextSlideIndex(prev, slides.length, delta),
      );
    },
    [slides.length],
  );
  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveSlideIndex((prev) => getNextSlideIndex(prev, slides.length, 1));
    }, 4500);
    return () => window.clearInterval(timer);
  }, [slides.length, isPaused]);
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    swipedRef.current = false;
    setIsPaused(true);
  };
  const handleTouchEnd = (e) => {
    const startX = touchStartX.current;
    const endX = e.changedTouches[0]?.clientX ?? null;
    touchStartX.current = null;
    setIsPaused(false);
    if (startX === null || endX === null) return;
    const deltaX = endX - startX;
    if (Math.abs(deltaX) >= 40) {
      swipedRef.current = true;
      stepSlide(deltaX < 0 ? 1 : -1);
    }
  };
  const handleBannerClick = () => {
    if (swipedRef.current) {
      swipedRef.current = false;
      return;
    }
    if (activeProduct) {
      onSelectProduct(activeProduct);
    }
  };
  const handleBannerLinkClick = (event) => {
    if (swipedRef.current) {
      swipedRef.current = false;
      event.preventDefault();
    }
  };
  const slideContent = (
    <>
      {bannerImageUrl && (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            initial={{ opacity: 0.3, scale: 1.015 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.3 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 z-0"
            key={`${bannerImageUrl}-${mobileBannerImageUrl}`}
          >
            <picture>
              {activeBanner && mobileBannerImageUrl && (
                <source
                  media="(max-width: 639px)"
                  srcSet={mobileBannerImageUrl}
                />
              )}
              <img
                src={bannerImageUrl}
                alt={activeTitle}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.01]"
              />
            </picture>
          </motion.div>
        </AnimatePresence>
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[1] bg-gradient-to-t from-black/75 via-black/20 to-transparent"
      />
      <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 p-5 sm:p-7">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium text-white/85 tabular-nums">
            {activeProduct
              ? (() => {
                  const discount = getDiscountInfo(activeProduct);
                  return [
                    activeProduct.brand,
                    activeProduct.volume,
                    typeof discount.finalPrice === "number"
                      ? formatMarketplaceCurrency(
                          discount.finalPrice,
                          currencySettings,
                          language === "km" ? "km-KH" : "en-US",
                        )
                      : null,
                    discount.hasDiscount
                      ? `${discount.discountPercent}% OFF`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" \xB7 ");
                })()
              : activeBanner?.destinationUrl
                ? "Promotion"
                : activeBanner
                  ? ""
                  : marketplaceName}
          </p>
          <h2 className="truncate font-display text-xl font-semibold leading-tight text-white sm:text-2xl lg:text-[28px]">
            {activeTitle}
          </h2>
          {activeDescription && (
            <p className="line-clamp-2 max-w-xl text-xs text-white/85 sm:text-sm">
              {activeDescription}
            </p>
          )}
        </div>
        {slides.length > 1 && (
          <div
            aria-hidden="true"
            className="flex shrink-0 items-center gap-1.5 pb-1"
          >
            {slides.map((slide, index) => (
              <span
                className={`h-1 rounded-full transition-all duration-300 ${
                  index === safeIndex ? "w-6 bg-white" : "w-2 bg-white/45"
                }`}
                key={slide.id}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
  const carouselClassName =
    "event-carousel-slide group relative isolate block h-[220px] w-full bg-gradient-to-br from-[#059669] via-[#064e3b] to-[#191816] text-left focus-visible:outline-2 focus-visible:outline-[#059669] sm:h-[300px] lg:h-[360px]";
  return (
    <div className="space-y-8">
      {(maintenanceMode || (heroNotice && heroNotice.trim().length > 0)) && (
        <div className="px-4 py-3 rounded-2xl bg-white dark:bg-[#191816] border border-[#059669]/25 dark:border-[#047857]/40 shadow-[0_4px_14px_rgba(0,0,0,0.05)] text-xs text-stone-800 dark:text-stone-200">
          {maintenanceMode
            ? "Concierge maintenance notice: browsing remains active while new inquiry reviews may take longer."
            : heroNotice}
        </div>
      )}
      {showHero && <section
        aria-roledescription="carousel"
        aria-label={activeBanner ? "Event and promotional banners" : "Featured product banner"}
        data-event-decoration={eventTheme?.decoration ?? "none"}
        data-event-banner={eventTheme?.homepageBanner ?? "overlay"}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="event-theme-banner rounded-2xl overflow-hidden bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_16px_rgba(0,0,0,0.07)]"
      >
        {bannerDestination ? (
          <a
            href={bannerDestination.href}
            target={bannerDestination.external ? "_blank" : undefined}
            rel={bannerDestination.external ? "noopener noreferrer" : undefined}
            onClick={handleBannerLinkClick}
            aria-label={`Open ${activeTitle}`}
            className={carouselClassName}
          >
            {slideContent}
          </a>
        ) : activeProduct ? (
          <button
            type="button"
            onClick={handleBannerClick}
            aria-label={`Open ${activeTitle}`}
            className={carouselClassName}
          >
            {slideContent}
          </button>
        ) : (
          <div
            role="group"
            aria-label={activeTitle}
            className={carouselClassName}
          >
            {slideContent}
          </div>
        )}
      </section>}
      {showCategories && categories.length > 0 && (
        <section className="event-category-shortcuts space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
              {language === "km" ? "ទិញតាមប្រភេទ" : "Shop by category"}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("products")}
              className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 text-xs font-medium text-[#059669] dark:text-[#6EE7B7]"
            >
              {copy.common.viewAll}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => (
              <button
                type="button"
                key={category.id}
                onClick={() => onNavigate("products")}
                className="event-category-card flex min-h-16 items-center gap-3 overflow-hidden rounded-2xl border border-stone-200/90 bg-white px-3 py-2.5 text-left shadow-[0_3px_12px_rgba(0,0,0,0.04)] transition-colors hover:bg-stone-50 dark:border-stone-800/90 dark:bg-[#191816] dark:hover:bg-stone-800/70"
              >
                {category.imageUrl && (
                  <img
                    src={category.imageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 shrink-0 rounded-xl object-cover"
                  />
                )}
                <span className="min-w-0 truncate text-xs font-semibold text-stone-800 dark:text-stone-100 sm:text-sm">
                  {getCategoryDisplayName(category, language)}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
      {showFeaturedProducts && <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
            {copy.featuredTitle}
          </h3>
          <button
            type="button"
            onClick={() => onNavigate("products")}
            className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_2px_10px_rgba(0,0,0,0.05)] text-xs font-medium text-[#059669] dark:text-[#6EE7B7] hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
          >
            {copy.common.viewAll}
          </button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {featuredItems.slice(0, 4).map((item) => {
            const qty = getCartItemQuantity(cart, item.id);
            const discount = getDiscountInfo(item);
            return (
              <article
                className="event-product-card group rounded-2xl overflow-hidden bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] hover:shadow-[0_6px_18px_rgba(0,0,0,0.09)] hover:border-stone-300 dark:hover:border-stone-700 transition-all flex flex-col"
                key={item.id}
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(item)}
                  className="text-left flex-1 flex flex-col focus-visible:outline-2 focus-visible:outline-[#059669]"
                >
                  <div className="relative aspect-[4/3] w-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    ) : (
                      item.illustrationKey && (
                        <ToolIllustration kind={item.illustrationKey} />
                      )
                    )}
                    {discount.hasDiscount && (
                      <span className="event-promo-badge absolute top-2.5 left-2.5 px-2 py-0.5 rounded-lg bg-[#059669] dark:bg-[#047857] text-white text-[10px] font-mono-tabular font-semibold tracking-wide shadow-sm">
                        {discount.discountPercent}% OFF
                      </span>
                    )}
                  </div>
                  <div className="px-3.5 pt-3 pb-1 w-full space-y-0.5">
                    {item.brand && (
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#059669] dark:text-[#6EE7B7] truncate">
                        {item.brand}
                      </p>
                    )}
                    <h4 className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100 line-clamp-1">
                      {item.name}
                    </h4>
                  </div>
                </button>
                <div className="px-3.5 pb-3.5 pt-1 flex items-center justify-between gap-2">
                  <p className="text-xs text-stone-600 dark:text-stone-300 font-mono-tabular truncate">
                    {typeof discount.finalPrice === "number" ? (
                      <>
                        <span
                          className={`font-semibold ${discount.hasDiscount ? "text-[#059669] dark:text-[#6EE7B7]" : "text-stone-900 dark:text-stone-100"}`}
                        >
                          {formatMarketplaceCurrency(
                            discount.finalPrice,
                            currencySettings,
                            language === "km" ? "km-KH" : "en-US",
                          )}
                        </span>
                        {discount.hasDiscount &&
                          typeof discount.originalPrice === "number" && (
                            <span className="ml-1.5 text-[11px] line-through text-stone-400 dark:text-stone-500">
                              {formatMarketplaceCurrency(
                                discount.originalPrice,
                                currencySettings,
                                language === "km" ? "km-KH" : "en-US",
                              )}
                            </span>
                          )}
                        <span className="text-stone-400 dark:text-stone-500">
                          {" \xB7 "}
                          {item.volume}
                        </span>
                      </>
                    ) : (
                      item.volume
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => onAddToCart(item)}
                    aria-label={`Add ${item.name} to cart`}
                    className={`h-9 min-w-[38px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1 text-xs font-mono-tabular font-semibold transition-all shrink-0 ${qty > 0 ? "bg-[#059669] text-white dark:bg-[#047857] shadow-[0_4px_12px_rgba(5,150,105,0.22)]" : "bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-700/80 text-stone-800 dark:text-stone-100 shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:bg-[#059669] hover:text-white hover:border-[#059669] dark:hover:bg-[#047857] dark:hover:text-white dark:hover:border-[#047857]"}`}
                  >
                    {qty > 0 && <span>{qty}</span>}
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        {featuredItems.length === 0 && (
          <p className="col-span-full p-8 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 text-center text-sm text-stone-500 dark:text-stone-400">
            {copy.common.noProductsFound}
          </p>
        )}
      </section>}
    </div>
  );
}
export { HomePage };
