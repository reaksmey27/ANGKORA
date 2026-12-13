import assert from "node:assert/strict";
import test from "node:test";
import { getCategoryDisplayName } from "./categoryDisplay.js";

test("category labels follow the selected language and fall back safely", () => {
  const category = {
    name: "Electronics",
    nameKm: "អេឡិចត្រូនិក",
  };
  assert.equal(getCategoryDisplayName(category, "en"), "Electronics");
  assert.equal(getCategoryDisplayName(category, "km"), "អេឡិចត្រូនិក");
  assert.equal(
    getCategoryDisplayName({ name: "Fashion" }, "km"),
    "Fashion",
  );
  assert.equal(
    getCategoryDisplayName({ name_km: "ផ្សេងៗ" }, "en"),
    "ផ្សេងៗ",
  );
});
