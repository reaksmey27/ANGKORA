import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import {
  filterCatalogItems,
  getCartItemQuantity,
  getDiscountInfo,
} from "../../../utils/catalogLogic";
import { getCopy } from "../../../utils/i18n";
import { getCategoryDisplayName } from "../../../utils/categoryDisplay";
import { formatMarketplaceCurrency } from "../../../utils/marketplaceSettings";
import { ToolIllustration } from "../../../components/ToolIllustration";
function CatalogPage({
  items,
  categories,
  cart,
  language = "en",
  currencySettings,
  onSelectProduct,
  onAddToCart,
}) {
  const copy = getCopy(language);
  const [category, setCategory] = useState("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const categoryTabs = [
    {
      id: "all",
      label: copy.common.all,
    },
    ...(categories ?? [])
      .filter((c) => c.isActive !== false)
      .map((c) => ({
        id: c.slug,
      label: getCategoryDisplayName(c, language),
      imageUrl: c.imageUrl,
      })),
  ];
  useEffect(() => {
    if (
    category !== "all" &&
    !(categories ?? []).some(
      (item) => item.slug === category && item.isActive !== false,
    )
    ) {
    setCategory("all");
    }
  }, [categories, category]);
  const brandNames = Array.from(
    new Set(items.map((item) => item.brand).filter((b) => Boolean(b))),
  );
  const filtered = filterCatalogItems(items, category, searchQuery).filter(
    (item) => brandFilter === "all" || item.brand === brandFilter,
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Product categories"
          className="event-category-tabs inline-flex items-center gap-1 p-1 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.05)] overflow-x-auto self-start max-w-full"
        >
          {categoryTabs.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${active ? "bg-[#059669] dark:bg-[#047857] text-white shadow-xs" : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-100/70 dark:hover:bg-stone-800/60"}`}
                key={cat.id}
              >
                {cat.imageUrl && (
                  <img
                    src={cat.imageUrl}
                    alt=""
                    className="h-5 w-5 rounded-full object-cover"
                  />
                )}
                {cat.label}
              </button>
            );
          })}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search Malis luxury products"
            placeholder={copy.common.searchPlaceholder}
            className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.04)] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
          />
        </div>
      </div>
      {brandNames.length > 1 && (
        <div
          aria-label="Filter by luxury brand"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          <button
            type="button"
            onClick={() => setBrandFilter("all")}
            className={`min-h-[34px] px-3 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${brandFilter === "all" ? "bg-stone-900 text-white border-stone-900 dark:bg-stone-100 dark:text-stone-900 dark:border-stone-100" : "bg-white dark:bg-[#191816] border-stone-200/90 dark:border-stone-800/90 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"}`}
          >
            {copy.common.all}
          </button>
          {brandNames.map((brand) => {
            const active = brandFilter === brand;
            return (
              <button
                type="button"
                onClick={() => setBrandFilter(active ? "all" : brand)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${active ? "bg-stone-900 text-white border-stone-900 dark:bg-stone-100 dark:text-stone-900 dark:border-stone-100" : "bg-white dark:bg-[#191816] border-stone-200/90 dark:border-stone-800/90 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"}`}
                key={brand}
              >
                {brand}
              </button>
            );
          })}
        </div>
      )}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] text-center space-y-3">
          <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
            {copy.common.noProductsFound}
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory("all");
              setBrandFilter("all");
              setSearchQuery("");
            }}
            className="min-h-[44px] px-5 py-2 rounded-2xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-xs font-medium shadow-[0_4px_14px_rgba(5,150,105,0.2)] transition-colors"
          >
            {copy.common.showAllProducts}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => {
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
                  <div className="px-4 pt-3.5 pb-1 space-y-1 w-full">
                    {item.brand && (
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#059669] dark:text-[#6EE7B7]">
                        {item.brand}
                      </p>
                    )}
                    <h3 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                      {item.name}
                    </h3>
                    <p className="text-xs text-stone-600 dark:text-stone-300 line-clamp-1">
                      {item.subtitle}
                    </p>
                  </div>
                </button>
                <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2">
                  <p className="text-xs text-stone-500 dark:text-stone-400 truncate font-mono-tabular">
                    {typeof discount.finalPrice === "number" && (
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
                      </>
                    )}
                    <span>
                      {typeof discount.finalPrice === "number" ? " \xB7 " : ""}
                      {item.volume}
                      {" \xB7 "}
                      {item.availability}
                    </span>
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
      )}
    </div>
  );
}
export { CatalogPage };
