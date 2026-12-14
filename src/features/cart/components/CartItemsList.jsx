import { Minus, Plus, Trash2 } from "lucide-react";
import { ToolIllustration } from "../../../components/ToolIllustration";
import { getDiscountInfo } from "../../../utils/catalogLogic";
import { formatMarketplaceCurrency } from "../../../utils/marketplaceSettings";

function CartItemsList({ items, currencySettings, language, onUpdateQuantity }) {
  return (
    <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
      {items.map((item) => {
        const discount = getDiscountInfo(item);
        return (
          <div
            className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
            key={item.productId}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 h-14 rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-800 shrink-0">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  item.illustrationKey && (
                    <ToolIllustration kind={item.illustrationKey} />
                  )
                )}
              </div>
              <div className="min-w-0">
                {item.brand && (
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#059669] dark:text-[#6EE7B7] truncate">
                    {item.brand}
                  </p>
                )}
                <p className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                  {item.productName}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums mt-0.5">
                  {typeof discount.finalPrice === "number" && (
                    <>
                      <span
                        className={`font-semibold font-mono-tabular ${discount.hasDiscount ? "text-[#059669] dark:text-[#6EE7B7]" : "text-stone-900 dark:text-stone-100"}`}
                      >
                        {formatMarketplaceCurrency(
                          discount.finalPrice * item.quantity,
                          currencySettings,
                          language === "km" ? "km-KH" : "en-US",
                        )}
                      </span>
                      {discount.hasDiscount &&
                        typeof discount.originalPrice === "number" && (
                          <span className="ml-1 text-[11px] font-mono-tabular line-through text-stone-400 dark:text-stone-500">
                            {formatMarketplaceCurrency(
                              discount.originalPrice * item.quantity,
                              currencySettings,
                              language === "km" ? "km-KH" : "en-US",
                            )}
                          </span>
                        )}
                      <span aria-hidden="true">{" \xB7 "}</span>
                    </>
                  )}
                  <span className="font-mono-tabular">{item.sku}</span>
                  <span aria-hidden="true">{" \xB7 "}</span>
                  <span>{item.volume}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onUpdateQuantity(item.productId, -1)}
                aria-label={`Decrease quantity for ${item.productName}`}
                className="w-8 h-8 rounded-xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-700/80 shadow-xs flex items-center justify-center text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
              >
                {item.quantity === 1 ? (
                  <Trash2 className="w-3.5 h-3.5 text-stone-500" />
                ) : (
                  <Minus className="w-3.5 h-3.5" />
                )}
              </button>
              <span className="w-7 text-center text-xs font-mono-tabular font-semibold text-stone-900 dark:text-stone-100">
                {item.quantity}
              </span>
              <button
                type="button"
                onClick={() => onUpdateQuantity(item.productId, 1)}
                aria-label={`Increase quantity for ${item.productName}`}
                className="w-8 h-8 rounded-xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-700/80 shadow-xs flex items-center justify-center text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export { CartItemsList };
