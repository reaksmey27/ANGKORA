import { useCallback, useEffect, useState } from "react";
import { createInitialAppState, loadAppState, saveAppState } from "../services/storageService";
import { addItemToCart, updateCartItemQuantity } from "../utils/catalogLogic";
function useAppState(telegramUser, telegramVerified) {
  const [state, setState] = useState(() => loadAppState());
  const [catalogItems, setCatalogItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [globalSettings, setGlobalSettings] = useState(null);
  const [userModeration, setUserModeration] = useState(null);
  useEffect(() => {
    saveAppState(state);
  }, [state]);
  const refreshBootstrap = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (state.profile.username) params.set("username", state.profile.username);
      if (state.profile.telegramId !== null) {
        params.set("telegramId", String(state.profile.telegramId));
      }
      const res = await fetch(`/api/public/bootstrap?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.items)) {
        setCatalogItems(data.items);
      }
      if (Array.isArray(data.categories)) {
        setCategories(data.categories);
      }
      if (data.settings) {
        setGlobalSettings(data.settings);
      }
      if (data.userStatus) {
        setUserModeration(data.userStatus);
      }
    } catch {
    }
  }, [state.profile.username, state.profile.telegramId]);
  useEffect(() => {
    void refreshBootstrap();
  }, [refreshBootstrap]);
  useEffect(() => {
    if (!telegramUser) return;
    setState((prev) => {
      const fullName = [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(" ");
      if (prev.profile.telegramId === telegramUser.id && prev.profile.telegramVerified === telegramVerified) {
        return prev;
      }
      return {
        ...prev,
        profile: {
          ...prev.profile,
          telegramId: telegramUser.id,
          username: telegramUser.username || prev.profile.username,
          displayName: fullName || prev.profile.displayName,
          telegramVerified
        }
      };
    });
  }, [telegramUser, telegramVerified]);
  const syncUserWithBackend = useCallback(async (profile) => {
    try {
      const res = await fetch("/api/public/users/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telegramId: profile.telegramId,
          username: profile.username,
          displayName: profile.displayName,
          phone: profile.phone,
          city: profile.city,
          addressLat: profile.addressLat,
          addressLng: profile.addressLng,
          addressPlaceId: profile.addressPlaceId,
          hairProfile: profile.hairProfile,
          telegramVerified: profile.telegramVerified
        })
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.userStatus) {
        setUserModeration(data.userStatus);
      }
    } catch {
    }
  }, []);
  const appendActivity = (prev, title, detail, category) => [
    {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      detail,
      category,
      createdAt: new Date().toISOString()
    },
    ...prev.activity
  ];
  const submitProductInquiry = useCallback(
    (input) => {
      if (userModeration?.isBanned) {
        throw new Error(
          userModeration.bannedReason || "Your account access has been suspended."
        );
      }
      if (globalSettings && !globalSettings.allowNewInquiries) {
        throw new Error("New product inquiries are temporarily paused.");
      }
      const refNum = Math.floor(1050 + Math.random() * 8900);
      const referenceCode = `MC-${refNum}`;
      const nowIso = new Date().toISOString();
      const cleanedPhone = input.phone.trim();
      const cleanedDistrict = input.deliveryDistrict.trim();
      const newInquiry = {
        id: `inq-${Date.now()}`,
        referenceCode,
        productId: input.product.id,
        productName: input.product.name,
        quantity: input.quantity,
        phone: cleanedPhone || void 0,
        deliveryDistrict: cleanedDistrict,
        deliveryLat: input.deliveryLat,
        deliveryLng: input.deliveryLng,
        deliveryPlaceId: input.deliveryPlaceId,
        note: input.note.trim(),
        status: "Pending Review",
        createdAt: nowIso
      };
      setState((prev) => {
        const hasCoords = typeof input.deliveryLat === "number" && typeof input.deliveryLng === "number";
        const nextProfile = hasCoords || cleanedPhone ? {
          ...prev.profile,
          ...cleanedPhone ? { phone: cleanedPhone } : {},
          ...hasCoords ? {
            city: cleanedDistrict,
            addressLat: input.deliveryLat,
            addressLng: input.deliveryLng,
            addressPlaceId: input.deliveryPlaceId
          } : {}
        } : prev.profile;
        return {
          ...prev,
          profile: nextProfile,
          inquiries: [newInquiry, ...prev.inquiries],
          activity: appendActivity(
            prev,
            `Submitted inquiry ${referenceCode}`,
            `${input.quantity} \xD7 ${input.product.name} \xB7 ${cleanedDistrict}${cleanedPhone ? ` \xB7 ${cleanedPhone}` : ""}`,
            "inquiry"
          ),
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: `Inquiry ${referenceCode} Received`,
              message: `Our Phnom Penh team received your inquiry for ${input.quantity} \xD7 ${input.product.name}.`,
              category: "inquiry",
              read: false,
              createdAt: nowIso
            },
            ...prev.notifications
          ]
        };
      });
      void fetch("/api/public/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: state.profile.username,
          telegramId: state.profile.telegramId,
          displayName: state.profile.displayName,
          inquiry: newInquiry
        })
      }).catch(() => {
      });
      return referenceCode;
    },
    [state.profile.username, state.profile.telegramId, state.profile.displayName, userModeration, globalSettings]
  );
  const addToCart = useCallback((product, quantity = 1) => {
    setState((prev) => ({
      ...prev,
      cart: addItemToCart(prev.cart, product, quantity)
    }));
  }, []);
  const updateCartQuantity = useCallback((productId, delta) => {
    setState((prev) => ({
      ...prev,
      cart: updateCartItemQuantity(prev.cart, productId, delta)
    }));
  }, []);
  const clearCart = useCallback(() => {
    setState((prev) => ({
      ...prev,
      cart: []
    }));
  }, []);
  const submitCartInquiries = useCallback(
    (input) => {
      if (userModeration?.isBanned) {
        throw new Error(
          userModeration.bannedReason || "Your account access has been suspended."
        );
      }
      if (globalSettings && !globalSettings.allowNewInquiries) {
        throw new Error("New product inquiries are temporarily paused.");
      }
      if (state.cart.length === 0) {
        throw new Error("Your cart is empty.");
      }
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const cleanedPhone = input.phone.trim();
      const cleanedDistrict = input.deliveryDistrict.trim();
      const createdRecords = state.cart.map((item, idx) => {
        const refNum = Math.floor(1050 + Math.random() * 8900);
        return {
          id: `inq-${nowMs}-${idx}`,
          referenceCode: `MC-${refNum}`,
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          phone: cleanedPhone || void 0,
          deliveryDistrict: cleanedDistrict,
          deliveryLat: input.deliveryLat,
          deliveryLng: input.deliveryLng,
          deliveryPlaceId: input.deliveryPlaceId,
          note: input.note.trim(),
          status: "Pending Review",
          createdAt: nowIso
        };
      });
      const refCodes = createdRecords.map((r) => r.referenceCode);
      const itemSummary = state.cart.map((c) => `${c.quantity} \xD7 ${c.productName}`).join(", ");
      setState((prev) => {
        const hasCoords = typeof input.deliveryLat === "number" && typeof input.deliveryLng === "number";
        const nextProfile = hasCoords || cleanedPhone ? {
          ...prev.profile,
          ...cleanedPhone ? { phone: cleanedPhone } : {},
          ...hasCoords ? {
            city: cleanedDistrict,
            addressLat: input.deliveryLat,
            addressLng: input.deliveryLng,
            addressPlaceId: input.deliveryPlaceId
          } : {}
        } : prev.profile;
        return {
          ...prev,
          profile: nextProfile,
          cart: [],
          inquiries: [...createdRecords, ...prev.inquiries],
          activity: appendActivity(
            prev,
            `Submitted cart inquiry (${refCodes.join(", ")})`,
            `${itemSummary} \xB7 ${cleanedDistrict}${cleanedPhone ? ` \xB7 ${cleanedPhone}` : ""}`,
            "inquiry"
          ),
          notifications: [
            {
              id: `notif-cart-${nowMs}`,
              title: `Cart Inquiry Received (${refCodes.length} item${refCodes.length === 1 ? "" : "s"})`,
              message: `Our Phnom Penh concierge team received your request for ${itemSummary}.`,
              category: "inquiry",
              read: false,
              createdAt: nowIso
            },
            ...prev.notifications
          ]
        };
      });
      for (const inquiry of createdRecords) {
        void fetch("/api/public/inquiries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: state.profile.username,
            telegramId: state.profile.telegramId,
            displayName: state.profile.displayName,
            inquiry
          })
        }).catch(() => {
        });
      }
      return refCodes;
    },
    [state.cart, state.profile.username, state.profile.telegramId, state.profile.displayName, userModeration, globalSettings]
  );
  const updateInquiryStatus = useCallback((inquiryId, nextStatus) => {
    setState((prev) => {
      const target = prev.inquiries.find((i) => i.id === inquiryId);
      if (!target) return prev;
      return {
        ...prev,
        inquiries: prev.inquiries.map(
          (i) => i.id === inquiryId ? { ...i, status: nextStatus } : i
        ),
        activity: appendActivity(
          prev,
          `Inquiry ${target.referenceCode} marked ${nextStatus}`,
          `${target.productName} \xB7 ${target.deliveryDistrict}`,
          "inquiry"
        )
      };
    });
  }, []);
  const markNotificationRead = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => n.id === id ? { ...n, read: true } : n)
    }));
  }, []);
  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true }))
    }));
  }, []);
  const clearReadNotifications = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => !n.read)
    }));
  }, []);
  const updateProfile = useCallback(
    (patch) => {
      setState((prev) => {
        const nextProfile = { ...prev.profile, ...patch };
        void syncUserWithBackend(nextProfile);
        return {
          ...prev,
          profile: nextProfile,
          activity: appendActivity(
            prev,
            "Account profile updated",
            `Saved details for ${patch.displayName ?? prev.profile.displayName} (${patch.city ?? prev.profile.city}).`,
            "profile"
          )
        };
      });
    },
    [syncUserWithBackend]
  );
  const updateSettings = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch }
    }));
  }, []);
  const submitSupportTicket = useCallback(
    (input) => {
      const nowIso = new Date().toISOString();
      const ticket = {
        id: `sup-${Date.now()}`,
        subject: input.subject.trim(),
        topic: input.topic,
        message: input.message.trim(),
        status: "Open",
        createdAt: nowIso
      };
      setState((prev) => ({
        ...prev,
        supportTickets: [ticket, ...prev.supportTickets],
        activity: appendActivity(
          prev,
          `Support request sent: ${ticket.subject}`,
          `Topic: ${ticket.topic}`,
          "support"
        ),
        notifications: [
          {
            id: `notif-sup-${Date.now()}`,
            title: "Support Request Logged",
            message: `We received "${ticket.subject}". Our Koh Pich support team typically replies within 2 hours.`,
            category: "account",
            read: false,
            createdAt: nowIso
          },
          ...prev.notifications
        ]
      }));
      return ticket;
    },
    []
  );
  const resetAppState = useCallback(() => {
    setState(createInitialAppState());
  }, []);
  return {
    state,
    catalogItems,
    categories,
    globalSettings,
    userModeration,
    refreshBootstrap,
    addToCart,
    updateCartQuantity,
    clearCart,
    submitCartInquiries,
    submitProductInquiry,
    updateInquiryStatus,
    markNotificationRead,
    markAllNotificationsRead,
    clearReadNotifications,
    updateProfile,
    updateSettings,
    submitSupportTicket,
    resetAppState
  };
}
export {
  useAppState
};
