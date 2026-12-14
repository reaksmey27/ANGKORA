import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  CalendarDays,
  Download,
  Package,
  Printer,
  Search,
  Users,
  X,
} from "lucide-react";
import { adminSupabase } from "../../../services/adminSupabase";
import { fetchAdminReports } from "../../../services/adminReports";
import { createAdminReportsCsv } from "../../../utils/adminReportExports";
import {
  getSalesDateRange,
  SALES_DATE_FILTERS,
} from "../../../utils/adminAnalytics";

const RechartsReportsChart = lazy(() => import("../components/AdminSalesChart.jsx"));

function getLocalDateInputValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatNumber(value) {
  return new Intl.NumberFormat().format(value);
}

function ReportsSkeleton() {
  return (
    <div aria-label="Loading reports" className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="h-32 animate-pulse rounded-2xl bg-stone-200"
          />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-80 animate-pulse rounded-2xl bg-stone-200"
          />
        ))}
      </div>
    </div>
  );
}

function ReportStat({ label, value, detail, icon: Icon }) {
  return (
    <article className="break-inside-avoid rounded-2xl border border-stone-200 bg-white p-5 shadow-sm print:shadow-none">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-stone-500">{label}</p>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums text-stone-900">
            {formatNumber(value)}
          </p>
          <p className="mt-2 text-xs leading-5 text-stone-500">{detail}</p>
        </div>
        <span className="rounded-xl bg-emerald-50 p-3 text-[#059669] print:hidden">
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </article>
  );
}

function EmptyReport({ title, description }) {
  return (
    <div className="flex min-h-44 flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-stone-50 px-5 py-7 text-center">
      <BarChart3 className="h-7 w-7 text-stone-400" />
      <p className="mt-3 text-sm font-medium text-stone-700">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-5 text-stone-500">
        {description}
      </p>
    </div>
  );
}

function ReportChartCard({
  title,
  description,
  data,
  type = "line",
  emptyTitle,
  emptyDescription,
}) {
  const hasData = data.some((row) => row.count > 0);

  return (
    <section className="min-w-0 break-inside-avoid rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6 print:shadow-none">
      <div className="mb-4">
        <h2 className="font-display text-base font-semibold text-stone-900">
          {title}
        </h2>
        <p className="mt-1 text-xs leading-5 text-stone-500">{description}</p>
      </div>
      <div className="h-64 min-w-0">
        {hasData ? (
          <Suspense
            fallback={
              <div className="h-full animate-pulse rounded-xl bg-stone-100" />
            }
          >
            <RechartsReportsChart
              type={type}
              data={data}
              dataKey="count"
            />
          </Suspense>
        ) : (
          <EmptyReport
            title={emptyTitle}
            description={emptyDescription}
          />
        )}
      </div>
    </section>
  );
}

