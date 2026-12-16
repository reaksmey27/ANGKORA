import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { adminSupabase } from "../../../services/adminSupabase";
import {
  ADMIN_ORDER_PAGE_SIZE,
  listAdminOrders,
  updateAdminOrderStatus,
} from "../../../services/adminOrders";

const STATUS_FILTERS = [
  "all",
  "Pending Review",
  "Confirmed",
  "Completed",
  "Cancelled",
];

function formatOrderDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Phnom_Penh",
  }).format(date);
}

function formatPrice(value) {
  if (value == null || !Number.isFinite(Number(value))) return "Not recorded";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(value));
}

function formatStatus(status) {
  const classes = {
    "Pending Review": "border-amber-200 bg-amber-50 text-amber-800",
    Confirmed: "border-blue-200 bg-blue-50 text-blue-800",
    Completed: "border-emerald-200 bg-emerald-50 text-emerald-800",
    Cancelled: "border-stone-200 bg-stone-100 text-stone-600",
  };
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${classes[status] ?? classes["Pending Review"]}`}>
      {status || "Pending Review"}
    </span>
  );
}

function getBuyerName(order) {
  return order.buyer?.display_name?.trim() || "Telegram buyer";
}

function OrderProductImage({ src, size = "h-10 w-10" }) {
  return (
    <span className={`relative inline-flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-xl bg-emerald-50 text-emerald-700`}>
      <Package className="h-4 w-4" />
      {src && (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={(event) => { event.currentTarget.hidden = true; }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </span>
  );
}

function OrderActions({ order, busy, onChangeStatus }) {
  const actions = order.status === "Pending Review"
    ? [
      { status: "Confirmed", label: "Confirm", Icon: Check, style: "bg-emerald-600 text-white hover:bg-emerald-700" },
      { status: "Cancelled", label: "Cancel", Icon: X, style: "border border-stone-200 text-stone-600 hover:bg-stone-50" },
    ]
    : order.status === "Confirmed"
      ? [
        { status: "Completed", label: "Complete", Icon: Check, style: "bg-emerald-600 text-white hover:bg-emerald-700" },
        { status: "Cancelled", label: "Cancel", Icon: X, style: "border border-stone-200 text-stone-600 hover:bg-stone-50" },
      ]
      : [];

  if (actions.length === 0) {
    return <span className="text-xs text-stone-400">No further actions</span>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map(({ status, label, Icon, style }) => (
        <button
          key={status}
          type="button"
          disabled={busy}
          onClick={() => onChangeStatus(order, status)}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-50 ${style}`}
        >
          <Icon className="h-3.5 w-3.5" />
          {busy ? "Saving…" : label}
        </button>
      ))}
    </div>
  );
}

