import assert from "node:assert/strict";
import test from "node:test";
import {
  saveAdminMarketplaceSettings,
  saveAdminProfile,
  updateAdminPassword,
  validateMarketplaceSettings,
} from "./adminMarketplaceSettings.js";

function validSettings(overrides = {}) {
  return {
    marketplaceName: "Cambodia Deals",
    marketplaceLogoPath: null,
    marketplaceDescription: "A local marketplace.",
    contactEmail: "help@example.com",
    contactPhone: "",
    contactTelegram: "",
    currency: "USD",
    khrPerUsd: null,
    defaultLanguage: "en",
    defaultTheme: "light",
    primaryColor: "#801428",
    secondaryColor: "#C29B61",
    backgroundColor: "#FAF9F7",
    appearanceSettings: {
      homepageLayout: "standard",
      buttonStyle: "rounded",
      productCardStyle: "standard",
      categoryCardStyle: "standard",
    },
    homepageSections: {
      heroBanner: true,
      categories: true,
      featuredProducts: true,
    },
    showHomepageBanners: true,
    featuredProductIds: null,
    ...overrides,
  };
}

test("marketplace settings validate currency conversion and homepage options", () => {
  assert.equal(validateMarketplaceSettings(validSettings()).currency, "USD");
  assert.equal(
    validateMarketplaceSettings(
      validSettings({ currency: "KHR", khrPerUsd: 4100 }),
    ).khr_per_usd,
    4100,
  );
  assert.throws(
    () =>
      validateMarketplaceSettings(
        validSettings({ currency: "KHR", khrPerUsd: null }),
      ),
    /KHR-per-USD rate/,
  );
  assert.throws(
    () =>
      validateMarketplaceSettings(
        validSettings({
          homepageSections: { heroBanner: "yes" },
        }),
      ),
    /enabled or disabled/,
  );
});

test("marketplace settings save only validated fields via the singleton upsert", async () => {
  const calls = [];
  const settingsRow = {
    ...validSettings(),
    id: true,
    marketplace_name: "Cambodia Deals",
    marketplace_logo_path: null,
  };
  const client = {
    from(table) {
      assert.equal(table, "app_settings");
      const builder = {
        upsert(row, options) {
          calls.push({ row, options });
          return this;
        },
        select() {
          return this;
        },
        single() {
          return Promise.resolve({ data: settingsRow, error: null });
        },
      };
      return builder;
    },
    storage: {
      from() {
        return {
          getPublicUrl(path) {
            return { data: { publicUrl: `https://example.test/${path}` } };
          },
        };
      },
    },
  };

  const result = await saveAdminMarketplaceSettings(client, validSettings());
  assert.equal(calls[0].row.id, true);
  assert.deepEqual(calls[0].options, { onConflict: "id" });
  assert.equal(calls[0].row.marketplace_name, "Cambodia Deals");
  assert.equal(result.settings.marketplaceName, "Cambodia Deals");
});

test("admin profile changes use a restricted RPC and password validation", async () => {
  const calls = [];
  const client = {
    rpc(name, payload) {
      calls.push({ name, payload });
      return Promise.resolve({
        data: {
          id: "admin-row",
          auth_user_id: "auth-user",
          display_name: "Updated Admin",
          avatar_path: null,
        },
        error: null,
      });
    },
    storage: {
      from() {
        return {
          getPublicUrl(path) {
            return { data: { publicUrl: `https://example.test/${path}` } };
          },
        };
      },
    },
    auth: {
      updateUser: async ({ password }) => {
        calls.push({ password });
        return { error: null };
      },
    },
  };

  const saved = await saveAdminProfile(
    client,
    { auth_user_id: "auth-user", avatar_path: null },
    { displayName: "Updated Admin" },
  );
  await updateAdminPassword(client, "a-secure-password", "a-secure-password");

  assert.equal(saved.admin.display_name, "Updated Admin");
  assert.deepEqual(calls[0], {
    name: "admin_update_profile",
    payload: {
      p_display_name: "Updated Admin",
      p_avatar_path: null,
    },
  });
  await assert.rejects(
    updateAdminPassword(client, "short", "short"),
    /at least 12 characters/,
  );
  await assert.rejects(
    updateAdminPassword(client, "a-secure-password", "different-password"),
    /confirmation does not match/,
  );
});

test("admin profile failures are surfaced without ignoring RPC errors", async () => {
  const client = {
    rpc: async () => ({
      data: null,
      error: { message: "permission denied" },
    }),
    storage: { from: () => ({ getPublicUrl: () => ({ data: {} }) }) },
  };
  await assert.rejects(
    saveAdminProfile(
      client,
      { auth_user_id: "auth-user" },
      { displayName: "Updated Admin" },
    ),
    /Unable to save admin profile: permission denied/,
  );
});