function downloadCsv(contents) {
  const blob = new Blob(["\uFEFF", contents], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `cambodia-deals-reports-${getLocalDateInputValue()}.csv`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function AdminReportsPage() {
  const [dateFilter, setDateFilter] = useState("last7");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [search, setSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exportError, setExportError] = useState("");
  const [timezone] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Phnom_Penh",
  );
  const period = useMemo(
    () => getSalesDateRange(dateFilter, customStart, customEnd),
    [dateFilter, customStart, customEnd],
  );
  const today = getLocalDateInputValue();

  useEffect(() => {
    if (!period.valid) {
      setLoading(false);
      setReportData(null);
      setError("");
      return undefined;
    }

    let active = true;
    setLoading(true);
    setReportData(null);
    setError("");
    fetchAdminReports(adminSupabase, period, timezone)
      .then((data) => {
        if (active) setReportData(data);
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || "Unable to load reports.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [period, timezone, refreshKey]);

  const normalizedSearch = search.trim().toLocaleLowerCase();
  const categories = useMemo(() => {
    if (!reportData) return [];
    if (!normalizedSearch) return reportData.categories;
    return reportData.categories.filter((category) =>
      [category.name, category.nameKm, category.slug]
        .filter(Boolean)
        .some((value) => value.toLocaleLowerCase().includes(normalizedSearch)),
    );
  }, [normalizedSearch, reportData]);
  const products = useMemo(() => {
    if (!reportData) return [];
    if (!normalizedSearch) return reportData.productPerformance;
    return reportData.productPerformance.filter((product) =>
      [product.name, product.category]
        .filter(Boolean)
        .some((value) => value.toLocaleLowerCase().includes(normalizedSearch)),
    );
  }, [normalizedSearch, reportData]);

  const categoryChartData = useMemo(() => {
    const topCategories = categories.slice(0, 8).map((category) => ({
      label: category.name,
      count: category.count,
    }));
    if (categories.length > 8) {
      topCategories.push({
        label: "Other categories",
        count: categories.slice(8).reduce((total, category) => total + category.count, 0),
      });
    }
    return topCategories;
  }, [categories]);

  const handleExport = () => {
    setExportError("");
    try {
      downloadCsv(
        createAdminReportsCsv(reportData, {
          categories,
          products,
        }),
      );
    } catch (exportFailure) {
      setExportError(exportFailure.message || "Unable to export reports.");
    }
  };

  return (
    <div className="space-y-6 print:space-y-4">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
            Cambodia Deals analytics
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-stone-900 sm:text-3xl">
            Reports
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">
            Explore product, category, and verified user records from Supabase.
            Sales and revenue appear only when real order data is available.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!reportData}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={!reportData}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#059669] px-3 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </section>

      <section className="print:hidden rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.8fr)]">
          <div>
            <label
              htmlFor="admin-report-period"
              className="mb-1.5 block text-xs font-semibold text-stone-600"
            >
              Report date range
            </label>
            <select
              id="admin-report-period"
              value={dateFilter}
              onChange={(event) => setDateFilter(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-800 outline-none focus:border-[#059669] focus:ring-2 focus:ring-emerald-100"
            >
              {SALES_DATE_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {dateFilter === "custom" && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-stone-600">
                  Start date
                  <input
                    type="date"
                    value={customStart}
                    max={today}
                    onChange={(event) => setCustomStart(event.target.value)}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm font-normal text-stone-800 outline-none focus:border-[#059669] focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
                <label className="text-xs font-semibold text-stone-600">
                  End date
                  <input
                    type="date"
                    value={customEnd}
                    max={today}
                    onChange={(event) => setCustomEnd(event.target.value)}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm font-normal text-stone-800 outline-none focus:border-[#059669] focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
              </div>
            )}
          </div>
          <div>
            <label
              htmlFor="admin-report-search"
              className="mb-1.5 block text-xs font-semibold text-stone-600"
            >
              Search reports
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="admin-report-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search products or categories"
                className="min-h-11 w-full rounded-xl border border-stone-300 bg-white pl-10 pr-10 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-emerald-100"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear report search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
        {dateFilter === "custom" && !period.valid && (
          <p role="status" className="mt-3 text-sm text-amber-800">
            {period.label}
          </p>
        )}
        {period.valid && (
          <p className="mt-3 text-xs text-stone-500">
            Showing activity from <strong>{period.label}</strong>. Product and
            account totals reflect current records.
          </p>
        )}
      </section>

      {exportError && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {exportError}
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="inline-flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            className="min-h-9 rounded-lg border border-red-300 px-3 text-xs font-semibold hover:bg-red-100 print:hidden"
          >
            Try again
          </button>
        </div>
      )}

      {loading && <ReportsSkeleton />}

      {!loading && reportData && (
        <>
          <section aria-label="Report summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <ReportStat
              label="Total Products"
              value={reportData.summary.totalProducts}
              detail="Current catalog records"
              icon={Package}
            />
            <ReportStat
              label="Published Products"
              value={reportData.summary.publishedProducts}
              detail="Currently visible in the marketplace"
              icon={BarChart3}
            />
            <ReportStat
              label="Draft Products"
              value={reportData.summary.draftProducts}
              detail="Currently unpublished"
              icon={Package}
            />
            <ReportStat
              label="Total Users"
              value={reportData.summary.totalUsers}
              detail="Registered profiles"
              icon={Users}
            />
            <ReportStat
              label="New Users"
              value={reportData.summary.newUsers}
              detail={`Registered · ${period.label}`}
              icon={Users}
            />
            <ReportStat
              label="Products Added"
              value={reportData.summary.productsCreated}
              detail={`Added · ${period.label}`}
              icon={CalendarDays}
            />
          </section>

          <section className="grid gap-5 lg:grid-cols-2" aria-label="Growth reports">
            <ReportChartCard
              title="Product Growth"
              description={`Products created by ${reportData.range?.bucket || "day"} · ${period.label}`}
              data={reportData.productGrowth}
              type="line"
              emptyTitle="No products added in this range"
              emptyDescription="There are no product creation records for the selected dates."
            />
            <ReportChartCard
              title="User Growth"
              description={`New profiles by ${reportData.range?.bucket || "day"} · ${period.label}`}
              data={reportData.userGrowth}
              type="line"
              emptyTitle="No new users in this range"
              emptyDescription="There are no profile registrations for the selected dates."
            />
          </section>

          <section className="grid gap-5 lg:grid-cols-2" aria-label="Catalog reports">
            <ReportChartCard
              title="Category Distribution"
              description="Catalog products grouped by category"
              data={categoryChartData}
              type="bar"
              emptyTitle="No category data available"
              emptyDescription="Product category assignments will appear here when catalog records exist."
            />
            <ReportChartCard
              title="Product Publishing"
              description="Current published and draft catalog totals"
              data={[
                {
                  label: "Published",
                  count: reportData.productPublishing.published,
                },
                { label: "Draft", count: reportData.productPublishing.draft },
              ]}
              type="bar"
              emptyTitle="No products to report"
              emptyDescription="Published and draft counts will appear when products are added."
            />
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <section className="min-w-0 break-inside-avoid rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6 print:shadow-none">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-stone-900">
                  Popular Products & Performance
                </h2>
                <p className="mt-1 text-xs leading-5 text-stone-500">
                  Up to 50 products with the most buyer inquiries · {period.label}
                </p>
                <p className="mt-1 text-xs leading-5 text-stone-500">
                  Inquiries measure expressed interest, not completed orders or sales.
                </p>
              </div>
              {products.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[34rem] text-left text-sm">
                    <thead>
                      <tr className="border-b border-stone-200 text-xs text-stone-500">
                        <th scope="col" className="pb-3 pr-4 font-medium">Product</th>
                        <th scope="col" className="pb-3 pr-4 font-medium">Category</th>
                        <th scope="col" className="pb-3 pr-4 font-medium">Status</th>
                        <th scope="col" className="pb-3 text-right font-medium">Inquiries</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products.map((product) => (
                        <tr
                          key={product.id}
                          className="border-b border-stone-100 last:border-0"
                        >
                          <td className="max-w-56 py-3 pr-4 font-medium text-stone-800">
                            <span className="block truncate">{product.name}</span>
                          </td>
                          <td className="py-3 pr-4 text-stone-600">
                            {product.category || "Uncategorized"}
                          </td>
                          <td className="py-3 pr-4">
                            <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs text-stone-700">
                              {product.published ? "Published" : "Draft"}
                            </span>
                          </td>
                          <td className="py-3 text-right font-semibold tabular-nums text-stone-800">
                            {formatNumber(product.inquiries)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyReport
                  title={normalizedSearch ? "No matching products" : "No product inquiries in this range"}
                  description={
                    normalizedSearch
                      ? "Try another search term or clear the search field."
                      : "Products appear here only when real buyer inquiries have been recorded."
                  }
                />
              )}
            </section>

            <section className="min-w-0 break-inside-avoid rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6 print:shadow-none">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-stone-900">
                  Category Report
                </h2>
                <p className="mt-1 text-xs leading-5 text-stone-500">
                  Current product totals by category
                </p>
              </div>
              {categories.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[24rem] text-left text-sm">
                    <thead>
                      <tr className="border-b border-stone-200 text-xs text-stone-500">
                        <th scope="col" className="pb-3 pr-4 font-medium">Category</th>
                        <th scope="col" className="pb-3 pr-4 font-medium">Khmer</th>
                        <th scope="col" className="pb-3 text-right font-medium">Products</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categories.map((category) => (
                        <tr
                          key={category.id || category.slug || "uncategorized"}
                          className="border-b border-stone-100 last:border-0"
                        >
                          <td className="py-3 pr-4 font-medium text-stone-800">
                            {category.name}
                          </td>
                          <td className="py-3 pr-4 text-stone-600">
                            {category.nameKm || "—"}
                          </td>
                          <td className="py-3 text-right font-semibold tabular-nums text-stone-800">
                            {formatNumber(category.count)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyReport
                  title={normalizedSearch ? "No matching categories" : "No category data available"}
                  description={
                    normalizedSearch
                      ? "Try another search term or clear the search field."
                      : "Categories will appear when the catalog contains product records."
                  }
                />
              )}
            </section>
          </section>

          <section className="break-inside-avoid rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6 print:border-stone-300 print:bg-white">
            <div className="flex items-start gap-3">
              <span className="rounded-xl bg-white p-2.5 text-amber-800 print:hidden">
                <BarChart3 className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-semibold text-stone-900">
                  Sales and Revenue
                </h2>
                <p className="mt-1 text-sm leading-6 text-stone-700">
                  {reportData.sales.available
                    ? `Real order records are available for this report. ${reportData.sales.message}`
                    : reportData.sales.message ||
                      "No real order or payment records are available."}
                </p>
                {!reportData.sales.available && (
                  <p className="mt-2 text-xs leading-5 text-stone-600">
                    Product inquiries are not treated as orders, sales, or revenue.
                    No sales figures have been estimated.
                  </p>
                )}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export { AdminReportsPage };
