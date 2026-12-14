import { useCallback } from "react";
import { callTelegramAppFunction } from "../services/supabaseApi";
import { appendActivity, withDeliveryDetails } from "../utils/appStateHelpers";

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

function useInquiryActions({
  state,
  setState,
  telegramVerified,
  telegramInitData,
  userModeration,
  globalSettings,
}) {
  const submitProductInquiry = useCallback(async (input) => {
    assertCanSubmitInquiry(userModeration, globalSettings);
    const now = new Date();
    const nowIso = now.toISOString();
    const phone = input.phone.trim();
    const district = input.deliveryDistrict.trim();
    const note = input.note.trim();
    const response = telegramVerified
      ? await callTelegramAppFunction("create-inquiries", telegramInitData, {
          items: [{ productId: input.product.id, quantity: input.quantity }],
          phone,
          deliveryDistrict: district,
          deliveryLat: input.deliveryLat,
          deliveryLng: input.deliveryLng,
          deliveryPlaceId: input.deliveryPlaceId,
          note,
        })
      : null;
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
    const response = telegramVerified
      ? await callTelegramAppFunction("create-inquiries", telegramInitData, {
          items: state.cart.map(({ productId, quantity }) => ({ productId, quantity })),
          phone,
          deliveryDistrict: district,
          deliveryLat: input.deliveryLat,
          deliveryLng: input.deliveryLng,
          deliveryPlaceId: input.deliveryPlaceId,
          note,
        })
      : null;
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
