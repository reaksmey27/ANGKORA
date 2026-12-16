import { useCallback, useRef } from "react";
import { callTelegramAppFunction } from "../services/supabaseApi";
import { appendActivity, withDeliveryDetails } from "../utils/appStateHelpers";

const PENDING_ORDER_REQUESTS_KEY = "angkora:pending-order-requests";

function assertCanSubmitInquiry(userModeration, globalSettings) {
  if (userModeration?.isBanned) {
    throw new Error(
      userModeration.bannedReason || "Your account access has been suspended.",
    );
  }
  if (globalSettings && !globalSettings.allowNewInquiries) {
    throw new Error("New product inquiries are temporarily paused.");
  }
}

async function fingerprintOrderRequest(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function readStoredRequests() {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(PENDING_ORDER_REQUESTS_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeStoredRequests(requests) {
  try {
    sessionStorage.setItem(PENDING_ORDER_REQUESTS_KEY, JSON.stringify(requests));
  } catch {
    // In-memory de-duplication still works when browser storage is unavailable.
  }
}

function getOrderRequestId(pendingRequests, fingerprint) {
  const existingId = pendingRequests.get(fingerprint);
  if (existingId) return existingId;
  const storedRequests = readStoredRequests();
  const requestId = storedRequests[fingerprint] || crypto.randomUUID();
  pendingRequests.set(fingerprint, requestId);
  storedRequests[fingerprint] = requestId;
  writeStoredRequests(storedRequests);
  while (pendingRequests.size > 8) {
    const oldest = pendingRequests.keys().next().value;
    pendingRequests.delete(oldest);
    delete storedRequests[oldest];
  }
  writeStoredRequests(storedRequests);
  return requestId;
}

function clearOrderRequestId(pendingRequests, fingerprint) {
  pendingRequests.delete(fingerprint);
  const storedRequests = readStoredRequests();
  delete storedRequests[fingerprint];
  writeStoredRequests(storedRequests);
}

function useInquiryActions({
  state,
  setState,
  telegramVerified,
  telegramInitData,
  userModeration,
  globalSettings,
}) {
  const pendingRequests = useRef(new Map());

  const submitProductInquiry = useCallback(async (input) => {
    assertCanSubmitInquiry(userModeration, globalSettings);
    const now = new Date();
    const nowIso = now.toISOString();
    const phone = input.phone.trim();
    const district = input.deliveryDistrict.trim();
    const note = input.note.trim();
    const requestFingerprint = await fingerprintOrderRequest({
      kind: "product",
      productId: input.product.id,
      quantity: input.quantity,
      phone,
      district,
      note,
      lat: input.deliveryLat ?? null,
      lng: input.deliveryLng ?? null,
      placeId: input.deliveryPlaceId ?? null,
    });
    const requestId = getOrderRequestId(pendingRequests.current, requestFingerprint);
    const response = telegramVerified
      ? await callTelegramAppFunction("create-inquiries", telegramInitData, {
          requestId,
          items: [{ productId: input.product.id, quantity: input.quantity }],
          phone,
          deliveryDistrict: district,
          deliveryLat: input.deliveryLat,
          deliveryLng: input.deliveryLng,
          deliveryPlaceId: input.deliveryPlaceId,
          note,
        })
      : null;
    clearOrderRequestId(pendingRequests.current, requestFingerprint);
    const inquiry = response?.inquiries?.[0] ?? {
      id: `inq-${Date.now()}`,
      referenceCode: `MC-${Math.floor(1050 + Math.random() * 8900)}`,
      productId: input.product.id,
      productName: input.product.name,
      quantity: input.quantity,
      phone: phone || undefined,
      deliveryDistrict: district,
      deliveryLat: input.deliveryLat,
      deliveryLng: input.deliveryLng,
      deliveryPlaceId: input.deliveryPlaceId,
      note,
      status: "Pending Review",
      createdAt: nowIso,
    };

    setState((previous) => ({
      ...previous,
      profile: withDeliveryDetails(previous.profile, input, phone, district),
      inquiries: [inquiry, ...previous.inquiries],
      activity: appendActivity(
        previous,
        `Submitted inquiry ${inquiry.referenceCode}`,
        `${input.quantity} × ${input.product.name} · ${district}${phone ? ` · ${phone}` : ""}`,
        "inquiry",
      ),
      notifications: [
        {
          id: `notif-${Date.now()}`,
          title: `Inquiry ${inquiry.referenceCode} Received`,
          message: `Our Phnom Penh team received your inquiry for ${input.quantity} × ${input.product.name}.`,
          category: "inquiry",
          read: false,
          createdAt: nowIso,
        },
        ...previous.notifications,
      ],
    }));
    return inquiry.referenceCode;
  }, [globalSettings, setState, telegramInitData, telegramVerified, userModeration]);

  const submitCartInquiries = useCallback(async (input) => {
    assertCanSubmitInquiry(userModeration, globalSettings);
    if (state.cart.length === 0) throw new Error("Your cart is empty.");

    const now = new Date();
    const nowIso = now.toISOString();
    const phone = input.phone.trim();
    const district = input.deliveryDistrict.trim();
    const note = input.note.trim();
    const cartItems = state.cart.map(({ productId, quantity }) => ({ productId, quantity }));
    const requestFingerprint = await fingerprintOrderRequest({
      kind: "cart",
      items: cartItems,
      phone,
      district,
      note,
      lat: input.deliveryLat ?? null,
      lng: input.deliveryLng ?? null,
      placeId: input.deliveryPlaceId ?? null,
    });
    const requestId = getOrderRequestId(pendingRequests.current, requestFingerprint);
    const response = telegramVerified
      ? await callTelegramAppFunction("create-inquiries", telegramInitData, {
          requestId,
          items: cartItems,
          phone,
          deliveryDistrict: district,
          deliveryLat: input.deliveryLat,
          deliveryLng: input.deliveryLng,
          deliveryPlaceId: input.deliveryPlaceId,
          note,
        })
      : null;
    clearOrderRequestId(pendingRequests.current, requestFingerprint);
    const inquiries = response?.inquiries ?? state.cart.map((item, index) => ({
      id: `inq-${now.getTime()}-${index}`,
      referenceCode: `MC-${Math.floor(1050 + Math.random() * 8900)}`,
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      phone: phone || undefined,
      deliveryDistrict: district,
      deliveryLat: input.deliveryLat,
      deliveryLng: input.deliveryLng,
      deliveryPlaceId: input.deliveryPlaceId,
      note,
      status: "Pending Review",
      createdAt: nowIso,
    }));
    const references = inquiries.map(({ referenceCode }) => referenceCode);
    const itemSummary = state.cart
      .map(({ quantity, productName }) => `${quantity} × ${productName}`)
      .join(", ");

    setState((previous) => ({
      ...previous,
      profile: withDeliveryDetails(previous.profile, input, phone, district),
      cart: [],
      inquiries: [...inquiries, ...previous.inquiries],
      activity: appendActivity(
        previous,
        `Submitted cart inquiry (${references.join(", ")})`,
        `${itemSummary} · ${district}${phone ? ` · ${phone}` : ""}`,
        "inquiry",
      ),
      notifications: [
        {
          id: `notif-cart-${now.getTime()}`,
          title: `Cart Inquiry Received (${references.length} item${references.length === 1 ? "" : "s"})`,
          message: `Our Phnom Penh concierge team received your request for ${itemSummary}.`,
          category: "inquiry",
          read: false,
          createdAt: nowIso,
        },
        ...previous.notifications,
      ],
    }));
    return references;
  }, [globalSettings, setState, state.cart, telegramInitData, telegramVerified, userModeration]);

  const updateInquiryStatus = useCallback(async (inquiryId, nextStatus) => {
    if (telegramVerified) {
      await callTelegramAppFunction("update-inquiry-status", telegramInitData, {
        inquiryId,
        status: nextStatus,
      });
    }
    setState((previous) => {
      const target = previous.inquiries.find(({ id }) => id === inquiryId);
      if (!target) return previous;
      return {
        ...previous,
        inquiries: previous.inquiries.map((inquiry) =>
          inquiry.id === inquiryId ? { ...inquiry, status: nextStatus } : inquiry,
        ),
        activity: appendActivity(
          previous,
          `Inquiry ${target.referenceCode} marked ${nextStatus}`,
          `${target.productName} · ${target.deliveryDistrict}`,
          "inquiry",
        ),
      };
    });
  }, [setState, telegramInitData, telegramVerified]);

  return { submitProductInquiry, submitCartInquiries, updateInquiryStatus };
}

export { useInquiryActions };
