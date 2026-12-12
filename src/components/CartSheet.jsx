import { useEffect, useState } from "react";
import { Minus, Phone, Plus, Send, ShoppingBag, Trash2, X } from "lucide-react";
import {
  calculateCartSavings,
  calculateCartSubtotal,
  countCartItems,
  formatOrderShareSummary,
  getDiscountInfo,
  validateInquiryForm,
} from "../utils/catalogLogic";
import { getCopy } from "../utils/i18n";
import {
  buildTelegramShareUrl,
  openTelegramShare,
  requestTelegramPhoneContact,
} from "../lib/telegram";
import { ToolIllustration } from "./ToolIllustration";
import { AddressMapPicker } from "./AddressMapPicker";
function CartSheet({
  isOpen,
  items,
  defaultPhone,
  defaultDistrict,
  defaultLat,
  defaultLng,
  defaultPlaceId,
  defaultAddressNote,
  language = "en",
  mapsEnabled = false,
  onClose,
  onUpdateQuantity,
  onClearCart,
  onBrowseCatalog,
  onSubmitCartInquiry,
}) {
  const copy = getCopy(language);
  const [phone, setPhone] = useState(defaultPhone || "");
  const [deliveryDistrict, setDeliveryDistrict] = useState(defaultDistrict);
  const [addressLat, setAddressLat] = useState(defaultLat);
  const [addressLng, setAddressLng] = useState(defaultLng);
  const [addressPlaceId, setAddressPlaceId] = useState(defaultPlaceId);
  const [note, setNote] = useState(defaultAddressNote || "");
  const [isRequestingContact, setIsRequestingContact] = useState(false);
  const [phoneStatusNote, setPhoneStatusNote] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSummary, setSubmittedSummary] = useState(null);
  useEffect(() => {
    if (isOpen) {
      setPhone(defaultPhone || "");
      setDeliveryDistrict(defaultDistrict);
      setAddressLat(defaultLat);
      setAddressLng(defaultLng);
      setAddressPlaceId(defaultPlaceId);
      setNote(defaultAddressNote || "");
      setIsRequestingContact(false);
      setPhoneStatusNote(null);
      setFieldErrors({});
      setSubmitError(null);
      setIsSubmitting(false);
      setSubmittedSummary(null);
    }
  }, [
    isOpen,
    defaultPhone,
    defaultDistrict,
    defaultLat,
    defaultLng,
    defaultPlaceId,
    defaultAddressNote,
  ]);
  if (!isOpen) return null;
  const totalUnits = countCartItems(items);
  const subtotalUsd = calculateCartSubtotal(items);
  const savingsUsd = calculateCartSavings(items);
  const shareAppUrl =
    typeof window !== "undefined" ? window.location.origin : void 0;
  const handleRequestTelegramContact = async () => {
    if (isRequestingContact) return;
    setIsRequestingContact(true);
    setPhoneStatusNote(null);
    const res = await requestTelegramPhoneContact();
    setIsRequestingContact(false);
    if (res.ok) {
      setPhone(res.phoneNumber);
      setFieldErrors((prev) => ({
        ...prev,
        phone: "",
      }));
      setPhoneStatusNote(copy.orderCheckout.telegramContactLoaded);
    } else if (res.reason === "cancelled") {
      setPhoneStatusNote(copy.orderCheckout.telegramContactCancelled);
    } else {
      setPhoneStatusNote(copy.orderCheckout.telegramContactUnavailable);
    }
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const validation = validateInquiryForm({
      quantity: Math.max(1, Math.min(20, totalUnits)),
      deliveryDistrict,
      phone,
      requirePhone: true,
    });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setSubmitError(null);
      return;
    }
    const shareItems = items.map((item) => {
      const discount = getDiscountInfo(item);
      return {
        productName: item.productName,
        quantity: item.quantity,
        lineTotalUsd:
          typeof discount.finalPrice === "number"
            ? discount.finalPrice * item.quantity
            : void 0,
      };
    });
    setFieldErrors({});
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const refs = await onSubmitCartInquiry({
        phone,
        deliveryDistrict,
        deliveryLat: addressLat,
        deliveryLng: addressLng,
        deliveryPlaceId: addressPlaceId,
        note,
      });
      const shareText = formatOrderShareSummary({
        referenceCodes: refs,
        items: shareItems,
        phone,
        deliveryDistrict,
        note,
        totalUsd: subtotalUsd,
      });
      setSubmittedSummary({
        refs,
        phone: phone.trim(),
        deliveryDistrict: deliveryDistrict.trim(),
        shareText,
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Unable to submit cart inquiry right now.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/50 backdrop-blur-sm p-0 lg:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-sheet-title"
    >
      <div className="w-full max-w-xl bg-white dark:bg-[#191816] rounded-t-3xl lg:rounded-2xl border border-stone-200 dark:border-stone-800 max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="lg:hidden flex justify-center pt-3 pb-1">
          <span className="w-10 h-1.5 rounded-full bg-stone-300 dark:bg-stone-700" />
        </div>
        <div className="px-5 pt-3 pb-4 border-b border-stone-200/80 dark:border-stone-800/80 flex items-center justify-between gap-4">
          <div>
            <h2
              id="cart-sheet-title"
              className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100"
            >
              Your Cart
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums mt-0.5">
              {totalUnits} {totalUnits === 1 ? "item" : "items"}
              {" selected for concierge inquiry"}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {items.length > 0 && !submittedSummary && (
              <button
                type="button"
                onClick={onClearCart}
                className="min-h-[40px] px-3 rounded-lg text-xs font-medium text-stone-500 hover:text-red-600 dark:text-stone-400 dark:hover:text-red-400 transition-colors whitespace-nowrap"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cart"
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="p-5 space-y-5">
          {submittedSummary ? (
            <div className="p-5 rounded-2xl bg-[#801428]/10 dark:bg-[#9E1C34]/20 border border-[#801428]/25 dark:border-[#9E1C34]/40 space-y-3.5">
              <p className="font-display text-base font-semibold text-[#801428] dark:text-[#F2B5C0]">
                Cart order submitted
              </p>
              <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                Reference codes:{" "}
                <span className="font-mono-tabular font-semibold">
                  {submittedSummary.refs.join(", ")}
                </span>
                . Contact:{" "}
                <span className="font-mono-tabular font-medium">
                  {submittedSummary.phone}
                </span>
                . Our Phnom Penh concierge team will confirm availability in
                Telegram.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href={buildTelegramShareUrl(
                    submittedSummary.shareText,
                    shareAppUrl,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (
                      openTelegramShare(submittedSummary.shareText, shareAppUrl)
                    ) {
                      e.preventDefault();
                    }
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#801428] hover:bg-[#6B1021] dark:bg-[#9E1C34] dark:hover:bg-[#85162B] text-white text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors"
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
          ) : items.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <ShoppingBag className="w-8 h-8 mx-auto text-stone-400" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                  Your cart is empty
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Tap + on any Malis Care product to add it to your cart.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBrowseCatalog();
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#801428] hover:bg-[#6B1021] dark:bg-[#9E1C34] dark:hover:bg-[#85162B] text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                Browse Catalog
              </button>
            </div>
          ) : (
            <>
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
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#801428] dark:text-[#E598A5] truncate">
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
                                  className={`font-semibold font-mono-tabular ${discount.hasDiscount ? "text-[#801428] dark:text-[#E598A5]" : "text-stone-900 dark:text-stone-100"}`}
                                >
                                  ${discount.finalPrice * item.quantity}
                                </span>
                                {discount.hasDiscount &&
                                  typeof discount.originalPrice ===
                                    "number" && (
                                    <span className="ml-1 text-[11px] font-mono-tabular line-through text-stone-400 dark:text-stone-500">
                                      ${discount.originalPrice * item.quantity}
                                    </span>
                                  )}
                                <span aria-hidden="true">{" \xB7 "}</span>
                              </>
                            )}
                            <span className="font-mono-tabular">
                              {item.sku}
                            </span>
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
              <form
                onSubmit={handleSubmit}
                className="pt-4 border-t border-stone-200/80 dark:border-stone-800/80 space-y-3"
                noValidate
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label
                      htmlFor="cart-phone"
                      className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                    >
                      {copy.orderCheckout.phoneLabel}
                    </label>
                    <button
                      type="button"
                      onClick={handleRequestTelegramContact}
                      disabled={isRequestingContact}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#801428] dark:text-[#E598A5] hover:underline disabled:opacity-60 whitespace-nowrap"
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
                      id="cart-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setPhoneStatusNote(null);
                        if (fieldErrors.phone) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            phone: "",
                          }));
                        }
                      }}
                      placeholder={copy.orderCheckout.phonePlaceholder}
                      className="w-full min-h-[44px] pl-9 pr-9 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 placeholder:font-sans placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#801428] dark:focus:ring-[#9E1C34]"
                    />
                    {phone && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhone("");
                          setPhoneStatusNote(null);
                        }}
                        aria-label={copy.orderCheckout.clearPhone}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {fieldErrors.phone ? (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {fieldErrors.phone}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
                      {phoneStatusNote || copy.orderCheckout.phoneHint}
                    </p>
                  )}
                </div>
                <AddressMapPicker
                  inputId="cart-district"
                  label="Location"
                  value={deliveryDistrict}
                  lat={addressLat}
                  lng={addressLng}
                  placeId={addressPlaceId}
                  language={language}
                  mapsEnabled={mapsEnabled}
                  error={fieldErrors.deliveryDistrict}
                  onChange={(selection) => {
                    setDeliveryDistrict(selection.address);
                    setAddressLat(selection.lat);
                    setAddressLng(selection.lng);
                    setAddressPlaceId(selection.placeId);
                    setFieldErrors((prev) => ({
                      ...prev,
                      deliveryDistrict: "",
                    }));
                    setSubmitError(null);
                  }}
                />
                <div>
                  <label
                    htmlFor="cart-note"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                  >
                    {copy.orderCheckout.noteLabel}
                  </label>
                  <input
                    id="cart-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={copy.orderCheckout.notePlaceholder}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#801428] dark:focus:ring-[#9E1C34]"
                  />
                </div>
                {submitError && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {submitError}
                  </p>
                )}
                {subtotalUsd > 0 && (
                  <div className="space-y-1 pt-1">
                    {savingsUsd > 0 && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#801428] dark:text-[#E598A5] font-medium">
                          Discount Savings
                        </span>
                        <span className="font-mono-tabular font-semibold text-[#801428] dark:text-[#E598A5]">
                          -${savingsUsd}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-stone-600 dark:text-stone-300 font-medium">
                        Estimated Total
                      </span>
                      <span className="font-mono-tabular font-semibold text-stone-900 dark:text-stone-100">
                        ${subtotalUsd}
                      </span>
                    </div>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#801428] hover:bg-[#6B1021] dark:bg-[#9E1C34] dark:hover:bg-[#85162B] text-white font-medium text-sm transition-colors whitespace-nowrap shadow-[0_4px_14px_rgba(128,20,40,0.2)]"
                >
                  {isSubmitting
                    ? "Submitting..."
                    : `Submit Cart Order (${totalUnits} ${totalUnits === 1 ? "item" : "items"})`}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
export { CartSheet };
