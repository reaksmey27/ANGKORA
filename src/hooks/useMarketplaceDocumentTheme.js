import { useEffect } from "react";
import { normalizeEventTheme } from "../utils/eventThemes";

const MARKETPLACE_DECORATIONS = {
  "khmer-new-year": "khmer-pattern",
  "pchum-ben": "pchum-ben",
  "water-festival": "water",
  christmas: "christmas",
  "new-year": "fireworks",
  "valentines-day": "hearts",
  "womens-day": "hearts",
  "black-friday": "sale",
  "back-to-school": "sale",
  "summer-sale": "water",
  "independence-day": "fireworks",
  halloween: "halloween",
};

const EVENT_DATA_ATTRIBUTES = [
  "data-event-theme",
  "data-event-header",
  "data-event-banner",
  "data-event-buttons",
  "data-event-product-cards",
  "data-event-category-cards",
  "data-event-icons",
  "data-event-badges",
  "data-event-decoration",
  "data-event-layout",
  "data-event-animation",
  "data-event-animation-speed",
];

const EVENT_COLOR_PROPERTIES = [
  "--event-primary",
  "--event-secondary",
  "--event-background",
  "--event-text",
];

function clearEventTheme(root, settings) {
  EVENT_DATA_ATTRIBUTES.forEach((attribute) => root.removeAttribute(attribute));
  EVENT_COLOR_PROPERTIES.forEach((property) => root.style.removeProperty(property));
  root.style.setProperty("--tg-accent", settings.primaryColor);
  root.style.setProperty("--tg-champagne", settings.secondaryColor);
}

function useMarketplaceDocumentTheme(settings, selectedTheme, activeEvent) {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.marketplaceLayout = settings.appearanceSettings.homepageLayout;
    root.dataset.marketplaceButtons = settings.appearanceSettings.buttonStyle;
    root.dataset.marketplaceProductCards = settings.appearanceSettings.productCardStyle;
    root.dataset.marketplaceCategoryCards = settings.appearanceSettings.categoryCardStyle;
    root.style.setProperty("--marketplace-primary", settings.primaryColor);
    root.style.setProperty("--marketplace-secondary", settings.secondaryColor);
    root.style.setProperty("--marketplace-background", settings.backgroundColor);
    root.style.setProperty("--tg-accent", settings.primaryColor);
    root.style.setProperty("--tg-champagne", settings.secondaryColor);
    document.title = settings.marketplaceName;
  }, [settings]);

  useEffect(() => {
    const root = document.documentElement;
    const themeKey = selectedTheme?.key ?? "default";
    root.dataset.marketplaceTheme = themeKey;

    const themeSettings = selectedTheme
      ? selectedTheme.themeSettings
      : activeEvent?.themeSettings;
    if (!themeSettings) {
      clearEventTheme(root, settings);
      return;
    }

    const theme = normalizeEventTheme(themeSettings);
    const decoration = MARKETPLACE_DECORATIONS[themeKey] ?? theme.decoration;
    root.dataset.eventTheme = "active";
    root.dataset.eventHeader = theme.headerDesign;
    root.dataset.eventBanner = theme.homepageBanner;
    root.dataset.eventButtons = theme.buttonStyle;
    root.dataset.eventProductCards = theme.productCardStyle;
    root.dataset.eventCategoryCards = theme.categoryCardStyle;
    root.dataset.eventIcons = theme.iconStyle;
    root.dataset.eventBadges = theme.badgeStyle;
    root.dataset.eventDecoration = decoration;
    root.dataset.eventLayout = theme.homepageLayout;
    root.dataset.eventAnimation = theme.animationEnabled ? decoration : "none";
    root.dataset.eventAnimationSpeed = theme.animationSpeed;
    root.style.setProperty("--event-primary", theme.primaryColor);
    root.style.setProperty("--event-secondary", theme.secondaryColor);
    root.style.setProperty("--event-background", theme.backgroundColor);
    root.style.setProperty("--event-text", theme.textColor);
    root.style.setProperty("--tg-accent", theme.primaryColor);
    root.style.setProperty("--tg-champagne", theme.secondaryColor);
  }, [activeEvent, selectedTheme, settings]);
}

export { useMarketplaceDocumentTheme };
