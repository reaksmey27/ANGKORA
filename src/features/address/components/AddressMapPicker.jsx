import { useId } from "react";
import { X } from "lucide-react";
import { getCopy } from "../../../utils/i18n";

function AddressMapPicker({
  inputId,
  label,
  value = "",
  language = "en",
  error,
  onChange,
}) {
  const generatedId = useId();
  const fieldId = inputId || generatedId;
  const copy = getCopy(language);

  const updateAddress = (address) => {
    onChange({ address, lat: undefined, lng: undefined, placeId: undefined });
  };

  return (
    <div className="space-y-2">
      <label
        htmlFor={fieldId}
        className="block text-xs font-medium text-stone-700 dark:text-stone-300"
      >
        {label || copy.addressMap.fieldLabel}
      </label>
      <div className="relative">
        <input
          id={fieldId}
          type="text"
          value={value}
          onChange={(event) => updateAddress(event.target.value)}
          placeholder={copy.addressMap.placeholder}
          className="w-full min-h-[44px] pl-3.5 pr-9 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
        />
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => updateAddress("")}
            aria-label={copy.addressMap.clearAddress}
            className="w-7 h-7 rounded-full text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-800 flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

export { AddressMapPicker };
