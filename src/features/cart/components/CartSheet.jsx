import { useEffect, useState } from "react";
import { ShoppingBag, X } from "lucide-react";
import {
  calculateCartSavings,
  calculateCartSubtotal,
  countCartItems,
  formatOrderShareSummary,
  getDiscountInfo,
  validateInquiryForm,
} from "../../../utils/catalogLogic";
import { getCopy } from "../../../utils/i18n";
import { AddressMapPicker } from "../../address";
import { PhoneContactField } from "../../checkout";
import { CartItemsList } from "./CartItemsList";
import { CartSubmittedSummary } from "./CartSubmittedSummary";
import { CartTotals } from "./CartTotals";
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
  currencySettings,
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
        currencySettings,
        marketplaceName: currencySettings?.marketplaceName,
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
            <CartSubmittedSummary
              summary={submittedSummary}
              language={language}
              shareAppUrl={shareAppUrl}
              onClose={onClose}
            />
          ) : items.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <ShoppingBag className="w-8 h-8 mx-auto text-stone-400" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                  Your cart is empty
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Tap + on any Cambodia Deals product to add it to your cart.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBrowseCatalog();
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                Browse Catalog
              </button>
            </div>
          ) : (
            <>
              <CartItemsList
                items={items}
                currencySettings={currencySettings}
                language={language}
                onUpdateQuantity={onUpdateQuantity}
              />
              <form
                onSubmit={handleSubmit}
                className="pt-4 border-t border-stone-200/80 dark:border-stone-800/80 space-y-3"
                noValidate
              >
                <PhoneContactField
                  id="cart-phone"
                  value={phone}
                  error={fieldErrors.phone}
                  language={language}
                  onChange={(value) => {
                    setPhone(value);
                    setFieldErrors((prev) => ({ ...prev, phone: "" }));
                  }}
                />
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
                    className="w-full min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
                  />
                </div>
                {submitError && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {submitError}
                  </p>
                )}
                <CartTotals
                  subtotalUsd={subtotalUsd}
                  savingsUsd={savingsUsd}
                  currencySettings={currencySettings}
                  language={language}
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white font-medium text-sm transition-colors whitespace-nowrap shadow-[0_4px_14px_rgba(5,150,105,0.2)]"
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
