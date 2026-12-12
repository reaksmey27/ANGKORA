import assert from "node:assert/strict";
import test from "node:test";
import { sharedStore } from "./sharedStore.js";

test("shared store starts without seeded content, users, or activity", () => {
  const bootstrap = sharedStore.getPublicBootstrap({});

  assert.deepEqual(bootstrap.items, []);
  assert.deepEqual(bootstrap.categories, []);
  assert.deepEqual(sharedStore.users, []);
  assert.deepEqual(sharedStore.activityFeed, []);
});

test("overview analytics report actual zero activity instead of sample metrics", () => {
  const { chartSeries } = sharedStore.buildOverviewAnalytics();

  assert.equal(chartSeries.length, 7);
  assert.ok(chartSeries.every((day) => day.activeUsers === 0));
  assert.ok(chartSeries.every((day) => day.newRegistrations === 0));
  assert.ok(chartSeries.every((day) => day.inquiries === 0));
});
