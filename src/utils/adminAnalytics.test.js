import assert from "node:assert/strict";
import test from "node:test";
import { fetchAdminDashboardData } from "../services/adminAnalytics.js";
import {
  getSalesDateRange,
  SALES_DATE_FILTERS,
} from "./adminAnalytics.js";

function createQueryBuilder(result, table, callIndex, calls) {
  let publishedOnly = false;
  const builder = {
    select() {
      return this;
    },
    eq(column, value) {
      if (column === "is_published" && value === true) publishedOnly = true;
      return this;
    },
    lte() {
      return this;
    },
    gt() {
      return this;
    },
    order() {
      return this;
    },
    limit() {
      return this;
    },
    then(resolve, reject) {
      calls.push({ table, publishedOnly, callIndex });
      return Promise.resolve(result(publishedOnly, callIndex)).then(
        resolve,
        reject,
      );
    },
  };
  return builder;
}

function createSupabaseMock(overrides = {}) {
  const calls = [];
  const tableCallCounts = new Map();
  const results = {
    profiles: () => ({ count: 12, data: null, error: null }),
    products: () => ({ count: 8, data: null, error: null }),
    publishedProducts: () => ({ count: 5, data: null, error: null }),
    activity: () => ({
      count: null,
      data: [{ id: "activity-1", title: "Buyer joined" }],
      error: null,
    }),
    latestProducts: () => ({
      count: null,
      data: [{ id: "product-1", name: "Real catalog product" }],
      error: null,
    }),
    activeEvents: () => ({ count: 0, data: null, error: null }),
    ...overrides,
  };

  return {
    calls,
    client: {
      from(table) {
        const callIndex = tableCallCounts.get(table) ?? 0;
        tableCallCounts.set(table, callIndex + 1);
        const result = () => {
          if (table === "profiles") return results.profiles();
          if (table === "user_activity") return results.activity();
          if (table === "events") return results.activeEvents();
          if (table === "catalog_items") return results.products();
          return { count: null, data: null, error: null };
        };
        return createQueryBuilder(
          (publishedOnly, index) => {
            if (table === "catalog_items" && publishedOnly) {
              return results.publishedProducts();
            }
            if (table === "catalog_items" && index === 2) {
              return results.latestProducts();
            }
            return result();
          },
          table,
          callIndex,
          calls,
        );
      },
    },
  };
}

test("sales date filters return real, inclusive local date ranges", () => {
  const now = new Date(2026, 11, 13, 14, 55);
  const today = getSalesDateRange("today", "", "", now);
  assert.equal(today.valid, true);
  assert.equal(new Date(today.from).getDate(), 13);
  assert.equal(new Date(today.to).getTime(), now.getTime());

  const last7 = getSalesDateRange("last7", "", "", now);
  assert.equal(last7.valid, true);
  assert.equal(new Date(last7.from).getDate(), 7);
  assert.equal(new Date(last7.to).getTime(), now.getTime());

  const last30 = getSalesDateRange("last30", "", "", now);
  assert.equal(new Date(last30.from).getMonth(), 10);
  assert.equal(new Date(last30.from).getDate(), 14);

  const thisWeek = getSalesDateRange("thisWeek", "", "", now);
  assert.equal(new Date(thisWeek.from).getDate(), 7);

  const thisMonth = getSalesDateRange("thisMonth", "", "", now);
  assert.equal(new Date(thisMonth.from).getDate(), 1);

  const thisYear = getSalesDateRange("thisYear", "", "", now);
  assert.equal(new Date(thisYear.from).getMonth(), 0);
  assert.equal(new Date(thisYear.from).getDate(), 1);

  const yesterday = getSalesDateRange("yesterday", "", "", now);
  assert.equal(new Date(yesterday.from).getDate(), 12);
  assert.equal(new Date(yesterday.from).getHours(), 0);
  assert.equal(new Date(yesterday.to).getHours(), 23);

  const custom = getSalesDateRange("custom", "2026-12-01", "2026-12-03", now);
  assert.equal(custom.valid, true);
  assert.equal(new Date(custom.from).getDate(), 1);
  assert.equal(new Date(custom.to).getDate(), 3);
  assert.equal(SALES_DATE_FILTERS.length, 8);
});

test("invalid and reversed custom sales ranges are rejected", () => {
  assert.equal(getSalesDateRange("custom").valid, false);
  assert.equal(
    getSalesDateRange("custom", "2026-12-04", "2026-12-03").valid,
    false,
  );
  assert.equal(
    getSalesDateRange("custom", "2026-02-30", "2026-03-01").valid,
    false,
  );
});

test("dashboard analytics use real catalog/activity data and no fabricated sales", async () => {
  const { calls, client } = createSupabaseMock();
  const dashboard = await fetchAdminDashboardData(client);

  assert.deepEqual(dashboard.metrics, {
    totalUsers: 12,
    totalProducts: 8,
    publishedProducts: 5,
    draftProducts: 3,
    totalOrders: 0,
    totalSales: 0,
    totalRevenue: 0,
    activeEvents: 0,
  });
  assert.equal(dashboard.recentActivity[0].title, "Buyer joined");
  assert.equal(dashboard.latestProducts[0].name, "Real catalog product");
  assert.deepEqual(dashboard.salesCharts, {
    daily: [],
    weekly: [],
    monthly: [],
    revenueComparison: [],
    orders: [],
    topProducts: [],
  });
  assert.equal(calls.some(({ table }) => table === "orders"), false);
  assert.equal(calls.some(({ table }) => table === "events"), true);
});

test("dashboard counts only events that are active within their schedule", async () => {
  const { client } = createSupabaseMock({
    activeEvents: () => ({ count: 2, data: null, error: null }),
  });
  const dashboard = await fetchAdminDashboardData(client);
  assert.equal(dashboard.metrics.activeEvents, 2);
});

test("dashboard query failures are surfaced with the affected data source", async () => {
  const { client } = createSupabaseMock({
    profiles: () => ({
      count: null,
      data: null,
      error: { message: "permission denied" },
    }),
  });

  await assert.rejects(
    fetchAdminDashboardData(client),
    /Unable to load users: permission denied/,
  );
});