function OrderDetails({ order, busy, onChangeStatus }) {
  const buyerName = getBuyerName(order);
  const username = order.buyer?.username?.trim();
  const orderNumber = order.order_number == null
    ? null
    : `#ANG-${String(order.order_number).padStart(6, "0")}`;
  const mapUrl = typeof order.delivery_lat === "number" &&
      typeof order.delivery_lng === "number"
    ? `https://maps.google.com/?q=${order.delivery_lat},${order.delivery_lng}`
    : "";
  return (
    <article className="w-full overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-4 py-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <OrderProductImage src={order.product_image_url} size="h-14 w-14" />
          <div className="min-w-0">
            <p className="break-all font-mono text-xs font-semibold text-emerald-700">{orderNumber || order.reference_code}</p>
            {orderNumber && <p className="mt-0.5 break-all font-mono text-[10px] text-stone-400">Item ref {order.reference_code}</p>}
            <h2 className="mt-1 truncate font-semibold text-stone-900">
              {order.product_name}
              <span className="ml-2 text-sm font-medium text-stone-500">× {order.quantity}</span>
            </h2>
            {order.product_sku && <p className="mt-1 text-xs text-stone-500">SKU: {order.product_sku}</p>}
          </div>
        </div>
        {formatStatus(order.status)}
      </div>

      <div className="grid gap-4 px-4 py-4 text-sm sm:grid-cols-2 sm:px-5 lg:grid-cols-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
          <div className="min-w-0">
            <p className="truncate font-medium text-stone-800">{buyerName}</p>
            {username && /^[A-Za-z0-9_]{5,32}$/.test(username) ? (
              <a href={`https://t.me/${username}`} target="_blank" rel="noreferrer" className="truncate text-xs text-emerald-700 hover:underline">@{username}</a>
            ) : null}
            {order.buyer?.telegram_id && (
              <p className="text-xs text-stone-400">Telegram ID {order.buyer.telegram_id}</p>
            )}
          </div>
        </div>
        <div className="flex min-w-0 items-start gap-2.5">
          <Phone className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
          <div className="min-w-0">
            <p className="text-xs text-stone-500">Phone</p>
            {order.phone ? (
              <a className="break-all font-medium text-stone-800 hover:text-emerald-700" href={`tel:${order.phone}`}>
                {order.phone}
              </a>
            ) : <p className="text-stone-400">Not provided</p>}
          </div>
        </div>
        <div className="flex min-w-0 items-start gap-2.5">
          <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
          <div className="min-w-0">
            <p className="text-xs text-stone-500">Order time</p>
            <p className="font-medium text-stone-800">{formatOrderDate(order.created_at)}</p>
          </div>
        </div>
        <div className="flex min-w-0 items-start gap-2.5">
          <Package className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
          <div className="min-w-0">
            <p className="text-xs text-stone-500">Price at order</p>
            <p className="font-medium text-stone-800">{formatPrice(order.unit_price_usd)} each · {formatPrice(order.item_subtotal_usd)} subtotal</p>
          </div>
        </div>
        <div className="flex min-w-0 items-start gap-2.5 sm:col-span-2 lg:col-span-3">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
          <div className="min-w-0">
            <p className="text-xs text-stone-500">Delivery address</p>
            <p className="break-words font-medium text-stone-800">{order.delivery_district || "Not provided"}</p>
            {mapUrl && <a href={mapUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-semibold text-emerald-700 hover:underline">Open map</a>}
          </div>
        </div>
        {order.note && (
          <div className="sm:col-span-2 lg:col-span-3">
            <p className="text-xs text-stone-500">Buyer note</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-stone-700">{order.note}</p>
          </div>
        )}
        {order.delivery_instructions && (
          <div className="sm:col-span-2 lg:col-span-3">
            <p className="text-xs text-stone-500">Delivery instructions</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-stone-700">{order.delivery_instructions}</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 bg-stone-50/70 px-4 py-3 sm:px-5">
        <span className="text-xs text-stone-500">Order inquiry · payment is not recorded</span>
        <OrderActions order={order} busy={busy} onChangeStatus={onChangeStatus} />
      </div>
    </article>
  );
}

function OrderListRow({ order, onView }) {
  const orderNumber = order.order_number == null
    ? order.reference_code
    : `#ANG-${String(order.order_number).padStart(6, "0")}`;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-stone-100 px-4 py-3 last:border-b-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto_auto] sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <OrderProductImage src={order.product_image_url} size="h-9 w-9 sm:h-10 sm:w-10" />
        <div className="min-w-0">
          <p className="truncate font-mono text-xs font-semibold text-emerald-700">{orderNumber}</p>
          <p className="truncate text-sm font-semibold text-stone-900">
            {order.product_name} <span className="font-medium text-stone-500">× {order.quantity}</span>
          </p>
          <p className="truncate text-xs text-stone-500 sm:hidden">
            {getBuyerName(order)} · {formatOrderDate(order.created_at)}
          </p>
        </div>
      </div>
      <p className="hidden min-w-0 truncate text-sm text-stone-700 sm:block">{getBuyerName(order)}</p>
      <p className="hidden whitespace-nowrap text-sm text-stone-600 sm:block">{formatOrderDate(order.created_at)}</p>
      <p className="text-right text-sm font-semibold text-stone-900">
        {formatPrice(order.item_subtotal_usd)}
        <span className="block text-[11px] font-normal text-stone-500">item total</span>
      </p>
      {formatStatus(order.status)}
      <button
        type="button"
        onClick={() => onView(order)}
        className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-stone-200 px-3 text-xs font-semibold text-stone-700 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800"
      >
        <Eye className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">View</span>
      </button>
    </div>
  );
}

function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [updatingId, setUpdatingId] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);

  useEffect(() => {
    if (!selectedOrder) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSelectedOrder(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedOrder]);

  const loadOrders = useCallback(() => {
    let active = true;
    setLoading(true);
    setError("");
    listAdminOrders(adminSupabase, {
      search,
      status,
      page,
      pageSize: ADMIN_ORDER_PAGE_SIZE,
    })
      .then(({ orders: rows, totalCount: count }) => {
        if (!active) return;
        setOrders(rows);
        setTotalCount(count);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load orders.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [page, reloadKey, search, status]);

  useEffect(() => loadOrders(), [loadOrders]);

  const pageCount = Math.max(1, Math.ceil(totalCount / ADMIN_ORDER_PAGE_SIZE));
  const showingFrom = totalCount === 0 ? 0 : page * ADMIN_ORDER_PAGE_SIZE + 1;
  const showingTo = Math.min((page + 1) * ADMIN_ORDER_PAGE_SIZE, totalCount);

  const changeStatus = async (order, nextStatus) => {
    setUpdatingId(order.id);
    setError("");
    setNotice("");
    try {
      await updateAdminOrderStatus(adminSupabase, order.id, nextStatus);
      setNotice(`${order.reference_code} marked ${nextStatus.toLowerCase()}.`);
      setSelectedOrder((current) => current?.id === order.id
        ? { ...current, status: nextStatus }
        : current);
      setReloadKey((key) => key + 1);
    } catch (updateError) {
      setError(updateError.message || "Unable to update order status.");
    } finally {
      setUpdatingId("");
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Store operations</p>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">Orders</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
            Review buyer requests, contact customers, and update order status.
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white px-4 py-2.5">
          <p className="text-xs font-medium text-stone-500">Matching orders</p>
          <p className="mt-0.5 text-xl font-bold text-stone-900">{loading ? "…" : totalCount.toLocaleString()}</p>
        </div>
      </header>

      {(error || notice) && (
        <div role={error ? "alert" : "status"} className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
          {error ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <Check className="mt-0.5 h-4 w-4 shrink-0" />}
          <span className="min-w-0 flex-1">{error || notice}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => { setError(""); setNotice(""); }} className="rounded p-0.5 hover:bg-black/5"><X className="h-4 w-4" /></button>
        </div>
      )}

      <section className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(0); }}
              placeholder="Search reference, product, phone or address"
              className="h-10 w-full rounded-xl border border-stone-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                aria-pressed={status === filter}
                onClick={() => { setStatus(filter); setPage(0); }}
                className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${status === filter ? "bg-emerald-600 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"}`}
              >
                {filter === "all" ? "All" : filter}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              aria-label="Refresh orders"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </section>

      <p className="text-xs leading-5 text-stone-500">
        These records are buyer inquiries. The marketplace does not currently record payment or verified sales totals.
      </p>

      {loading ? (
        <div className="space-y-3" aria-label="Loading orders">
          {Array.from({ length: 3 }, (_, index) => <div key={index} className="h-52 animate-pulse rounded-2xl border border-stone-100 bg-white" />)}
        </div>
      ) : error && orders.length === 0 ? (
        <div className="rounded-2xl border border-red-100 bg-white px-5 py-12 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
          <p className="mt-3 font-semibold text-stone-900">Orders could not be loaded</p>
          <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Try again</button>
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-14 text-center">
          <ClipboardList className="mx-auto h-9 w-9 text-stone-300" />
          <p className="mt-3 font-semibold text-stone-900">No orders found</p>
          <p className="mt-1 text-sm text-stone-500">Buyer product requests will appear here.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto_auto] gap-3 border-b border-stone-200 bg-stone-50 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-stone-500 sm:grid">
            <span>Product / Order</span>
            <span>Buyer</span>
            <span>Order date</span>
            <span className="text-right">Subtotal</span>
            <span>Status</span>
            <span>Action</span>
          </div>
          {orders.map((order) => (
            <OrderListRow key={order.id} order={order} onView={setSelectedOrder} />
          ))}
        </div>
      )}

      {!loading && totalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3">
          <p className="text-xs text-stone-500">Showing {showingFrom}–{showingTo} of {totalCount.toLocaleString()}</p>
          <div className="flex items-center gap-2">
            <button type="button" disabled={page <= 0} onClick={() => setPage((current) => Math.max(0, current - 1))} className="inline-flex h-9 items-center gap-1 rounded-lg border border-stone-200 px-3 text-xs font-semibold text-stone-700 disabled:opacity-40">
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <span className="text-xs text-stone-500">{page + 1} / {pageCount}</span>
            <button type="button" disabled={page + 1 >= pageCount} onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))} className="inline-flex h-9 items-center gap-1 rounded-lg border border-stone-200 px-3 text-xs font-semibold text-stone-700 disabled:opacity-40">
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-3 backdrop-blur-sm sm:p-6"
          onClick={() => setSelectedOrder(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-order-detail-title"
            className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-center justify-between gap-3 border-b border-stone-100 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <h2 id="admin-order-detail-title" className="font-display text-lg font-bold text-stone-900">Order details</h2>
                <p className="truncate text-xs text-stone-500">{selectedOrder.product_name}</p>
              </div>
              <button
                type="button"
                aria-label="Close order details"
                onClick={() => setSelectedOrder(null)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-800"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="max-h-[calc(100dvh-7rem)] overflow-y-auto p-3 sm:p-5">
              <OrderDetails
                order={selectedOrder}
                busy={updatingId === selectedOrder.id}
                onChangeStatus={changeStatus}
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export { AdminOrdersPage };
