import { formatMarketplaceCurrency } from "../../../utils/marketplaceSettings";

function CartTotals({ subtotalUsd, savingsUsd, currencySettings, language }) {
  if (subtotalUsd <= 0) return null;

  return (
    <div className="space-y-1 pt-1">
      {savingsUsd > 0 && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#059669] dark:text-[#6EE7B7] font-medium">
            Discount Savings
          </span>
          <span className="font-mono-tabular font-semibold text-[#059669] dark:text-[#6EE7B7]">
            -{formatMarketplaceCurrency(
              savingsUsd,
              currencySettings,
              language === "km" ? "km-KH" : "en-US",
            )}
          </span>
        </div>
      )}
      <div className="flex items-center justify-between text-sm">
        <span className="text-stone-600 dark:text-stone-300 font-medium">
          Estimated Total
        </span>
        <span className="font-mono-tabular font-semibold text-stone-900 dark:text-stone-100">
          {formatMarketplaceCurrency(
            subtotalUsd,
            currencySettings,
            language === "km" ? "km-KH" : "en-US",
          )}
        </span>
      </div>
    </div>
  );
}

export { CartTotals };
