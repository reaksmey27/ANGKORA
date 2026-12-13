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
      "custom",
    ],
  );
  assert.ok(EVENT_TEMPLATES.every((template) => template.theme.primaryColor));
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
