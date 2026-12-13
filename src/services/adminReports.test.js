import assert from "node:assert/strict";
import test from "node:test";
import { fetchAdminReports } from "./adminReports.js";

const period = {
  valid: true,
  from: "2026-12-07T00:00:00+07:00",
  to: "2026-12-13T23:59:59+07:00",
};

function createReportsResponse(overrides = {}) {
  return {
    summary: {
      totalProducts: 12,
      publishedProducts: 8,
      draftProducts: 4,
      productsCreated: 2,
      totalUsers: 31,
      newUsers: 5,
    },
    productGrowth: [{ label: "2026-12-13", count: 2 }],
    userGrowth: [{ label: "2026-12-13", count: 5 }],
    categories: [{ id: "cat-1", name: "Beauty", count: 8 }],
    productPublishing: { published: 8, draft: 4 },
    productPerformance: [
      { id: "product-1", name: "Real product", inquiries: 3 },
    ],
    sales: {
      available: false,
      orders: null,
      revenue: null,
      message: "No order or payment records are available.",
    },
    range: { timezone: "Asia/Phnom_Penh", bucket: "day" },
    ...overrides,
  };
}

test("reports use the admin aggregate RPC with the selected range and timezone", async () => {
  const calls = [];
  const client = {
    rpc(name, payload) {
      calls.push({ name, payload });
      return Promise.resolve({ data: createReportsResponse(), error: null });
    },
  };

  const reports = await fetchAdminReports(client, period, "Asia/Phnom_Penh");

  assert.deepEqual(calls, [
    {
      name: "admin_get_reports",
      payload: {
        p_from: period.from,
        p_to: period.to,
        p_timezone: "Asia/Phnom_Penh",
      },
    },
  ]);
  assert.equal(reports.summary.newUsers, 5);
  assert.equal(reports.productPerformance[0].inquiries, 3);
  assert.deepEqual(reports.sales, {
    available: false,
    orders: null,
    revenue: null,
    message: "No order or payment records are available.",
  });
});

test("reports reject invalid date ranges without making a database request", async () => {
  let called = false;
  const client = {
    rpc() {
      called = true;
      return Promise.resolve({ data: createReportsResponse(), error: null });
    },
  };

  await assert.rejects(
    fetchAdminReports(client, { valid: false }, "Asia/Phnom_Penh"),
    /Choose a valid report date range/,
  );
  assert.equal(called, false);
});

test("reports surface database and malformed-response errors", async () => {
  const databaseFailure = {
    rpc: async () => ({
      data: null,
      error: { message: "permission denied" },
    }),
  };
  await assert.rejects(
    fetchAdminReports(databaseFailure, period, "Asia/Phnom_Penh"),
    /Unable to load reports: permission denied/,
  );

  const incompleteResponse = {
    rpc: async () => ({
      data: createReportsResponse({
        summary: { totalProducts: "not-a-count" },
      }),
      error: null,
    }),
  };
  await assert.rejects(
    fetchAdminReports(incompleteResponse, period, "Asia/Phnom_Penh"),
    /invalid product count/,
  );
});
