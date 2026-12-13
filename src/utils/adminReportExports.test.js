import assert from "node:assert/strict";
import test from "node:test";
import { createAdminReportsCsv } from "./adminReportExports.js";

const report = {
  summary: {
    totalProducts: 4,
    publishedProducts: 3,
    draftProducts: 1,
    productsCreated: 2,
    totalUsers: 9,
    newUsers: 3,
  },
  productGrowth: [{ label: "2026-12-13", count: 2 }],
  userGrowth: [{ label: "2026-12-13", count: 3 }],
  categories: [{ name: "Beauty", nameKm: "សម្រស់", count: 4 }],
  productPublishing: { published: 3, draft: 1 },
  productPerformance: [
    {
      name: "Real item",
      inquiries: 2,
      category: "Beauty",
      published: true,
    },
  ],
  sales: {
    available: false,
    orders: null,
    revenue: null,
    message: "No orders or payment data.",
  },
};

test("CSV exports real report totals and labels inquiry interest separately", () => {
  const csv = createAdminReportsCsv(report);

  assert.match(csv, /"Summary","Total users","9",""/);
  assert.match(csv, /"Product inquiry interest","Real item","2","Beauty · Published"/);
  assert.match(csv, /"Sales and revenue","Unavailable","","No orders or payment data\."/);
  assert.doesNotMatch(csv, /"Revenue","0"/);
});

test("CSV protects text cells against formula execution and escapes quotes", () => {
  const csv = createAdminReportsCsv(report, {
    categories: [{ name: ' =HYPERLINK("https://example.com")', count: 1 }],
    products: [],
  });

  assert.ok(csv.includes('"\' =HYPERLINK(""https://example.com"")"'));
});
