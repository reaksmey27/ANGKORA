import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_EVENT_THEME,
  EVENT_TEMPLATES,
  normalizeEventTheme,
} from "./eventThemes.js";

test("event presets cover the supported Cambodian holidays and promotions", () => {
  assert.deepEqual(
    EVENT_TEMPLATES.map((template) => template.key),
    [
      "khmer-new-year",
      "pchum-ben",
      "water-festival",
      "christmas",
      "new-year",
      "valentines-day",
      "womens-day",
      "black-friday",
      "back-to-school",
      "summer-sale",
      "independence-day",
      "halloween",
      "custom",
    ],
  );
  assert.ok(EVENT_TEMPLATES.every((template) => template.theme.primaryColor));
  const christmas = EVENT_TEMPLATES.find((template) => template.key === "christmas");
  assert.equal(christmas.theme.decoration, "christmas");
  assert.equal(christmas.theme.animationEnabled, true);
  const khmerNewYear = EVENT_TEMPLATES.find((template) => template.key === "khmer-new-year");
  const pchumBen = EVENT_TEMPLATES.find((template) => template.key === "pchum-ben");
  assert.equal(khmerNewYear.theme.decoration, "khmer-pattern");
  assert.equal(pchumBen.theme.decoration, "pchum-ben");
  assert.equal(normalizeEventTheme(pchumBen.theme).decoration, "pchum-ben");
  assert.equal(normalizeEventTheme({ animationEnabled: false }).animationEnabled, false);
});

test("theme settings reject unsafe colors and unsupported design values", () => {
  assert.deepEqual(
    normalizeEventTheme({
      primaryColor: "red; background:url(https://attacker.invalid)",
      secondaryColor: "#aabbcc",
      headerDesign: "arbitrary",
      decoration: "unknown",
    }),
    {
      ...DEFAULT_EVENT_THEME,
      secondaryColor: "#AABBCC",
    },
  );
});
