import { Send } from "lucide-react";
import { buildTelegramShareUrl, openTelegramShare } from "../../../lib/telegram";
import { getCopy } from "../../../utils/i18n";

function CartSubmittedSummary({ summary, language, shareAppUrl, onClose }) {
  const copy = getCopy(language);

  return (
    <div className="p-5 rounded-2xl bg-[#059669]/10 dark:bg-[#047857]/20 border border-[#059669]/25 dark:border-[#047857]/40 space-y-3.5">
      <p className="font-display text-base font-semibold text-[#059669] dark:text-[#A7F3D0]">
        Cart order submitted
      </p>
      <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
        Reference codes:{" "}
        <span className="font-mono-tabular font-semibold">
          {summary.refs.join(", ")}
        </span>
        . Contact:{" "}
        <span className="font-mono-tabular font-medium">{summary.phone}</span>.
        Our Phnom Penh concierge team will confirm availability in Telegram.
      </p>
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <a
          href={buildTelegramShareUrl(summary.shareText, shareAppUrl)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => {
            if (openTelegramShare(summary.shareText, shareAppUrl)) {
              event.preventDefault();
            }
          }}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{copy.orderCheckout.shareWithTelegram}</span>
        </a>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#191816] border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-medium whitespace-nowrap transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
}

export { CartSubmittedSummary };
