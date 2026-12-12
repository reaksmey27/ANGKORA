import assert from "node:assert/strict";
import test from "node:test";
import { createInitialAppState, loadAppState } from "./storageService.js";

test("initial app state starts without seeded member or activity data", () => {
  const state = createInitialAppState();

  assert.equal(state.profile.username, "");
  assert.equal(state.profile.displayName, "");
  assert.equal(state.profile.joinedAt, null);
  assert.deepEqual(state.cart, []);
  assert.deepEqual(state.inquiries, []);
  assert.deepEqual(state.activity, []);
  assert.deepEqual(state.notifications, []);
});

test("loading saved state removes old seed records and preserves user-created records", () => {
  const savedState = {
    profile: {
      username: "member_kh",
      displayName: "Sophea Chea",
      phone: "+855 12 480 219",
      city: "Phnom Penh · Koh Pich",
      hairProfile: "Dior · Chanel · Floral & Amber Fragrances",
      joinedAt: "2026-09-14T08:00:00.000Z"
    },
    cart: [{ productId: "dior-miss-dior-edp" }],
    inquiries: [{ id: "inq-1042" }, { id: "inq-user" }],
    activity: [
      { id: "act-1", category: "inquiry" },
      { id: "act-user", category: "profile" }
    ],
    notifications: [
      { id: "notif-1", category: "campaign" },
      { id: "notif-user", category: "account" }
    ]
  };
  const previousWindow = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem: (key) => key === "malis_care_luxury_v2" ? JSON.stringify(savedState) : null
    }
  };

  try {
    const state = loadAppState();

    assert.equal(state.profile.username, "");
    assert.equal(state.profile.displayName, "");
    assert.equal(state.profile.phone, "");
    assert.equal(state.profile.city, "");
    assert.equal(state.profile.hairProfile, "");
    assert.equal(state.profile.joinedAt, null);
    assert.deepEqual(state.cart, []);
    assert.deepEqual(state.inquiries, [{ id: "inq-user" }]);
    assert.deepEqual(state.activity, [{ id: "act-user", category: "profile" }]);
    assert.deepEqual(state.notifications, [{ id: "notif-user", category: "account" }]);
  } finally {
    if (previousWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = previousWindow;
    }
  }
});
