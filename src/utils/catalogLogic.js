import { formatMarketplaceCurrency } from "./marketplaceSettings.js";

function filterCatalogItems(items, category, searchQuery) {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  return items.filter((item) => {
    const matchesCategory = category === "all" || item.category === category;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;
    return (item.brand?.toLowerCase().includes(normalizedQuery) ?? false) || item.name.toLowerCase().includes(normalizedQuery) || item.subtitle.toLowerCase().includes(normalizedQuery) || item.description.toLowerCase().includes(normalizedQuery) || item.keyIngredients.some((ing) => ing.toLowerCase().includes(normalizedQuery));
  });
}
function getBannerSlides(items) {
  const featuredWithMedia = items.filter((item) => item.featured && Boolean(item.imageUrl));
  if (featuredWithMedia.length > 0) return featuredWithMedia;
  const anyWithMedia = items.filter((item) => Boolean(item.imageUrl));
  if (anyWithMedia.length > 0) return anyWithMedia;
  const featured = items.filter((item) => item.featured);
  return featured.length > 0 ? featured : items;
}
function getHomepageSlides(banners, items) {
  return Array.isArray(banners) && banners.length > 0
    ? banners
    : getBannerSlides(items);
}
function getNextSlideIndex(currentIndex, total, delta) {
  if (total <= 0) return 0;
  const normalizedCurrent = (currentIndex % total + total) % total;
  return (normalizedCurrent + delta + total) % total;
}
function getDiscountInfo(item) {
  const hasPrice = typeof item.priceUsd === "number" && Number.isFinite(item.priceUsd) && item.priceUsd > 0;
  const hasOriginal = typeof item.originalPriceUsd === "number" && Number.isFinite(item.originalPriceUsd) && item.originalPriceUsd > 0;
  const rawPct = typeof item.discountPercent === "number" && Number.isFinite(item.discountPercent) ? Math.round(item.discountPercent) : 0;
  if (hasPrice && hasOriginal && item.originalPriceUsd > item.priceUsd) {
    const computedPct = rawPct > 0 && rawPct < 100 ? rawPct : Math.round((item.originalPriceUsd - item.priceUsd) / item.originalPriceUsd * 100);
    return {
      hasDiscount: computedPct > 0,
      discountPercent: computedPct,
      finalPrice: item.priceUsd,
      originalPrice: item.originalPriceUsd
    };
  }
  if (hasPrice && rawPct > 0 && rawPct < 100) {
    return {
      hasDiscount: true,
      discountPercent: rawPct,
      finalPrice: Math.round(item.priceUsd * (1 - rawPct / 100)),
      originalPrice: item.priceUsd
    };
  }
  if (rawPct > 0 && rawPct < 100) {
    return {
      hasDiscount: true,
      discountPercent: rawPct,
      finalPrice: item.priceUsd,
      originalPrice: item.originalPriceUsd
    };
  }
  return {
    hasDiscount: false,
    discountPercent: 0,
    finalPrice: item.priceUsd,
    originalPrice: void 0
  };
}
function addItemToCart(cart, product, quantity = 1) {
  const safeQty = Math.max(1, Math.min(20, Math.floor(quantity)));
  const existing = cart.find((item) => item.productId === product.id);
  if (existing) {
    return cart.map(
      (item) => item.productId === product.id ? { ...item, quantity: Math.min(20, item.quantity + safeQty) } : item
    );
  }
  const discount = getDiscountInfo(product);
  return [
    ...cart,
    {
      productId: product.id,
      sku: product.sku,
      brand: product.brand,
      productName: product.name,
      volume: product.volume,
      priceUsd: discount.finalPrice ?? product.priceUsd,
      originalPriceUsd: discount.hasDiscount ? discount.originalPrice : void 0,
      discountPercent: discount.hasDiscount ? discount.discountPercent : void 0,
      imageUrl: product.imageUrl,
      illustrationKey: product.illustrationKey,
      quantity: safeQty
    }
  ];
}
function updateCartItemQuantity(cart, productId, delta) {
  return cart.map((item) => {
    if (item.productId !== productId) return item;
    const nextQuantity = Math.min(20, item.quantity + delta);
    return nextQuantity > 0 ? { ...item, quantity: nextQuantity } : null;
  }).filter((item) => item !== null);
}
function countCartItems(cart) {
  return cart.reduce((sum, item) => sum + item.quantity, 0);
}
function calculateCartSubtotal(cart) {
  return cart.reduce((sum, item) => sum + (item.priceUsd ?? 0) * item.quantity, 0);
}
function calculateCartSavings(cart) {
  return cart.reduce((sum, item) => {
    if (typeof item.originalPriceUsd === "number" && typeof item.priceUsd === "number" && item.originalPriceUsd > item.priceUsd) {
      return sum + (item.originalPriceUsd - item.priceUsd) * item.quantity;
    }
    return sum;
  }, 0);
}
function getCartItemQuantity(cart, productId) {
  return cart.find((item) => item.productId === productId)?.quantity ?? 0;
}
function countUnreadNotifications(notifications) {
  return notifications.filter((item) => !item.read).length;
}
function filterNotifications(notifications, mode) {
  if (mode === "unread") {
    return notifications.filter((item) => !item.read);
  }
  return notifications;
}
function filterInquiries(inquiries, statusFilter, searchQuery) {
  const q = searchQuery.trim().toLowerCase();
  return inquiries.filter((inq) => {
    const matchesStatus = statusFilter === "all" || inq.status === statusFilter;
    if (!matchesStatus) return false;
    if (!q) return true;
    return inq.productName.toLowerCase().includes(q) || inq.referenceCode.toLowerCase().includes(q) || inq.deliveryDistrict.toLowerCase().includes(q);
  });
}
function filterActivityLog(activity, category) {
  if (category === "all") return activity;
  return activity.filter((item) => item.category === category);
}
function validateProfileForm(input) {
  const errors = {};
  if (!input.displayName.trim() || input.displayName.trim().length < 2) {
    errors.displayName = "Display name must be at least 2 characters.";
  }
  const cleanedPhone = input.phone.trim();
  if (cleanedPhone && !/^[+\d\s()-]{6,20}$/.test(cleanedPhone)) {
    errors.phone = "Enter a valid Cambodian or international phone number.";
  }
  if (!input.city.trim()) {
    errors.city = "Please enter your city or district.";
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
function validateInquiryForm(input) {
  const errors = {};
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 20) {
    errors.quantity = "Quantity must be between 1 and 20 units.";
  }
  if (!input.deliveryDistrict.trim() || input.deliveryDistrict.trim().length < 2) {
    errors.deliveryDistrict = "Enter a delivery district in Cambodia (e.g., Koh Pich, BKK1).";
  }
  const cleanedPhone = (input.phone ?? "").trim();
  if (input.requirePhone && !cleanedPhone) {
    errors.phone = "Enter your phone number or share it from Telegram.";
  } else if (cleanedPhone && !/^[+\d\s()-]{6,20}$/.test(cleanedPhone)) {
    errors.phone = "Enter a valid Cambodian or international phone number.";
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
function formatOrderShareSummary(input) {
  const marketplaceName = input.marketplaceName?.trim();
  const lines = [marketplaceName ? `${marketplaceName} Order` : "Cambodia Deals Order"];
  const formatPrice = (amount) =>
    input.currencySettings
      ? formatMarketplaceCurrency(amount, input.currencySettings)
      : `$${amount.toLocaleString()}`;
  if (input.referenceCodes.length > 0) {
    lines.push(`Ref: ${input.referenceCodes.join(", ")}`);
  }
  for (const item of input.items) {
    const pricePart = typeof item.lineTotalUsd === "number" && Number.isFinite(item.lineTotalUsd) ? ` (${formatPrice(item.lineTotalUsd)})` : "";
    lines.push(`\u2022 ${item.quantity} \xD7 ${item.productName}${pricePart}`);
  }
  if (typeof input.totalUsd === "number" && input.totalUsd > 0) {
    lines.push(`Total: ${formatPrice(input.totalUsd)}`);
  }
  if (input.phone?.trim()) {
    lines.push(`Phone: ${input.phone.trim()}`);
  }
  if (input.deliveryDistrict.trim()) {
    lines.push(`Location: ${input.deliveryDistrict.trim()}`);
  }
  if (input.note?.trim()) {
    lines.push(`Note: ${input.note.trim()}`);
  }
  return lines.join("\n");
}
function validateSupportForm(input) {
  const errors = {};
  if (!input.subject.trim() || input.subject.trim().length < 3) {
    errors.subject = "Please provide a brief subject (at least 3 characters).";
  }
  if (!input.message.trim() || input.message.trim().length < 10) {
    errors.message = "Please describe your question in at least 10 characters.";
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
function formatRelativeTime(isoString, nowMs = Date.now()) {
  const timestamp = Date.parse(isoString);
  if (Number.isNaN(timestamp)) return "Just now";
  const diffSeconds = Math.max(0, Math.floor((nowMs - timestamp) / 1e3));
  if (diffSeconds < 60) return "Just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric"
  });
}
export {
  addItemToCart,
  calculateCartSavings,
  calculateCartSubtotal,
  countCartItems,
  countUnreadNotifications,
  filterActivityLog,
  filterCatalogItems,
  filterInquiries,
  filterNotifications,
  formatOrderShareSummary,
  formatRelativeTime,
  getBannerSlides,
  getCartItemQuantity,
  getDiscountInfo,
  getHomepageSlides,
  getNextSlideIndex,
  updateCartItemQuantity,
  validateInquiryForm,
  validateProfileForm,
  validateSupportForm
};
