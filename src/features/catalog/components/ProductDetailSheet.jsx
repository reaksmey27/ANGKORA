import { useEffect, useState } from "react";
import { Plus, Send, X } from "lucide-react";
import {
  formatOrderShareSummary,
  getDiscountInfo,
  validateInquiryForm,
} from "../../../utils/catalogLogic";
import { getCopy } from "../../../utils/i18n";
import { formatMarketplaceCurrency } from "../../../utils/marketplaceSettings";
import { buildTelegramShareUrl, openTelegramShare } from "../../../lib/telegram";
import { ToolIllustration } from "../../../components/ToolIllustration";
import { AddressMapPicker } from "../../address";
import { PhoneContactField } from "../../checkout";
function ProductDetailSheet({
  product,
  cartQuantity,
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
  onAddToCart,
  onSubmitInquiry,
}) {
  const copy = getCopy(language);
  const [quantity, setQuantity] = useState(1);
  const [selectedImageUrl, setSelectedImageUrl] = useState("");
  const [phone, setPhone] = useState(defaultPhone || "");
  const [deliveryDistrict, setDeliveryDistrict] = useState(defaultDistrict);
  const [addressLat, setAddressLat] = useState(defaultLat);
  const [addressLng, setAddressLng] = useState(defaultLng);
  const [addressPlaceId, setAddressPlaceId] = useState(defaultPlaceId);
  const [note, setNote] = useState(defaultAddressNote || "");
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState(null);
  useEffect(() => {
    if (product) {
      setQuantity(1);
      setSelectedImageUrl(product.imageUrls?.[0] || product.imageUrl || "");
      setPhone(defaultPhone || "");
      setDeliveryDistrict(defaultDistrict);
      setAddressLat(defaultLat);
      setAddressLng(defaultLng);
      setAddressPlaceId(defaultPlaceId);
      setNote(defaultAddressNote || "");
      setErrors({});
      setIsSubmitting(false);
      setSubmittedOrder(null);
    }
  }, [
    product,
    defaultPhone,
    defaultDistrict,
    defaultLat,
    defaultLng,
    defaultPlaceId,
    defaultAddressNote,
  ]);
  if (!product) return null;
  const productImageUrls =
    product.imageUrls?.length > 0
      ? product.imageUrls
      : product.imageUrl
        ? [product.imageUrl]
        : [];
  const activeImageUrl = productImageUrls.includes(selectedImageUrl)
    ? selectedImageUrl
    : productImageUrls[0];
  const discount = getDiscountInfo(product);
  const shareAppUrl =
    typeof window !== "undefined" ? window.location.origin : void 0;
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const validation = validateInquiryForm({
      quantity,
      deliveryDistrict,
      phone,
      requirePhone: true,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      const code = await onSubmitInquiry({
        product,
        quantity,
        phone,
        deliveryDistrict,
        deliveryLat: addressLat,
        deliveryLng: addressLng,
        deliveryPlaceId: addressPlaceId,
        note,
      });
      const lineTotal =
        typeof discount.finalPrice === "number"
          ? discount.finalPrice * quantity
          : void 0;
      const shareText = formatOrderShareSummary({
        referenceCodes: [code],
        items: [
          {
            productName: product.name,
            quantity,
            lineTotalUsd: lineTotal,
          },
        ],
        phone,
        deliveryDistrict,
        note,
        totalUsd: lineTotal,
        currencySettings,
        marketplaceName: currencySettings?.marketplaceName,
      });
      setSubmittedOrder({
        refCode: code,
        phone: phone.trim(),
        shareText,
      });
    } catch (err) {
      setErrors({
        deliveryDistrict:
          err instanceof Error
            ? err.message
            : "Unable to submit inquiry right now.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/50 backdrop-blur-sm p-0 lg:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-sheet-title"
    >
      <div className="w-full max-w-xl bg-white dark:bg-[#191816] rounded-t-3xl lg:rounded-2xl border border-stone-200 dark:border-stone-800 max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="lg:hidden flex justify-center pt-3 pb-1">
          <span className="w-10 h-1.5 rounded-full bg-stone-300 dark:bg-stone-700" />
        </div>
        <div className="px-5 pt-3 pb-4 border-b border-stone-200/80 dark:border-stone-800/80 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
              {product.brand && (
                <>
                  <span className="font-semibold uppercase tracking-wider text-[#059669] dark:text-[#6EE7B7] font-sans">
                    {product.brand}
                  </span>
                  <span aria-hidden="true">{" \xB7 "}</span>
                </>
              )}
              <span>{product.sku}</span>
              <span aria-hidden="true">{" \xB7 "}</span>
              <span>{product.volume}</span>
              <span aria-hidden="true">{" \xB7 "}</span>
              <span>{product.availability}</span>
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <h2
                id="product-sheet-title"
                className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100"
              >
                {product.name}
              </h2>
              {typeof discount.finalPrice === "number" && (
                <div className="inline-flex items-baseline gap-1.5 shrink-0">
                  <span className="text-base font-mono-tabular font-semibold text-[#059669] dark:text-[#6EE7B7]">
                    {formatMarketplaceCurrency(
                      discount.finalPrice,
                      currencySettings,
                      language === "km" ? "km-KH" : "en-US",
                    )}
                  </span>
                  {discount.hasDiscount &&
                    typeof discount.originalPrice === "number" && (
                      <span className="text-xs font-mono-tabular line-through text-stone-400 dark:text-stone-500">
                        {formatMarketplaceCurrency(
                          discount.originalPrice,
                          currencySettings,
                          language === "km" ? "km-KH" : "en-US",
                        )}
                      </span>
                    )}
                  {discount.hasDiscount && (
                    <span className="event-promo-badge px-1.5 py-0.5 rounded-md bg-[#059669] dark:bg-[#047857] text-white text-[10px] font-mono-tabular font-semibold">
                      {discount.discountPercent}% OFF
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 space-y-5">
          <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-800/60 border border-stone-200/70 dark:border-stone-800">
            {activeImageUrl ? (
              <img
                src={activeImageUrl}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              product.illustrationKey && (
                <ToolIllustration kind={product.illustrationKey} />
              )
            )}
          </div>
          {productImageUrls.length > 1 && (
            <div
              aria-label="Product images"
              className="flex gap-2 overflow-x-auto"
            >
              {productImageUrls.map((imageUrl, index) => (
                <button
                  key={imageUrl}
                  type="button"
                  aria-label={`View product image ${index + 1}`}
                  aria-pressed={activeImageUrl === imageUrl}
                  onClick={() => setSelectedImageUrl(imageUrl)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 ${
                    activeImageUrl === imageUrl
                      ? "border-[#059669]"
                      : "border-stone-200 dark:border-stone-700"
                  }`}
                >
                  <img
                    src={imageUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#059669] dark:text-[#6EE7B7]">
              {product.ritualStep}
            </p>
            <p className="text-sm leading-relaxed text-stone-700 dark:text-stone-300">
              {product.description}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 pt-1">
              {"Signature notes / key ingredients: "}
              {product.keyIngredients.join(" \xB7 ")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAddToCart(product)}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-white dark:bg-[#191816] hover:bg-stone-50 dark:hover:bg-stone-800 border border-stone-200/90 dark:border-stone-700/80 shadow-[0_4px_14px_rgba(0,0,0,0.06)] text-stone-900 dark:text-stone-100 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#059669] dark:text-[#6EE7B7]" />
            <span>
              {cartQuantity > 0
                ? `Add Another to Cart (${cartQuantity} in cart)`
                : "Add to Cart"}
            </span>
          </button>
          <div className="pt-4 border-t border-stone-200/80 dark:border-stone-800/80">
            <h3 className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100">
              Reserve or Order via Concierge
            </h3>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Submit a reservation inquiry for Koh Pich pickup or Phnom Penh
              courier confirmation in Telegram.
            </p>
            {submittedOrder ? (
              <div className="mt-4 p-4 rounded-xl bg-[#059669]/10 dark:bg-[#047857]/20 border border-[#059669]/25 dark:border-[#047857]/40 space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#059669] dark:text-[#A7F3D0]">
                    {"Order "}
                    {submittedOrder.refCode}
                    {" logged"}
                  </p>
                  <p className="text-xs text-stone-700 dark:text-stone-300">
                    Contact:{" "}
                    <span className="font-mono-tabular font-medium">
                      {submittedOrder.phone}
                    </span>
                    . Track status updates anytime under Orders or
                    Notifications.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={buildTelegramShareUrl(
                      submittedOrder.shareText,
                      shareAppUrl,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (
                        openTelegramShare(submittedOrder.shareText, shareAppUrl)
                      ) {
                        e.preventDefault();
                      }
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{copy.orderCheckout.shareWithTelegram}</span>
                  </a>
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-white dark:bg-[#191816] border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-medium whitespace-nowrap transition-colors"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="mt-4 space-y-3"
                noValidate
              >
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="inquiry-qty"
                      className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                    >
                      Quantity
                    </label>
                    <input
                      id="inquiry-qty"
                      type="number"
                      min={1}
                      max={20}
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                      className="w-28 min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
                    />
                    {errors.quantity && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                        {errors.quantity}
                      </p>
                    )}
                  </div>
                  <PhoneContactField
                    id="inquiry-phone"
                    value={phone}
                    error={errors.phone}
                    language={language}
                    onChange={(value) => {
                      setPhone(value);
                      setErrors((prev) => ({ ...prev, phone: "" }));
                    }}
                  />
                  <AddressMapPicker
                    inputId="inquiry-district"
                    label="Location"
                    value={deliveryDistrict}
                    lat={addressLat}
                    lng={addressLng}
                    placeId={addressPlaceId}
                    language={language}
                    mapsEnabled={mapsEnabled}
                    error={errors.deliveryDistrict}
                    onChange={(selection) => {
                      setDeliveryDistrict(selection.address);
                      setAddressLat(selection.lat);
                      setAddressLng(selection.lng);
                      setAddressPlaceId(selection.placeId);
                      setErrors((prev) => ({
                        ...prev,
                        deliveryDistrict: "",
                      }));
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="inquiry-note"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                  >
                    {copy.orderCheckout.noteLabel}
                  </label>
                  <input
                    id="inquiry-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={copy.orderCheckout.notePlaceholder}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white font-medium text-sm transition-colors whitespace-nowrap shadow-[0_4px_14px_rgba(5,150,105,0.2)]"
                >
                  {isSubmitting ? "Submitting..." : "Submit Product Order"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
export { ProductDetailSheet };
