const DEFAULT_EVENT_THEME = Object.freeze({
  primaryColor: "#801428",
  secondaryColor: "#c29b61",
  backgroundColor: "#FAF9F7",
  textColor: "#292524",
  headerDesign: "classic",
  homepageBanner: "overlay",
  buttonStyle: "rounded",
  productCardStyle: "classic",
  categoryCardStyle: "pills",
  iconStyle: "outline",
  badgeStyle: "pill",
  decoration: "none",
  homepageLayout: "standard",
  animationEnabled: true,
  animationSpeed: "normal",
});

const EVENT_THEME_CHOICES = Object.freeze({
  headerDesign: ["classic", "centered", "festive"],
  homepageBanner: ["overlay", "compact", "framed"],
  buttonStyle: ["rounded", "pill", "square"],
  productCardStyle: ["classic", "outlined", "elevated"],
  categoryCardStyle: ["pills", "tiles", "image"],
  iconStyle: ["outline", "filled", "festive"],
  badgeStyle: ["pill", "ribbon", "starburst"],
  decoration: [
    "none",
    "khmer-pattern",
    "pchum-ben",
    "water",
    "snowflakes",
    "christmas",
    "fireworks",
    "hearts",
    "sale",
    "halloween",
  ],
  homepageLayout: ["standard", "wide", "compact"],
  animationSpeed: ["slow", "normal", "fast"],
});

