import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import {
  getBannerSlides,
  getCartItemQuantity,
  getDiscountInfo,
  getNextSlideIndex,
} from "../../utils/catalogLogic";
import { getCopy } from "../../utils/i18n";
import { ToolIllustration } from "../../components/ToolIllustration";
function HomePage({
  featuredItems,
  cart,
  language = "en",
  heroNotice,
  maintenanceMode,
  onSelectProduct,
  onAddToCart,
  onNavigate,
}) {
  const copy = getCopy(language);
  const slides = getBannerSlides(featuredItems);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef(null);
  const swipedRef = useRef(false);
  const safeIndex = slides.length > 0 ? activeSlideIndex % slides.length : 0;
  const activeSlide = slides[safeIndex] ?? null;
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
    if (activeSlide) {
      onSelectProduct(activeSlide);
    }
  };
  return (
    <div className="space-y-8">
      {(maintenanceMode || (heroNotice && heroNotice.trim().length > 0)) && (
        <div className="px-4 py-3 rounded-2xl bg-white dark:bg-[#191816] border border-[#801428]/25 dark:border-[#9E1C34]/40 shadow-[0_4px_14px_rgba(0,0,0,0.05)] text-xs text-stone-800 dark:text-stone-200">
          {maintenanceMode
            ? "Concierge maintenance notice: browsing remains active while new inquiry reviews may take longer."
            : heroNotice}
        </div>
      )}
      <section
        aria-roledescription="carousel"
        aria-label="Featured product banner"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="rounded-2xl overflow-hidden bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_16px_rgba(0,0,0,0.07)]"
      >
        <button
          type="button"
          onClick={handleBannerClick}
          aria-label={
            activeSlide ? `Open ${activeSlide.name}` : "Featured product banner"
          }
          className="group relative block w-full h-[220px] sm:h-[300px] lg:h-[360px] text-left bg-gradient-to-br from-[#801428] via-[#4a1420] to-[#191816] focus-visible:outline-2 focus-visible:outline-[#801428]"
        >
          {activeSlide?.imageUrl && (
            <AnimatePresence mode="wait" initial={false}>
              <motion.img
                src={activeSlide.imageUrl}
                alt={`${activeSlide.name} banner`}
                referrerPolicy="no-referrer"
                initial={{
                  opacity: 0.3,
                  scale: 1.015,
                }}
                animate={{
                  opacity: 1,
                  scale: 1,
                }}
                exit={{
                  opacity: 0.3,
                }}
                transition={{
                  duration: 0.3,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.01] transition-transform duration-500"
                key={activeSlide.imageUrl}
              />
            </AnimatePresence>
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"
          />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 flex items-end justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium text-white/85 tabular-nums">
                {activeSlide
                  ? (() => {
                      const d = getDiscountInfo(activeSlide);
                      return [
                        activeSlide.brand,
                        activeSlide.volume,
                        typeof d.finalPrice === "number"
                          ? `$${d.finalPrice}`
                          : null,
                        d.hasDiscount ? `${d.discountPercent}% OFF` : null,
                      ]
                        .filter(Boolean)
                        .join(" \xB7 ");
                    })()
                  : "Malis Care"}
              </p>
              <h2 className="font-display text-xl sm:text-2xl lg:text-[28px] font-semibold text-white leading-tight truncate">
                {activeSlide ? activeSlide.name : copy.heroTitle}
              </h2>
              <p className="text-xs sm:text-sm text-white/85 line-clamp-1 max-w-xl">
                {activeSlide ? activeSlide.subtitle : copy.heroSubtitle}
              </p>
            </div>
            {slides.length > 1 && (
              <div
                aria-hidden="true"
                className="flex items-center gap-1.5 pb-1 shrink-0"
              >
                {slides.map((slide, idx) => (
                  <span
                    className={`h-1 rounded-full transition-all duration-300 ${idx === safeIndex ? "w-6 bg-white" : "w-2 bg-white/45"}`}
                    key={slide.id}
                  />
                ))}
              </div>
            )}
          </div>
        </button>
      </section>
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
            {copy.featuredTitle}
          </h3>
          <button
            type="button"
            onClick={() => onNavigate("products")}
            className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_2px_10px_rgba(0,0,0,0.05)] text-xs font-medium text-[#801428] dark:text-[#E598A5] hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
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
                className="group rounded-2xl overflow-hidden bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] hover:shadow-[0_6px_18px_rgba(0,0,0,0.09)] hover:border-stone-300 dark:hover:border-stone-700 transition-all flex flex-col"
                key={item.id}
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(item)}
                  className="text-left flex-1 flex flex-col focus-visible:outline-2 focus-visible:outline-[#801428]"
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
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-lg bg-[#801428] dark:bg-[#9E1C34] text-white text-[10px] font-mono-tabular font-semibold tracking-wide shadow-sm">
                        {discount.discountPercent}% OFF
                      </span>
                    )}
                  </div>
                  <div className="px-3.5 pt-3 pb-1 w-full space-y-0.5">
                    {item.brand && (
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#801428] dark:text-[#E598A5] truncate">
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
                          className={`font-semibold ${discount.hasDiscount ? "text-[#801428] dark:text-[#E598A5]" : "text-stone-900 dark:text-stone-100"}`}
                        >
                          ${discount.finalPrice}
                        </span>
                        {discount.hasDiscount &&
                          typeof discount.originalPrice === "number" && (
                            <span className="ml-1.5 text-[11px] line-through text-stone-400 dark:text-stone-500">
                              ${discount.originalPrice}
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
                    className={`h-9 min-w-[38px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1 text-xs font-mono-tabular font-semibold transition-all shrink-0 ${qty > 0 ? "bg-[#801428] text-white dark:bg-[#9E1C34] shadow-[0_4px_12px_rgba(128,20,40,0.22)]" : "bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-700/80 text-stone-800 dark:text-stone-100 shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:bg-[#801428] hover:text-white hover:border-[#801428] dark:hover:bg-[#9E1C34] dark:hover:text-white dark:hover:border-[#9E1C34]"}`}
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
      </section>
    </div>
  );
}
export { HomePage };
