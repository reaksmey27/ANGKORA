import { ProductCard } from "../components/ProductCard";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import {
  filterCatalogItems,
  getCartItemQuantity,
} from "../../../utils/catalogLogic";
import { getCopy } from "../../../utils/i18n";
import { getCategoryDisplayName } from "../../../utils/categoryDisplay";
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
            aria-label="Search products"
            placeholder={copy.common.searchPlaceholder}
            className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.04)] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
          />
        </div>
      </div>
      {brandNames.length > 1 && (
        <div
          aria-label="Filter by brand"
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
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {filtered.map((item) => {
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
export { CatalogPage };
