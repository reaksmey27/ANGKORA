import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  MessageCircle,
  Package,
  PackageCheck,
  Phone,
  Search,
  Send,
  ShoppingBag,
  User,
  X,
  XCircle,
} from "lucide-react";
import {
  filterActivityLog,
  filterInquiries,
  formatOrderShareSummary,
  formatRelativeTime,
  getDiscountInfo,
} from "../../../utils/catalogLogic";
import { getCopy } from "../../../utils/i18n";
import { formatMarketplaceCurrency } from "../../../utils/marketplaceSettings";
import { buildTelegramShareUrl, openTelegramShare } from "../../../lib/telegram";
import { ToolIllustration } from "../../../components/ToolIllustration";
const ORDER_STATUSES = [
  "all",
  "Pending Review",
  "Confirmed",
  "Completed",
  "Cancelled",
];
function OrderThumbnail({ item }) {
  const [imgFailed, setImgFailed] = useState(false);
  if (item?.imageUrl && !imgFailed) {
    return (
      <img
        src={item.imageUrl}
        alt={item.name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover"
      />
    );
  }
  if (item?.illustrationKey) {
    return <ToolIllustration kind={item.illustrationKey} />;
  }
  return (
    <div className="w-full h-full flex items-center justify-center text-stone-400 dark:text-stone-500">
      <Package className="w-5 h-5" strokeWidth={1.75} />
    </div>
  );
}
function getStatusPresentation(status) {
  switch (status) {
    case "Pending Review":
      return {
        Icon: Clock,
        textClass: "text-amber-700 dark:text-amber-300",
      };
    case "Confirmed":
      return {
        Icon: PackageCheck,
        textClass: "text-[#059669] dark:text-[#6EE7B7]",
      };
    case "Completed":
      return {
        Icon: CheckCircle2,
        textClass: "text-emerald-700 dark:text-emerald-400",
      };
    case "Cancelled":
      return {
        Icon: XCircle,
        textClass: "text-stone-500 dark:text-stone-400",
      };
  }
}
function ActivityCategoryIcon({ category }) {
  switch (category) {
    case "inquiry":
      return (
        <ShoppingBag className="w-4 h-4 text-[#059669] dark:text-[#6EE7B7]" />
      );
    case "profile":
      return <User className="w-4 h-4 text-stone-600 dark:text-stone-300" />;
    case "support":
      return (
        <MessageCircle className="w-4 h-4 text-stone-600 dark:text-stone-300" />
      );
    default:
      return <Info className="w-4 h-4 text-stone-600 dark:text-stone-300" />;
  }
}
function ActivityHistoryPage({
  inquiries,
  activity,
  catalogItems = [],
  language = "en",
  currencySettings,
  onUpdateInquiryStatus,
  onSelectProduct,
  onBrowseProducts,
}) {
  const copy = getCopy(language);
  const [view, setView] = useState("inquiries");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activityFilter, setActivityFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const catalogById = useMemo(() => {
    const map = new Map();
    for (const item of catalogItems) {
      map.set(item.id, item);
    }
    return map;
  }, [catalogItems]);
  const statusCounts = useMemo(() => {
    const counts = {
      all: inquiries.length,
      "Pending Review": 0,
      Confirmed: 0,
      Completed: 0,
      Cancelled: 0,
    };
    for (const inq of inquiries) {
      counts[inq.status] = (counts[inq.status] ?? 0) + 1;
    }
    return counts;
  }, [inquiries]);
  const visibleInquiries = filterInquiries(
    inquiries,
    statusFilter,
    searchQuery,
  );
  const visibleActivity = filterActivityLog(activity, activityFilter);
  const hasActiveFilter =
    statusFilter !== "all" || searchQuery.trim().length > 0;
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-100">
            {copy.orders.heading}
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
            {copy.orders.subtitle}
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Orders view mode"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100/90 dark:bg-stone-900/90 border border-stone-200/80 dark:border-stone-800 self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === "inquiries"}
            onClick={() => setView("inquiries")}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${view === "inquiries" ? "bg-white dark:bg-[#191816] text-stone-900 dark:text-stone-100 shadow-xs" : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"}`}
          >
            <span>{copy.orders.ordersTab}</span>
            <span className="tabular-nums text-[11px] text-stone-500 dark:text-stone-400">
              {inquiries.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "activity"}
            onClick={() => setView("activity")}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${view === "activity" ? "bg-white dark:bg-[#191816] text-stone-900 dark:text-stone-100 shadow-xs" : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"}`}
          >
            <span>{copy.orders.activityTab}</span>
            <span className="tabular-nums text-[11px] text-stone-500 dark:text-stone-400">
              {activity.length}
            </span>
          </button>
        </div>
      </div>
      {view === "inquiries" ? (
        <div className="space-y-5">
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search inquiry history"
                placeholder={copy.orders.searchPlaceholder}
                className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label={copy.orders.clearSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div
              role="tablist"
              aria-label="Filter orders by status"
              className="flex items-center gap-5 overflow-x-auto border-b border-stone-200/80 dark:border-stone-800/80"
            >
              {ORDER_STATUSES.map((st) => {
                const active = statusFilter === st;
                const label =
                  st === "all"
                    ? copy.orders.allStatus
                    : copy.orders.statusLabels[st];
                const count = statusCounts[st];
                return (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(st)}
                    className={`min-h-[42px] pb-2.5 border-b-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${active ? "border-[#059669] text-[#059669] dark:border-[#6EE7B7] dark:text-[#6EE7B7]" : "border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"}`}
                    key={st}
                  >
                    <span>{label}</span>
                    <span className="tabular-nums text-[11px] opacity-75">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          {visibleInquiries.length === 0 ? (
            <div className="px-6 py-12 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/85 dark:border-stone-800/85 text-center space-y-3">
              <div className="w-11 h-11 mx-auto rounded-2xl bg-stone-100 dark:bg-stone-800/80 flex items-center justify-center text-stone-400 dark:text-stone-500">
                <Package className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                  {inquiries.length === 0
                    ? copy.orders.noOrdersTitle
                    : copy.orders.emptyTitle}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 max-w-xs mx-auto">
                  {copy.orders.emptyHint}
                </p>
              </div>
              {hasActiveFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("all");
                    setSearchQuery("");
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
                >
                  {copy.orders.resetFilters}
                </button>
              ) : (
                onBrowseProducts && (
                  <button
                    type="button"
                    onClick={onBrowseProducts}
                    className="min-h-[40px] px-5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    {copy.orders.browseProducts}
                  </button>
                )
              )}
            </div>
          ) : (
            <div className="space-y-3.5">
              {visibleInquiries.map((inq) => {
                const matchedProduct = catalogById.get(inq.productId);
                const discountInfo = matchedProduct
                  ? getDiscountInfo(matchedProduct)
                  : null;
                const unitPrice =
                  discountInfo?.finalPrice ?? matchedProduct?.priceUsd;
                const lineTotal =
                  typeof unitPrice === "number" && Number.isFinite(unitPrice)
                    ? unitPrice * inq.quantity
                    : null;
                const { Icon: StatusIcon, textClass } = getStatusPresentation(
                  inq.status,
                );
                const isActionable =
                  inq.status === "Pending Review" || inq.status === "Confirmed";
                const shareAppUrl =
                  typeof window !== "undefined"
                    ? window.location.origin
                    : void 0;
                const shareText = formatOrderShareSummary({
                  referenceCodes: [inq.referenceCode],
                  items: [
                    {
                      productName: inq.productName,
                      quantity: inq.quantity,
                      lineTotalUsd: lineTotal ?? void 0,
                    },
                  ],
                  phone: inq.phone,
                  deliveryDistrict: inq.deliveryDistrict,
                  note: inq.note,
                  totalUsd: lineTotal ?? void 0,
                  currencySettings,
                  marketplaceName: currencySettings?.marketplaceName,
                });
                return (
                  <article
                    className="rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/85 dark:border-stone-800/85 overflow-hidden"
                    key={inq.id}
                  >
                    <div className="px-4 sm:px-5 py-3 border-b border-stone-100 dark:border-stone-800/75 flex items-center justify-between gap-3">
                      <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums truncate">
                        <span className="font-mono-tabular font-medium text-stone-800 dark:text-stone-200">
                          {inq.referenceCode}
                        </span>
                        <span aria-hidden="true">{" \xB7 "}</span>
                        <span>{formatRelativeTime(inq.createdAt)}</span>
                      </p>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${textClass}`}
                      >
                        <StatusIcon
                          className="w-3.5 h-3.5 shrink-0"
                          strokeWidth={2}
                        />
                        <span>{copy.orders.statusLabels[inq.status]}</span>
                      </span>
                    </div>
                    <div className="p-4 sm:p-5">
                      <div className="flex items-start gap-3.5 sm:gap-4">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-[#F7F5F2] dark:bg-[#23211E] border border-stone-200/70 dark:border-stone-800 shrink-0">
                          <OrderThumbnail item={matchedProduct} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              {matchedProduct && (
                                <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-stone-400 truncate">
                                  {matchedProduct.brand
                                    ? `${matchedProduct.brand} \xB7 `
                                    : ""}
                                  {matchedProduct.volume}
                                </p>
                              )}
                              {matchedProduct && onSelectProduct ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSelectProduct(matchedProduct)
                                  }
                                  className="mt-0.5 text-left font-display text-sm sm:text-base font-semibold text-stone-900 dark:text-stone-100 hover:text-[#059669] dark:hover:text-[#6EE7B7] transition-colors line-clamp-2"
                                >
                                  {inq.productName}
                                </button>
                              ) : (
                                <h3 className="mt-0.5 font-display text-sm sm:text-base font-semibold text-stone-900 dark:text-stone-100 line-clamp-2">
                                  {inq.productName}
                                </h3>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              {lineTotal !== null && (
                                <p className="font-display text-sm sm:text-base font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                                  {formatMarketplaceCurrency(
                                    lineTotal,
                                    currencySettings,
                                    language === "km" ? "km-KH" : "en-US",
                                  )}
                                </p>
                              )}
                              <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                                {copy.orders.qtyPrefix} {inq.quantity}
                              </p>
                            </div>
                          </div>
                          <div className="mt-2.5 space-y-1">
                            {inq.phone && (
                              <p className="text-xs text-stone-700 dark:text-stone-200 font-mono-tabular flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                <span>{inq.phone}</span>
                              </p>
                            )}
                            <p className="text-xs text-stone-600 dark:text-stone-300 flex items-start gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                              <span className="leading-relaxed">
                                {inq.deliveryDistrict}
                              </span>
                            </p>
                            {inq.note && (
                              <p className="text-xs text-stone-500 dark:text-stone-400 pl-5 leading-relaxed">
                                {inq.note}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 pt-3.5 border-t border-stone-100 dark:border-stone-800/75 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {isActionable && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateInquiryStatus(inq.id, "Completed")
                                }
                                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{copy.orders.markReceived}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateInquiryStatus(inq.id, "Cancelled")
                                }
                                className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium text-stone-500 dark:text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50/70 dark:hover:bg-red-950/30 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>{copy.orders.cancelInquiry}</span>
                              </button>
                            </>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 ml-auto">
                          <a
                            href={buildTelegramShareUrl(shareText, shareAppUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              if (openTelegramShare(shareText, shareAppUrl)) {
                                e.preventDefault();
                              }
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-[#059669]/50 hover:text-[#059669] dark:hover:text-[#6EE7B7] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{copy.orderCheckout.shareWithTelegram}</span>
                          </a>
                          {matchedProduct && onSelectProduct && (
                            <button
                              type="button"
                              onClick={() => onSelectProduct(matchedProduct)}
                              className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-stone-600 dark:text-stone-300 hover:text-[#059669] dark:hover:text-[#6EE7B7] inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                            >
                              <span>{copy.orders.viewItem}</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div
            role="tablist"
            aria-label="Filter activity log"
            className="flex items-center gap-5 overflow-x-auto border-b border-stone-200/80 dark:border-stone-800/80"
          >
            {[
              {
                id: "all",
                label: copy.orders.allActivity,
              },
              {
                id: "inquiry",
                label: copy.orders.inquiriesFilter,
              },
              {
                id: "profile",
                label: copy.orders.accountFilter,
              },
              {
                id: "support",
                label: copy.orders.supportFilter,
              },
            ].map((cat) => {
              const active = activityFilter === cat.id;
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActivityFilter(cat.id)}
                  className={`min-h-[42px] pb-2.5 border-b-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${active ? "border-[#059669] text-[#059669] dark:border-[#6EE7B7] dark:text-[#6EE7B7]" : "border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"}`}
                  key={cat.id}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
          {visibleActivity.length === 0 ? (
            <div className="px-6 py-10 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/85 dark:border-stone-800/85 text-center">
              <p className="text-sm text-stone-500 dark:text-stone-400">
                {copy.orders.noActivity}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/85 dark:border-stone-800/85 divide-y divide-stone-100 dark:divide-stone-800/80">
              {visibleActivity.map((item) => (
                <div
                  className="p-4 sm:px-5 flex items-start justify-between gap-3.5"
                  key={item.id}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-stone-100/90 dark:bg-stone-800/80 flex items-center justify-center shrink-0 mt-0.5">
                      <ActivityCategoryIcon category={item.category} />
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                        {item.title}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums whitespace-nowrap shrink-0 pt-0.5">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
export { ActivityHistoryPage };
