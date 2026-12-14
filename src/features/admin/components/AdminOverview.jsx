import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { BarChart3, Package, ShoppingBag, Tags, Users } from "lucide-react";
import { adminSupabase } from "../../../services/adminSupabase";
import { fetchAdminDashboardData } from "../../../services/adminAnalytics";
import {
  getSalesDateRange,
  SALES_DATE_FILTERS,
} from "../../../utils/adminAnalytics";

const RechartsSalesChart = lazy(() => import("./AdminSalesChart.jsx"));

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function formatActivityDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

function DashboardSkeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-stone-200 ${className}`}
    />
  );
}

function OverviewStatCard({ label, value, description, icon: Icon, loading, accent = false }) {
  return (
    <article className={`min-w-0 rounded-2xl border p-4 transition-all sm:p-5 ${accent ? "border-emerald-600 bg-emerald-600 text-white shadow-sm" : "border-white/80 bg-white text-stone-900 shadow-[0_4px_18px_rgba(34,74,104,0.04)] hover:border-sky-100"}`}>
      <div className="flex items-center justify-between gap-3">
        <p className={`truncate text-sm font-medium ${accent ? "text-white/90" : "text-stone-600"}`}>{label}</p>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${accent ? "bg-white/15 text-white" : "bg-sky-50 text-[#059669]"}`}>
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
      </div>
      {loading ? (
        <DashboardSkeleton className={`mt-4 h-8 w-28 ${accent ? "bg-white/25" : ""}`} />
      ) : (
        <p className={`mt-3 break-words font-display text-2xl font-bold tracking-tight tabular-nums sm:text-3xl ${accent ? "text-white" : "text-stone-900"}`}>
          {value}
        </p>
      )}
      <p className={`mt-2 text-xs leading-5 ${accent ? "text-white/75" : "text-stone-500"}`}>{description}</p>
    </article>
  );
}

function NoSalesData({ periodLabel }) {
  return (
    <div className="flex h-full min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-sky-100 bg-sky-50/40 px-5 py-8 text-center">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-emerald-600 shadow-sm">
        <BarChart3 className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="mt-3 text-sm font-semibold text-stone-800">No sales data yet</p>
        <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-stone-500">
          Order tracking is not connected. Sales charts will appear here when real data is available for {periodLabel}.
        </p>
      </div>
    </div>
  );
}

function CatalogStatusCard({ published, drafts, loading, available }) {
  const total = published + drafts;
  const publishedPercent = total > 0 ? (published / total) * 100 : 0;
  const chartStyle = {
    background: total > 0
      ? `conic-gradient(#10b981 0 ${publishedPercent}%, #dbeafe ${publishedPercent}% 100%)`
      : "conic-gradient(#e2e8f0 0 100%)",
  };

  return (
    <article className="rounded-2xl border border-white/80 bg-white p-4 shadow-[0_4px_18px_rgba(34,74,104,0.04)] sm:p-5">
      <div>
        <h2 className="font-display text-base font-semibold text-stone-900">Catalog status</h2>
        <p className="mt-1 text-xs text-stone-500">Published products and drafts</p>
      </div>
      <div className="mt-5 flex min-h-40 items-center justify-center gap-6 sm:gap-8">
        <div className="relative grid h-32 w-32 shrink-0 place-items-center rounded-full p-3" style={chartStyle} role="img" aria-label={`${published} published products and ${drafts} draft products`}>
          <div className="grid h-full w-full place-items-center rounded-full bg-white text-center">
            {loading ? <DashboardSkeleton className="h-6 w-12" /> : <><span className="font-display text-2xl font-bold tabular-nums text-stone-900">{available ? total.toLocaleString() : "—"}</span><span className="text-[10px] text-stone-500">{available ? "products" : "unavailable"}</span></>}
          </div>
        </div>
        <div className="space-y-4 text-sm">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <div><p className="text-xs text-stone-500">Published</p><p className="font-semibold tabular-nums text-stone-800">{loading || !available ? "—" : published.toLocaleString()}</p></div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-200" />
            <div><p className="text-xs text-stone-500">Drafts</p><p className="font-semibold tabular-nums text-stone-800">{loading || !available ? "—" : drafts.toLocaleString()}</p></div>
          </div>
        </div>
      </div>
    </article>
  );
}

function SalesChart({ type, data, dataKey, periodLabel }) {
  if (!data?.length) return <NoSalesData periodLabel={periodLabel} />;

  return (
    <Suspense fallback={<DashboardSkeleton className="h-full w-full" />}>
      <RechartsSalesChart type={type} data={data} dataKey={dataKey} />
    </Suspense>
  );
}

function SalesChartCard({ title, description, type, data, dataKey, periodLabel }) {
  return (
    <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
      <div className="mb-4">
        <h2 className="font-display text-base font-semibold">{title}</h2>
        <p className="mt-1 text-xs leading-5 text-stone-500">{description}</p>
      </div>
      <div className="h-56 min-w-0">
        <SalesChart
          type={type}
          data={data}
          dataKey={dataKey}
          periodLabel={periodLabel}
        />
      </div>
    </section>
  );
}

function OverviewListSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <DashboardSkeleton className="h-10 w-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <DashboardSkeleton className="h-4 w-2/3" />
            <DashboardSkeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

function AdminOverview() {
  const [salesFilter, setSalesFilter] = useState("last7");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const salesPeriod = useMemo(
    () => getSalesDateRange(salesFilter, customStart, customEnd),
    [salesFilter, customStart, customEnd, refreshKey],
  );

  useEffect(() => {
    const refreshVisibleDashboard = () => {
      if (document.visibilityState === "visible") {
        setRefreshKey((key) => key + 1);
      }
    };
    const refreshInterval = window.setInterval(refreshVisibleDashboard, 30_000);
    window.addEventListener("focus", refreshVisibleDashboard);
    document.addEventListener("visibilitychange", refreshVisibleDashboard);

    return () => {
      window.clearInterval(refreshInterval);
      window.removeEventListener("focus", refreshVisibleDashboard);
      document.removeEventListener("visibilitychange", refreshVisibleDashboard);
    };
  }, []);

  useEffect(() => {
    if (!salesPeriod.valid) {
      setLoading(false);
      setError("");
      return undefined;
    }

    let active = true;
    setLoading(true);
    setError("");
    fetchAdminDashboardData(adminSupabase)
      .then((data) => {
        if (active) setDashboardData(data);
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || "Unable to load dashboard analytics.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [salesPeriod, refreshKey]);

  const metrics = dashboardData?.metrics;
  const cards = [
    {
      label: "Total Users",
      value: metrics?.totalUsers?.toLocaleString() ?? "Unavailable",
      description: "Buyer profiles in Supabase",
      icon: Users,
    },
    {
      label: "Total Products",
      value: metrics?.totalProducts?.toLocaleString() ?? "Unavailable",
      description: "All catalog products",
      icon: Package,
    },
    {
      label: "Published Products",
      value: metrics?.publishedProducts?.toLocaleString() ?? "Unavailable",
      description: "Visible in the marketplace",
      icon: ShoppingBag,
    },
    {
      label: "Draft Products",
      value: metrics?.draftProducts?.toLocaleString() ?? "Unavailable",
      description: "Not published",
      icon: Tags,
    },
  ];

  const chartData = dashboardData?.salesCharts;
  const charts = [
    {
      title: "Daily Sales",
      description: "Recorded sales by day",
      type: "bar",
      data: chartData?.daily,
      dataKey: "sales",
    },
    {
      title: "Weekly Sales",
      description: "Recorded sales by week",
      type: "line",
      data: chartData?.weekly,
      dataKey: "sales",
    },
    {
      title: "Monthly Sales",
      description: "Recorded sales by month",
      type: "bar",
      data: chartData?.monthly,
      dataKey: "sales",
    },
    {
      title: "Revenue Comparison",
      description: "Recorded revenue over the selected period",
      type: "area",
      data: chartData?.revenueComparison,
      dataKey: "revenue",
    },
    {
      title: "Order Statistics",
      description: "Orders by status",
      type: "bar",
      data: chartData?.orders,
      dataKey: "orders",
    },
    {
      title: "Top-Selling Products",
      description: "Products ranked by real completed sales",
      type: "bar",
      data: chartData?.topProducts,
      dataKey: "unitsSold",
    },
  ];

  return (
    <div className="-m-4 min-h-[calc(100vh-4rem)] space-y-6 bg-[#F1F7FB] p-4 sm:-m-6 sm:p-6 lg:-m-8 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
            Admin dashboard
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            Overview
          </h1>
          <p className="mt-1.5 text-sm text-stone-500">
            A quick look at your users and product catalog.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label
              htmlFor="sales-date-filter"
              className="mb-1 block text-xs font-medium text-stone-500"
            >
              Sales period
            </label>
            <select
              id="sales-date-filter"
              value={salesFilter}
              onChange={(event) => setSalesFilter(event.target.value)}
              className="min-h-10 rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-700 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
            >
              {SALES_DATE_FILTERS.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </div>
            <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            disabled={loading}
            className="min-h-10 rounded-xl border border-stone-300 bg-white px-4 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-60"
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      {salesFilter === "custom" && (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-stone-200 bg-white p-4">
          <label className="block text-xs font-medium text-stone-600">
            Start date
            <input
              type="date"
              required
              value={customStart}
              max={customEnd || undefined}
              onChange={(event) => setCustomStart(event.target.value)}
              className="mt-1.5 block min-h-10 rounded-xl border border-stone-300 bg-white px-3 text-sm outline-none focus:border-[#059669]"
            />
          </label>
          <label className="block text-xs font-medium text-stone-600">
            End date
            <input
              type="date"
              required
              value={customEnd}
              min={customStart || undefined}
              onChange={(event) => setCustomEnd(event.target.value)}
              className="mt-1.5 block min-h-10 rounded-xl border border-stone-300 bg-white px-3 text-sm outline-none focus:border-[#059669]"
            />
          </label>
          {!salesPeriod.valid && (
            <p role="alert" className="pb-2 text-sm text-red-700">
              {salesPeriod.label}
            </p>
          )}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {error}
        </p>
      )}

      <section aria-labelledby="overview-stats-title" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="overview-stats-title" className="font-display text-base font-semibold text-stone-900">Marketplace summary</h2>
          <span className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-medium text-stone-500">Live data</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ label, value, description, icon }, index) => (
            <OverviewStatCard
              key={label}
              label={label}
              value={value}
              description={description}
              icon={icon}
              loading={loading}
              accent={index === 0}
            />
          ))}
        </div>
      </section>

      <section aria-label="Analytics" className="grid gap-3 xl:grid-cols-[1.55fr_1fr]">
        <article className="rounded-2xl border border-white/80 bg-white p-4 shadow-[0_4px_18px_rgba(34,74,104,0.04)] sm:p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 id="sales-analytics-title" className="font-display text-base font-semibold text-stone-900">Sales overview</h2>
              <p className="mt-1 text-xs text-stone-500">{salesPeriod.label}</p>
            </div>
            <span className="rounded-full bg-stone-50 px-2.5 py-1 text-[11px] text-stone-500">Sales</span>
          </div>
          {charts.some((chart) => chart.data?.length) ? (
            <div className="grid gap-3">
            {charts.filter((chart) => chart.data?.length).map((chart) => (
              <SalesChartCard
                key={chart.title}
                {...chart}
                periodLabel={salesPeriod.label}
              />
            ))}
            </div>
          ) : <NoSalesData periodLabel={salesPeriod.label} />}
        </article>
        <CatalogStatusCard
          published={metrics?.publishedProducts ?? 0}
          drafts={metrics?.draftProducts ?? 0}
          loading={loading}
          available={Boolean(dashboardData)}
        />
      </section>

      <section aria-label="Recent marketplace updates" className="grid gap-3 xl:grid-cols-[1fr_1.35fr]">
        <article className="rounded-2xl border border-white/80 bg-white p-4 shadow-[0_4px_18px_rgba(34,74,104,0.04)] sm:p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold">Recent Activity</h2>
            <p className="mt-1 text-xs text-stone-500">
              Latest activity records from the marketplace.
            </p>
          </div>
          {loading && !dashboardData ? (
            <OverviewListSkeleton />
          ) : dashboardData?.recentActivity.length ? (
            <ul className="divide-y divide-stone-100">
              {dashboardData.recentActivity.map((activity) => (
                <li key={activity.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm font-medium text-stone-800">
                    {activity.title}
                  </p>
                  <p className="mt-1 text-sm leading-5 text-stone-600">
                    {activity.detail}
                  </p>
                  <p className="mt-1 text-xs text-stone-400">
                    {formatActivityDate(activity.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          ) : dashboardData ? (
            <p className="rounded-xl bg-stone-50 p-5 text-center text-sm text-stone-500">
              No activity has been recorded yet.
            </p>
          ) : (
            <p className="rounded-xl bg-stone-50 p-5 text-center text-sm text-stone-500">
              Activity data is unavailable.
            </p>
          )}
        </article>

        <article className="rounded-2xl border border-white/80 bg-white p-4 shadow-[0_4px_18px_rgba(34,74,104,0.04)] sm:p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold">Latest Products</h2>
            <p className="mt-1 text-xs text-stone-500">
              Recently added products from the catalog.
            </p>
          </div>
          {loading && !dashboardData ? (
            <OverviewListSkeleton />
          ) : dashboardData?.latestProducts.length ? (
            <ul className="divide-y divide-stone-100">
              {dashboardData.latestProducts.map((product) => (
                <li
                  key={product.id}
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt=""
                      className="h-11 w-11 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669]">
                      <Package className="h-5 w-5" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-stone-800">
                      {product.name}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      {product.price_usd == null
                        ? "Price not set"
                        : currencyFormatter.format(Number(product.price_usd))}
                      {" · "}
                      {product.is_published ? "Published" : "Draft"}
                    </p>
                  </div>
                  <span className="hidden text-right text-xs text-stone-400 sm:block">
                    {formatActivityDate(product.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          ) : dashboardData ? (
            <p className="rounded-xl bg-stone-50 p-5 text-center text-sm text-stone-500">
              No products have been added yet.
            </p>
          ) : (
            <p className="rounded-xl bg-stone-50 p-5 text-center text-sm text-stone-500">
              Product data is unavailable.
            </p>
          )}
        </article>
      </section>
    </div>
  );
}

export { AdminOverview };
