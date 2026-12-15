import { ProductCard } from "../components/ProductCard";
import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import {
  filterCatalogItems,
  getCartItemQuantity,
} from "../../../utils/catalogLogic";
import { getCopy } from "../../../utils/i18n";
import { getCategoryDisplayName } from "../../../utils/categoryDisplay";
function SearchPage({
  items,
  categories,
  cart,
  language = "en",
  currencySettings,
  onSelectProduct,
  onAddToCart,
}) {
  const copy = getCopy(language);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const categoryOptions = useMemo(() => {
    return [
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
  }, [categories, copy.common.all, language]);
  useEffect(() => {
    if (
      selectedCategory !== "all" &&
      !(categories ?? []).some(
        (category) =>
          category.slug === selectedCategory && category.isActive !== false,
      )
    ) {
      setSelectedCategory("all");
    }
  }, [categories, selectedCategory]);
  const popularTerms = useMemo(
    () =>
      Array.from(
        new Set(items.map((item) => item.brand).filter(Boolean)),
      ).slice(0, 8),
    [items],
  );
  const results = useMemo(
    () => filterCatalogItems(items, selectedCategory, query),
    [items, selectedCategory, query],
  );
  const hasActiveFilter = query.trim().length > 0 || selectedCategory !== "all";
  return (
    <div className="space-y-5">
      <section className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] space-y-3.5">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search products and details"
            placeholder={copy.search.placeholder}
            className="w-full min-h-[46px] pl-10 pr-10 rounded-2xl bg-stone-50 dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search query"
              className="w-8 h-8 rounded-xl text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-100 hover:bg-stone-200/70 dark:hover:bg-stone-800 flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="event-category-tabs flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {categoryOptions.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(cat.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${active ? "bg-[#059669] border-[#059669] text-white dark:bg-[#047857] dark:border-[#047857] shadow-xs" : "bg-stone-50 dark:bg-stone-900 border-stone-200/80 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"}`}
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
        {popularTerms.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-stone-100 dark:border-stone-800/80">
            <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 mr-1">
              {copy.search.popular}
            </span>
            {popularTerms.map((term) => {
              const isSelected =
                query.trim().toLowerCase() === term.toLowerCase();
              return (
                <button
                  type="button"
                  onClick={() => setQuery(isSelected ? "" : term)}
                  className={`min-h-[32px] px-3 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${isSelected ? "bg-[#059669] text-white dark:bg-[#047857]" : "bg-stone-100/80 dark:bg-stone-800/80 text-stone-700 dark:text-stone-300 hover:bg-stone-200/80 dark:hover:bg-stone-700/80"}`}
                  key={term}
                >
                  {term}
                </button>
              );
            })}
          </div>
        )}
      </section>
      <div className="flex items-center justify-between gap-3 px-0.5">
        <h2 className="font-display text-sm sm:text-base font-semibold text-stone-900 dark:text-stone-100">
          {hasActiveFilter
            ? `${copy.search.results} (${results.length})`
            : `${copy.search.allProducts} (${results.length})`}
        </h2>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setSelectedCategory("all");
            }}
            className="text-xs font-medium text-[#059669] dark:text-[#6EE7B7] hover:underline"
          >
            {copy.common.resetFilters}
          </button>
        )}
      </div>
      {results.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] text-center space-y-3">
          <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
            {items.length === 0
              ? copy.common.noProductsFound
              : [copy.search.noMatchPrefix, " \u201C", query.trim(), "\u201D"]}
          </p>
          {items.length > 0 && (
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {copy.search.noMatchHint}
            </p>
          )}
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedCategory("all");
              }}
              className="min-h-[44px] px-5 py-2 rounded-2xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-xs font-medium shadow-[0_4px_14px_rgba(5,150,105,0.2)] transition-colors"
            >
              {copy.common.showAllProducts}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {results.map((item) => {
            const qty = getCartItemQuantity(cart, item.id);
            return (
              <ProductCard
                key={item.id}
                item={item}
                quantity={qty}
                language={language}
                currencySettings={currencySettings}
                onSelect={onSelectProduct}
                onAdd={onAddToCart}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
export { SearchPage };