const EVENT_TEMPLATES = Object.freeze([
  {
    key: "khmer-new-year",
    name: "Khmer New Year",
    nameKm: "បុណ្យចូលឆ្នាំថ្មីប្រពៃណីជាតិខ្មែរ",
    description: "Celebrate Khmer New Year with special marketplace offers.",
    descriptionKm: "អបអរបុណ្យចូលឆ្នាំថ្មីប្រពៃណីជាតិខ្មែរជាមួយការផ្តល់ជូនពិសេស។",
    theme: {
      ...DEFAULT_EVENT_THEME,
      primaryColor: "#9A3412",
      secondaryColor: "#FACC15",
      backgroundColor: "#FFF7ED",
      textColor: "#431407",
      headerDesign: "festive",
      buttonStyle: "pill",
      categoryCardStyle: "tiles",
      iconStyle: "festive",
      badgeStyle: "ribbon",
      decoration: "khmer-pattern",
      homepageLayout: "wide",
    },
  },
  {
    key: "pchum-ben",
    name: "Pchum Ben",
    nameKm: "បុណ្យភ្ជុំបិណ្ឌ",
    description: "A thoughtful collection for Pchum Ben.",
    descriptionKm: "ជ្រើសរើសផលិតផលពិសេសសម្រាប់ពិធីបុណ្យភ្ជុំបិណ្ឌ។",
    theme: {
      ...DEFAULT_EVENT_THEME,
      primaryColor: "#6D28D9",
      secondaryColor: "#F59E0B",
      backgroundColor: "#FAF5FF",
      textColor: "#2E1065",
      headerDesign: "centered",
      productCardStyle: "elevated",
      decoration: "pchum-ben",
    },
  },
  {
    key: "water-festival",
    name: "Water Festival (Bon Om Touk)",
    nameKm: "ព្រះរាជពិធីបុណ្យអុំទូក",
    description: "Celebrate the Water Festival with seasonal picks.",
    descriptionKm: "អបអរព្រះរាជពិធីបុណ្យអុំទូកជាមួយផលិតផលតាមរដូវកាល។",
    theme: {
      ...DEFAULT_EVENT_THEME,
      primaryColor: "#0369A1",
      secondaryColor: "#FACC15",
      backgroundColor: "#F0F9FF",
      textColor: "#0C4A6E",
      headerDesign: "festive",
      homepageBanner: "framed",
      buttonStyle: "pill",
      decoration: "water",
    },
  },
  {
    key: "christmas",
    name: "Christmas",
    nameKm: "បុណ្យណូអែល",
    description: "Find thoughtful gifts for the Christmas season.",
    descriptionKm: "ស្វែងរកកាដូពិសេសសម្រាប់រដូវកាលបុណ្យណូអែល។",
    theme: {
      ...DEFAULT_EVENT_THEME,
      primaryColor: "#B91C1C",
      secondaryColor: "#15803D",
      backgroundColor: "#FEF2F2",
      textColor: "#450A0A",
      headerDesign: "festive",
      buttonStyle: "rounded",
      badgeStyle: "starburst",
      decoration: "christmas",
      animationEnabled: true,
      animationSpeed: "slow",
    },
  },
  {
    key: "new-year",
    name: "New Year",
    nameKm: "បុណ្យចូលឆ្នាំសកល",
    description: "Welcome the New Year with fresh finds and offers.",
    descriptionKm: "ស្វាគមន៍ឆ្នាំថ្មីជាមួយផលិតផល និងការផ្តល់ជូនថ្មីៗ។",
    theme: {
      ...DEFAULT_EVENT_THEME,
      primaryColor: "#1D4ED8",
      secondaryColor: "#FBBF24",
      backgroundColor: "#EFF6FF",
      textColor: "#172554",
      headerDesign: "centered",
      homepageLayout: "wide",
      decoration: "fireworks",
    },
  },
  {
    key: "valentines-day",
    name: "Valentine's Day",
    nameKm: "បុណ្យនៃក្តីស្រឡាញ់",
    description: "Share a little love with a special gift.",
    descriptionKm: "ចែករំលែកក្តីស្រឡាញ់ជាមួយកាដូពិសេស។",
    theme: {
      ...DEFAULT_EVENT_THEME,
      primaryColor: "#BE123C",
      secondaryColor: "#FB7185",
      backgroundColor: "#FFF1F2",
      textColor: "#4C0519",
      buttonStyle: "pill",
      productCardStyle: "elevated",
      decoration: "hearts",
    },
  },
  {
    key: "womens-day",
    name: "International Women's Day",
    nameKm: "ទិវានារីអន្តរជាតិ",
    description: "Celebrate women with curated offers.",
    descriptionKm: "អបអរសាទរនារីជាមួយការផ្តល់ជូនពិសេស។",
    theme: {
      ...DEFAULT_EVENT_THEME,
      primaryColor: "#7E22CE",
      secondaryColor: "#EC4899",
      backgroundColor: "#FAF5FF",
      textColor: "#3B0764",
      headerDesign: "centered",
      categoryCardStyle: "tiles",
      decoration: "hearts",
    },
  },
  {
    key: "black-friday",
    name: "Black Friday",
    nameKm: "ប្រូម៉ូសិនថ្ងៃសុក្រខ្មៅ",
    description: "Discover limited-time Black Friday deals.",
    descriptionKm: "ស្វែងរកការបញ្ចុះតម្លៃពិសេសក្នុងថ្ងៃសុក្រខ្មៅ។",
    theme: {
      ...DEFAULT_EVENT_THEME,
      primaryColor: "#111827",
      secondaryColor: "#FBBF24",
      backgroundColor: "#F3F4F6",
      textColor: "#111827",
      buttonStyle: "square",
      productCardStyle: "outlined",
      badgeStyle: "starburst",
      decoration: "sale",
    },
  },
  {
    key: "back-to-school",
    name: "Back to School",
    nameKm: "ត្រឡប់ទៅសាលារៀន",
    description: "Get ready for a new school year.",
    descriptionKm: "ត្រៀមខ្លួនសម្រាប់ឆ្នាំសិក្សាថ្មី។",
    theme: {
      ...DEFAULT_EVENT_THEME,
      primaryColor: "#1D4ED8",
      secondaryColor: "#F97316",
      backgroundColor: "#EFF6FF",
      textColor: "#172554",
      categoryCardStyle: "tiles",
      productCardStyle: "outlined",
      decoration: "sale",
    },
  },
  {
    key: "summer-sale",
    name: "Summer Sale",
    nameKm: "ប្រូម៉ូសិនរដូវក្តៅ",
    description: "Bright deals for the summer season.",
    descriptionKm: "ការផ្តល់ជូនដ៏ស្រស់ស្រាយសម្រាប់រដូវក្តៅ។",
    theme: {
      ...DEFAULT_EVENT_THEME,
      primaryColor: "#0E7490",
      secondaryColor: "#FACC15",
      backgroundColor: "#ECFEFF",
      textColor: "#164E63",
      buttonStyle: "pill",
      homepageBanner: "compact",
      decoration: "water",
    },
  },
  {
    key: "independence-day",
    name: "Independence Day",
    nameKm: "ទិវាបុណ្យឯករាជ្យជាតិ",
    description: "Celebrate Cambodia with a special collection.",
    descriptionKm: "អបអរសាទរកម្ពុជាជាមួយការជ្រើសរើសផលិតផលពិសេស។",
    theme: {
      ...DEFAULT_EVENT_THEME,
      primaryColor: "#1E3A8A",
      secondaryColor: "#DC2626",
      backgroundColor: "#EFF6FF",
      textColor: "#172554",
      headerDesign: "festive",
      badgeStyle: "ribbon",
      decoration: "fireworks",
    },
  },
  {
    key: "halloween",
    name: "Halloween",
    nameKm: "បុណ្យហាឡូវីន",
    description: "A playful Halloween collection with seasonal colors.",
    descriptionKm: "ការជ្រើសរើសផលិតផលបែបរីករាយសម្រាប់បុណ្យហាឡូវីន។",
    theme: {
      ...DEFAULT_EVENT_THEME,
      primaryColor: "#7C2D12",
      secondaryColor: "#F97316",
      backgroundColor: "#FFF7ED",
      textColor: "#431407",
      headerDesign: "festive",
      badgeStyle: "starburst",
      decoration: "halloween",
    },
  },
  {
    key: "custom",
    name: "Custom Event",
    nameKm: "ព្រឹត្តិការណ៍ផ្ទាល់ខ្លួន",
    description: "",
    descriptionKm: "",
    theme: { ...DEFAULT_EVENT_THEME },
  },
]);

function isThemeColor(value) {
  return typeof value === "string" && /^#[\da-fA-F]{6}$/.test(value);
}

function normalizeEventTheme(value) {
  const input = value && typeof value === "object" ? value : {};
  const result = {};
  for (const key of [
    "primaryColor",
    "secondaryColor",
    "backgroundColor",
    "textColor",
  ]) {
    result[key] = isThemeColor(input[key])
      ? input[key].toUpperCase()
      : DEFAULT_EVENT_THEME[key];
  }
  for (const [key, choices] of Object.entries(EVENT_THEME_CHOICES)) {
    result[key] = choices.includes(input[key])
      ? input[key]
      : DEFAULT_EVENT_THEME[key];
  }
  result.animationEnabled = input.animationEnabled !== false;
  return result;
}

function getEventTemplate(templateKey) {
  return (
    EVENT_TEMPLATES.find((template) => template.key === templateKey) ??
    EVENT_TEMPLATES.at(-1)
  );
}

export {
  DEFAULT_EVENT_THEME,
  EVENT_TEMPLATES,
  EVENT_THEME_CHOICES,
  getEventTemplate,
  isThemeColor,
  normalizeEventTheme,
};
