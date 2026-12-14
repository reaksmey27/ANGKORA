import { Clock, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { getCopy } from "../../../utils/i18n";
function AboutPage({
  language = "en",
  marketplaceName = "Cambodia Deals",
  marketplaceDescription,
  contactEmail,
  contactPhone,
  contactTelegram,
  conciergeLocation,
  supportHours,
  onBrowseProducts,
  onContactUs,
}) {
  const copy = getCopy(language);
  return (
    <div className="space-y-5">
      <section className="rounded-2xl overflow-hidden bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)]">
        <div className="relative h-[190px] sm:h-[240px] w-full overflow-hidden bg-gradient-to-br from-[#059669] via-[#064e3b] to-[#191816]">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent"
          />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 space-y-1">
            <p className="text-xs font-medium text-white/80">
              {copy.about.eyebrow}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
              {marketplaceName || copy.about.heading}
            </h2>
          </div>
        </div>
        <div className="p-5 sm:p-6 space-y-4">
          <p className="text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            {marketplaceDescription?.trim() || copy.about.body}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onBrowseProducts}
              className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-sm font-medium shadow-[0_6px_18px_rgba(5,150,105,0.22)] transition-colors whitespace-nowrap"
            >
              {copy.about.browseProducts}
            </button>
            <button
              type="button"
              onClick={onContactUs}
              className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-700/80 text-stone-800 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-800 text-sm font-medium shadow-xs transition-colors whitespace-nowrap"
            >
              {copy.about.contactUs}
            </button>
          </div>
        </div>
      </section>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <article className="p-5 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] space-y-2">
          <Sparkles className="w-5 h-5 text-[#059669] dark:text-[#6EE7B7]" />
          <h3 className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100">
            {copy.about.ingredientsTitle}
          </h3>
          <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
            {copy.about.ingredientsBody}
          </p>
        </article>
        <article className="p-5 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] space-y-2">
          <ShieldCheck className="w-5 h-5 text-[#059669] dark:text-[#6EE7B7]" />
          <h3 className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100">
            {copy.about.conciergeTitle}
          </h3>
          <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
            {copy.about.conciergeBody}
          </p>
        </article>
        <article className="p-5 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] space-y-2">
          <MapPin className="w-5 h-5 text-[#059669] dark:text-[#6EE7B7]" />
          <h3 className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100">
            {copy.about.locationTitle}
          </h3>
          <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
            {conciergeLocation || "Location not configured"}
          </p>
          {supportHours && (
            <p className="text-[11px] text-stone-500 dark:text-stone-400 inline-flex items-center gap-1 pt-0.5">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{supportHours}</span>
            </p>
          )}
        </article>
      </div>
      {(contactEmail || contactPhone || contactTelegram) && (
        <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-[0_4px_14px_rgba(0,0,0,0.04)] dark:border-stone-800/90 dark:bg-[#191816]">
          <h3 className="mb-3 font-display text-sm font-semibold text-stone-900 dark:text-stone-100">
            {language === "km" ? "ទំនាក់ទំនង" : "Contact"}
          </h3>
          <div className="space-y-2 text-sm text-stone-600 dark:text-stone-300">
            {contactEmail && <p>Email: {contactEmail}</p>}
            {contactPhone && <p>Phone: {contactPhone}</p>}
            {contactTelegram && <p>Telegram: {contactTelegram}</p>}
          </div>
        </section>
      )}
    </div>
  );
}
export { AboutPage };
