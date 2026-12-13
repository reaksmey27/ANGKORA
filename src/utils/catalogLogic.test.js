import test from "node:test";
import assert from "node:assert/strict";
import {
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
  getBannerSlides,
  getCartItemQuantity,
  getDiscountInfo,
  getHomepageSlides,
  getNextSlideIndex,
  updateCartItemQuantity,
  validateInquiryForm,
  validateProfileForm,
  validateSupportForm
} from "./catalogLogic.js";
const sampleCatalog = [
  {
    id: "dior-miss-dior",
    sku: "DR-MD-100",
    brand: "Dior",
    name: "Miss Dior Eau de Parfum",
    subtitle: "Velvety floral couture fragrance",
    category: "fragrance",
    volume: "100 ml",
    priceUsd: 143,
    originalPriceUsd: 168,
    discountPercent: 15,
    keyIngredients: ["Centifolia Rose", "Iris"],
    ritualStep: "Signature Fragrance",
    description: "Luminous couture rose bouquet.",
    availability: "In Stock"
  },
  {
    id: "dior-coffret",
    sku: "DR-CF-003",
    brand: "Dior",
    name: "Dior Couture Discovery Coffret",
    subtitle: "Complete gift collection",
    category: "gift-sets",
    volume: "3-Piece Coffret",
    priceUsd: 265,
    keyIngredients: ["Centifolia Rose", "Red Peony"],
    ritualStep: "Limited Gift Set",
    description: "Curated boutique coffret.",
    availability: "Limited Edition"
  },
  {
    id: "chanel-coco",
    sku: "CH-CM-100",
    brand: "Chanel",
    name: "Coco Mademoiselle Eau de Parfum",
    subtitle: "Fresh ambery floral elegance",
    category: "fragrance",
    volume: "100 ml",
    priceUsd: 175,
    keyIngredients: ["Sicilian Orange", "Jasmine"],
    ritualStep: "Signature Fragrance",
    description: "Refined amber floral composition.",
    availability: "In Stock"
  }
];
test("filterCatalogItems filters by category, brand, and search query", () => {
  assert.equal(filterCatalogItems(sampleCatalog, "all", "").length, 3);
  assert.equal(filterCatalogItems(sampleCatalog, "gift-sets", "").length, 1);
  assert.equal(filterCatalogItems(sampleCatalog, "all", "Dior").length, 2);
  assert.equal(filterCatalogItems(sampleCatalog, "all", "Chanel").length, 1);
  assert.equal(filterCatalogItems(sampleCatalog, "gift-sets", "Chanel").length, 0);
});
test("getDiscountInfo detects percentage off and regular items accurately", () => {
  const discounted = getDiscountInfo(sampleCatalog[0]);
  assert.equal(discounted.hasDiscount, true);
  assert.equal(discounted.discountPercent, 15);
  assert.equal(discounted.finalPrice, 143);
  assert.equal(discounted.originalPrice, 168);
  const regular = getDiscountInfo(sampleCatalog[2]);
  assert.equal(regular.hasDiscount, false);
  assert.equal(regular.discountPercent, 0);
  assert.equal(regular.finalPrice, 175);
  assert.equal(regular.originalPrice, void 0);
  const inferredPct = getDiscountInfo({ priceUsd: 80, originalPriceUsd: 100 });
  assert.equal(inferredPct.hasDiscount, true);
  assert.equal(inferredPct.discountPercent, 20);
});
test("getBannerSlides and getNextSlideIndex handle featured slides and wrap-around", () => {
  assert.equal(getBannerSlides([]).length, 0);
  assert.equal(getBannerSlides(sampleCatalog).length, 3);
  const featuredSample = [
    { ...sampleCatalog[0], featured: false, imageUrl: "/img-a.jpg" },
    { ...sampleCatalog[1], featured: true, imageUrl: "/img-b.jpg" },
    { ...sampleCatalog[2], featured: true, imageUrl: void 0 }
  ];
  const slides = getBannerSlides(featuredSample);
  assert.equal(slides.length, 1);
  assert.equal(slides[0].id, "dior-coffret");
  assert.equal(getNextSlideIndex(0, 4, 1), 1);
  assert.equal(getNextSlideIndex(3, 4, 1), 0);
  assert.equal(getNextSlideIndex(0, 4, -1), 3);
  assert.equal(getNextSlideIndex(2, 0, 1), 0);
});
test("homepage uses managed banners and falls back to featured products", () => {
  const managed = [{ id: "banner-1", title: "Sale" }];
  assert.equal(getHomepageSlides(managed, sampleCatalog), managed);
  assert.deepEqual(getHomepageSlides([], sampleCatalog), getBannerSlides(sampleCatalog));
  assert.deepEqual(getHomepageSlides(null, sampleCatalog), getBannerSlides(sampleCatalog));
});
test("cart helpers add, increment, decrement, remove, count, subtotal, and savings cleanly", () => {
  let cart = addItemToCart([], sampleCatalog[0]);
  assert.equal(countCartItems(cart), 1);
  assert.equal(getCartItemQuantity(cart, "dior-miss-dior"), 1);
  assert.equal(calculateCartSubtotal(cart), 143);
  assert.equal(calculateCartSavings(cart), 25);
  cart = addItemToCart(cart, sampleCatalog[0]);
  cart = addItemToCart(cart, sampleCatalog[2], 2);
  assert.equal(countCartItems(cart), 4);
  assert.equal(getCartItemQuantity(cart, "dior-miss-dior"), 2);
  assert.equal(getCartItemQuantity(cart, "chanel-coco"), 2);
  assert.equal(calculateCartSubtotal(cart), 143 * 2 + 175 * 2);
  assert.equal(calculateCartSavings(cart), 50);
  cart = updateCartItemQuantity(cart, "dior-miss-dior", -1);
  assert.equal(getCartItemQuantity(cart, "dior-miss-dior"), 1);
  cart = updateCartItemQuantity(cart, "dior-miss-dior", -1);
  assert.equal(getCartItemQuantity(cart, "dior-miss-dior"), 0);
  assert.equal(cart.length, 1);
  assert.equal(calculateCartSubtotal(cart), 350);
  assert.equal(calculateCartSavings(cart), 0);
});
test("notification counting and filtering work correctly", () => {
  const notifications = [
    { id: "1", title: "A", message: "msg", category: "campaign", read: false, createdAt: "2026-01-01" },
    { id: "2", title: "B", message: "msg", category: "inquiry", read: true, createdAt: "2026-01-01" }
  ];
  assert.equal(countUnreadNotifications(notifications), 1);
  assert.equal(filterNotifications(notifications, "unread").length, 1);
  assert.equal(filterNotifications(notifications, "all").length, 2);
});
test("filterInquiries and filterActivityLog return expected items", () => {
  const inquiries = [
    {
      id: "i1",
      referenceCode: "BE-1042",
      productId: "kenz-shampoo",
      productName: "K\xE9nz White Truffle Shampoo",
      quantity: 1,
      deliveryDistrict: "Koh Pich",
      note: "",
      status: "Pending Review",
      createdAt: "2026-01-01"
    },
    {
      id: "i2",
      referenceCode: "BE-1039",
      productId: "kenz-trio",
      productName: "K\xE9nz Premium Trio Box",
      quantity: 2,
      deliveryDistrict: "BKK1",
      note: "",
      status: "Completed",
      createdAt: "2026-01-01"
    }
  ];
  assert.equal(filterInquiries(inquiries, "Completed", "").length, 1);
  assert.equal(filterInquiries(inquiries, "all", "BKK1").length, 1);
  const logs = [
    { id: "a1", title: "Updated profile", detail: "Saved Phnom Penh", category: "profile", createdAt: "2026-01-01" },
    { id: "a2", title: "Inquiry submitted", detail: "Reserved White Truffle Shampoo", category: "inquiry", createdAt: "2026-01-01" }
  ];
  assert.equal(filterActivityLog(logs, "inquiry").length, 1);
  assert.equal(filterActivityLog(logs, "all").length, 2);
});
test("form validation catches empty and invalid fields", () => {
  assert.equal(validateProfileForm({ displayName: "A", phone: "abc", city: "" }).valid, false);
  assert.equal(
    validateProfileForm({ displayName: "Sokha Chan", phone: "+855 12 345 678", city: "Phnom Penh" }).valid,
    true
  );
  assert.equal(validateInquiryForm({ quantity: 0, deliveryDistrict: "" }).valid, false);
  assert.equal(validateInquiryForm({ quantity: 2, deliveryDistrict: "Koh Pich" }).valid, true);
  assert.equal(
    validateInquiryForm({
      quantity: 1,
      deliveryDistrict: "BKK1, Phnom Penh",
      phone: "",
      requirePhone: true
    }).valid,
    false
  );
  assert.equal(
    validateInquiryForm({
      quantity: 1,
      deliveryDistrict: "BKK1, Phnom Penh",
      phone: "abc",
      requirePhone: true
    }).valid,
    false
  );
  assert.equal(
    validateInquiryForm({
      quantity: 1,
      deliveryDistrict: "BKK1, Phnom Penh",
      phone: "+855 12 480 219",
      requirePhone: true
    }).valid,
    true
  );
  const summary = formatOrderShareSummary({
    referenceCodes: ["MC-1055"],
    items: [{ productName: "Miss Dior Eau de Parfum", quantity: 2, lineTotalUsd: 286 }],
    phone: "+855 12 480 219",
    deliveryDistrict: "BKK1, Phnom Penh",
    note: "Evening drop-off",
    totalUsd: 286
  });
  assert.match(summary, /MC-1055/);
  assert.match(summary, /2 × Miss Dior Eau de Parfum \(\$286\)/);
  assert.match(summary, /Phone: \+855 12 480 219/);
  assert.match(summary, /Location: BKK1, Phnom Penh/);
  assert.equal(validateSupportForm({ subject: "Hi", message: "Short" }).valid, false);
  assert.equal(
    validateSupportForm({ subject: "Usage question", message: "How often should I use the sea salt scrub?" }).valid,
    true
  );
});

test("order share summary uses the configured marketplace currency", () => {
  const summary = formatOrderShareSummary({
    referenceCodes: [],
    items: [{ productName: "Item", quantity: 1, lineTotalUsd: 2 }],
    deliveryDistrict: "",
    totalUsd: 2,
    currencySettings: { currency: "KHR", khrPerUsd: 4000 },
    marketplaceName: "Cambodia Deals",
  });

  assert.match(summary, /^Cambodia Deals Order/);
  assert.match(summary, /Item \(.*8,000\)/);
  assert.match(summary, /Total: .*8,000/);
  assert.equal(summary.includes("$"), false);
});
