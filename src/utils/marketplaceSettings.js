const DEFAULT_MARKETPLACE_SETTINGS = Object.freeze({
  marketplaceName: "Cambodia Deals",
  marketplaceLogoUrl: null,
  marketplaceDescription: "",
  contactEmail: "",
  contactPhone: "",
  contactTelegram: "",
  currency: "USD",
  khrPerUsd: null,
  defaultLanguage: "en",
  defaultTheme: "light",
  primaryColor: "#059669",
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
});

function normalizeMarketplaceSettings(settings = {}) {
  const appearance =
    settings.appearanceSettings ?? settings.appearance_settings ?? {};
  const homepageSections =
    settings.homepageSections ?? settings.homepage_sections ?? {};
  const rawRate = settings.khrPerUsd ?? settings.khr_per_usd;
  const rate = rawRate == null ? null : Number(rawRate);
  const savedPrimaryColor = settings.primaryColor ?? settings.primary_color;
  const primaryColor =
    typeof savedPrimaryColor === "string" &&
    savedPrimaryColor.toUpperCase() === "#801428"
      ? DEFAULT_MARKETPLACE_SETTINGS.primaryColor
      : savedPrimaryColor ?? DEFAULT_MARKETPLACE_SETTINGS.primaryColor;

  return {
    ...DEFAULT_MARKETPLACE_SETTINGS,
    ...settings,
    marketplaceName:
      settings.marketplaceName ??
      settings.marketplace_name ??
      DEFAULT_MARKETPLACE_SETTINGS.marketplaceName,
    marketplaceLogoUrl:
      settings.marketplaceLogoUrl ??
      settings.marketplace_logo_url ??
      settings.logoUrl ??
      null,
    marketplaceDescription:
      settings.marketplaceDescription ??
      settings.marketplace_description ??
      DEFAULT_MARKETPLACE_SETTINGS.marketplaceDescription,
    contactEmail: settings.contactEmail ?? settings.contact_email ?? "",
    contactPhone: settings.contactPhone ?? settings.contact_phone ?? "",
    contactTelegram:
      settings.contactTelegram ?? settings.contact_telegram ?? "",
    currency: settings.currency === "KHR" ? "KHR" : "USD",
    khrPerUsd: Number.isFinite(rate) && rate > 0 ? rate : null,
    defaultLanguage:
      settings.defaultLanguage === "km" ||
      settings.default_language === "km"
        ? "km"
        : "en",
    defaultTheme:
      settings.defaultTheme === "dark" ||
      settings.default_theme === "dark"
        ? "dark"
        : "light",
    primaryColor,
    secondaryColor:
      settings.secondaryColor ??
      settings.secondary_color ??
      DEFAULT_MARKETPLACE_SETTINGS.secondaryColor,
    backgroundColor:
      settings.backgroundColor ??
      settings.background_color ??
      DEFAULT_MARKETPLACE_SETTINGS.backgroundColor,
    appearanceSettings: {
      ...DEFAULT_MARKETPLACE_SETTINGS.appearanceSettings,
      ...appearance,
    },
    homepageSections: {
      ...DEFAULT_MARKETPLACE_SETTINGS.homepageSections,
      ...homepageSections,
    },
    showHomepageBanners:
      settings.showHomepageBanners ??
      settings.show_homepage_banners ??
      true,
    featuredProductIds:
      settings.featuredProductIds ??
      settings.featured_product_ids ??
      null,
  };
}

function formatMarketplaceCurrency(
  amountUsd,
  settings = DEFAULT_MARKETPLACE_SETTINGS,
  locale = "en-US",
) {
  const amount = Number(amountUsd);
  if (!Number.isFinite(amount)) return "";
  const normalized = normalizeMarketplaceSettings(settings);
  if (normalized.currency === "KHR" && normalized.khrPerUsd) {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "KHR",
      maximumFractionDigits: 0,
    }).format(Math.round(amount * normalized.khrPerUsd));
  }
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(amount);
}

export {
  DEFAULT_MARKETPLACE_SETTINGS,
  formatMarketplaceCurrency,
  normalizeMarketplaceSettings,
};
