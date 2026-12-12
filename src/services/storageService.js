const LEGACY_STORAGE_KEY = "malis_care_mini_app_v1";
const STORAGE_KEY = "malis_care_luxury_v2";
const SEED_INQUIRY_IDS = new Set(["inq-1042", "inq-1035"]);
const SEED_ACTIVITY_IDS = new Set(["act-1", "act-3"]);
const SEED_NOTIFICATION_IDS = new Set(["notif-1", "notif-2"]);
const SEED_PRODUCT_IDS = new Set([
  "dior-miss-dior-edp",
  "dior-rouge-velvet-999",
  "chanel-coco-mademoiselle",
  "tomford-oud-wood",
  "lamer-creme-60",
  "dior-couture-coffret",
  "ysl-libre-intense",
  "jomalone-english-pear",
  "lancome-absolue-cream"
]);
function createInitialAppState() {
  return {
    profile: {
      telegramId: null,
      username: "",
      displayName: "",
      phone: "",
      city: "",
      hairProfile: "",
      memberTier: "Buyer",
      joinedAt: null,
      telegramVerified: false
    },
    settings: {
      theme: "light",
      language: "en",
      campaignAlerts: true,
      hapticFeedback: true
    },
    cart: [],
    inquiries: [],
    activity: [],
    notifications: [],
    supportTickets: []
  };
}
function loadAppState() {
  const fallback = createInitialAppState();
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw);
        return {
          ...fallback,
          settings: {
            theme: legacy.settings?.theme ?? fallback.settings.theme,
            language: legacy.settings?.language ?? fallback.settings.language,
            campaignAlerts: legacy.settings?.campaignAlerts ?? fallback.settings.campaignAlerts,
            hapticFeedback: legacy.settings?.hapticFeedback ?? fallback.settings.hapticFeedback
          }
        };
      }
      return fallback;
    }
    const parsed = JSON.parse(raw);
    const profile = {
      ...fallback.profile,
      ...parsed.profile ?? {},
      memberTier: parsed.profile?.memberTier === "Admin" ? "Admin" : "Buyer"
    };
    if (profile.username === "member_kh") profile.username = "";
    if (profile.displayName === "Sophea Chea") profile.displayName = "";
    if (profile.phone === "+855 12 480 219") profile.phone = "";
    if (profile.city === "Phnom Penh \xB7 Koh Pich") profile.city = "";
    if (profile.hairProfile === "Dior \xB7 Chanel \xB7 Floral & Amber Fragrances") profile.hairProfile = "";
    if (profile.joinedAt === "2026-09-14T08:00:00.000Z") profile.joinedAt = null;
    return {
      profile,
      settings: {
        theme: parsed.settings?.theme ?? fallback.settings.theme,
        language: parsed.settings?.language ?? fallback.settings.language,
        campaignAlerts: parsed.settings?.campaignAlerts ?? fallback.settings.campaignAlerts,
        hapticFeedback: parsed.settings?.hapticFeedback ?? fallback.settings.hapticFeedback
      },
      cart: Array.isArray(parsed.cart) ? parsed.cart.filter((item) => !SEED_PRODUCT_IDS.has(item.productId)) : fallback.cart,
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries.filter((item) => !SEED_INQUIRY_IDS.has(item.id)) : fallback.inquiries,
      activity: Array.isArray(parsed.activity) ? parsed.activity.filter((item) => item.category !== "routine" && !SEED_ACTIVITY_IDS.has(item.id)) : fallback.activity,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications.filter((item) => item.category !== "routine" && !SEED_NOTIFICATION_IDS.has(item.id)) : fallback.notifications,
      supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : fallback.supportTickets
    };
  } catch {
    return fallback;
  }
}
function saveAppState(state) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
  }
}
export {
  createInitialAppState,
  loadAppState,
  saveAppState
};
