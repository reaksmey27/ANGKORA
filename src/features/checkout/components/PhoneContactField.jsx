import { useState } from "react";
import { Phone, X } from "lucide-react";
import { requestTelegramPhoneContact } from "../../../lib/telegram";
import { getCopy } from "../../../utils/i18n";

function PhoneContactField({ id, value, error, language = "en", onChange }) {
  const copy = getCopy(language);
  const [isRequestingContact, setIsRequestingContact] = useState(false);
  const [statusNote, setStatusNote] = useState(null);

  const handleChange = (nextValue) => {
    onChange(nextValue);
    setStatusNote(null);
  };

  const handleRequestContact = async () => {
    if (isRequestingContact) return;

    setIsRequestingContact(true);
    setStatusNote(null);
    try {
      const result = await requestTelegramPhoneContact();
      if (result.ok) {
        onChange(result.phoneNumber);
        setStatusNote(copy.orderCheckout.telegramContactLoaded);
      } else if (result.reason === "cancelled") {
        setStatusNote(copy.orderCheckout.telegramContactCancelled);
      } else {
        setStatusNote(copy.orderCheckout.telegramContactUnavailable);
      }
    } finally {
      setIsRequestingContact(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <label
          htmlFor={id}
          className="block text-xs font-medium text-stone-700 dark:text-stone-300"
        >
          {copy.orderCheckout.phoneLabel}
        </label>
        <button
          type="button"
          onClick={handleRequestContact}
          disabled={isRequestingContact}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#059669] dark:text-[#6EE7B7] hover:underline disabled:opacity-60 whitespace-nowrap"
        >
          <Phone className="w-3 h-3" />
          <span>
            {isRequestingContact
              ? copy.orderCheckout.sharingContact
              : copy.orderCheckout.shareFromTelegram}
          </span>
        </button>
      </div>
      <div className="relative">
        <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={value}
          onChange={(event) => handleChange(event.target.value)}
          placeholder={copy.orderCheckout.phonePlaceholder}
          className="w-full min-h-[44px] pl-9 pr-9 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 placeholder:font-sans placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
        />
        {value && (
          <button
            type="button"
            onClick={() => handleChange("")}
            aria-label={copy.orderCheckout.clearPhone}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      {error ? (
        <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>
      ) : (
        <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
          {statusNote || copy.orderCheckout.phoneHint}
        </p>
      )}
    </div>
  );
}

export { PhoneContactField };
