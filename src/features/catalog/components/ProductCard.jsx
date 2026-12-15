import { Plus } from "lucide-react";
import { ToolIllustration } from "../../../components/ToolIllustration";
import { getDiscountInfo } from "../../../utils/catalogLogic";
import { formatMarketplaceCurrency } from "../../../utils/marketplaceSettings";

function ProductCard({
  item,
  quantity = 0,
  language = "en",
  currencySettings,
  onSelect,
  onAdd,
}) {
  const discount = getDiscountInfo(item);
  const images = [...new Set([...(item.imageUrls || []), item.imageUrl].filter(Boolean))];
  const soldOut = /out of stock|sold out|unavailable/i.test(item.availability || "");

  return (
    <article className="event-product-card group relative isolate aspect-square min-w-0 overflow-hidden rounded-3xl bg-stone-200 shadow-sm transition-shadow hover:shadow-lg dark:bg-stone-800">
      <button
        type="button"
        onClick={() => onSelect(item)}
        aria-label={`View ${item.name}`}
        className="absolute inset-0 h-full w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669]"
      >
        {images[0] ? (
          <img
            src={images[0]}
            alt={item.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : item.illustrationKey ? (
          <div className="absolute inset-0 [&>svg]:h-full [&>svg]:w-full">
            <ToolIllustration kind={item.illustrationKey} />
          </div>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-stone-200 to-stone-400 dark:from-stone-700 dark:to-stone-900" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

        {discount.hasDiscount && (
          <span className="event-promo-badge absolute left-3 top-3 rounded-lg bg-[#059669] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white shadow dark:bg-[#047857]">
            {discount.discountPercent}% OFF
          </span>
        )}
        {images.length > 1 && (
          <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
            1/{images.length}
          </span>
        )}
        {soldOut && (
          <span className="absolute right-3 top-3 rounded-lg bg-stone-700/80 px-2.5 py-1.5 text-[10px] font-semibold text-white backdrop-blur-sm">
            Out of Stock
          </span>
        )}

        <div className="absolute inset-x-0 bottom-0 px-3 pb-3 pr-14 text-white sm:px-4 sm:pb-4 sm:pr-16">
          {item.brand && (
            <p className="mb-0.5 truncate text-[9px] font-semibold uppercase tracking-wider text-white/75 sm:text-[10px]">
              {item.brand}
            </p>
          )}
          <h3 className="line-clamp-2 text-sm font-bold leading-tight drop-shadow sm:text-base">
            {item.name}
          </h3>
          {typeof discount.finalPrice === "number" && (
            <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 font-semibold text-white">
              <span className="text-sm sm:text-base">
                {formatMarketplaceCurrency(
                  discount.finalPrice,
                  currencySettings,
                  language === "km" ? "km-KH" : "en-US",
                )}
              </span>
              {discount.hasDiscount && typeof discount.originalPrice === "number" && (
                <span className="text-[10px] font-medium text-white/65 line-through sm:text-xs">
                  {formatMarketplaceCurrency(
                    discount.originalPrice,
                    currencySettings,
                    language === "km" ? "km-KH" : "en-US",
                  )}
                </span>
              )}
            </p>
          )}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onAdd(item)}
        aria-label={`Add ${item.name} to cart`}
        disabled={soldOut}
        className={`absolute bottom-3 right-3 z-30 inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-full border-2 border-white bg-[#059669] text-white shadow-[0_3px_12px_rgba(0,0,0,0.35)] ring-1 ring-black/10 transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-60 sm:bottom-4 sm:right-4 sm:h-11 sm:min-w-11 ${quantity > 0 ? "px-2.5" : ""}`}
      >
        {quantity > 0 && <span className="text-xs font-semibold">{quantity}</span>}
        <Plus className="h-5 w-5" strokeWidth={2.75} />
      </button>
    </article>
  );
}

export { ProductCard };
