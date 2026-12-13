import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_MARKETPLACE_SETTINGS,
  formatMarketplaceCurrency,
  normalizeMarketplaceSettings,
} from "./marketplaceSettings.js";

test("marketplace settings normalize database and Edge Function fields", () => {
  const normalized = normalizeMarketplaceSettings({
    marketplace_name: "Cambodia Deals",
    currency: "KHR",
    khr_per_usd: "4100",
    default_language: "km",
    homepage_sections: { categories: false },
  });

  assert.equal(normalized.marketplaceName, "Cambodia Deals");
  assert.equal(normalized.currency, "KHR");
  assert.equal(normalized.khrPerUsd, 4100);
  assert.equal(normalized.defaultLanguage, "km");
  assert.equal(normalized.homepageSections.categories, false);
  assert.equal(normalized.homepageSections.featuredProducts, true);
});

test("currency formatting converts only with the configured KHR rate", () => {
  assert.equal(
    formatMarketplaceCurrency(2.5, {
      currency: "KHR",
      khrPerUsd: 4100,
    }),
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "KHR",
      maximumFractionDigits: 0,
    }).format(10250),
  );
  assert.equal(
    formatMarketplaceCurrency(2.5, DEFAULT_MARKETPLACE_SETTINGS),
    "$2.50",
  );
  assert.equal(
    formatMarketplaceCurrency(2.5, { currency: "KHR", khrPerUsd: null }),
    "$2.50",
  );
});
