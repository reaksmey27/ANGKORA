import { useCallback, useEffect, useRef, useState } from "react";
import { createInitialAppState, loadAppState, saveAppState } from "../services/storageService";
import {
  callTelegramAppFunction,
  isSupabaseConfigured,
} from "../services/supabaseApi";
import { addItemToCart, updateCartItemQuantity } from "../utils/catalogLogic";
function useAppState(telegramUser, telegramVerified, telegramInitData) {
  const [state, setState] = useState(() => loadAppState());
  const [catalogItems, setCatalogItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [banners, setBanners] = useState([]);
  const [activeEvent, setActiveEvent] = useState(null);
  const [marketplaceTheme, setMarketplaceTheme] = useState(null);
  const [nextEventStartsAt, setNextEventStartsAt] = useState(null);
  const [globalSettings, setGlobalSettings] = useState(null);
  const [userModeration, setUserModeration] = useState(null);
  const [backendError, setBackendError] = useState("");
  const lastBootstrapAt = useRef(Date.now());
  useEffect(() => {
    saveAppState(state);
  }, [state]);
  const refreshBootstrap = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    lastBootstrapAt.current = Date.now();
    const data = await callTelegramAppFunction(
      "bootstrap",
      telegramVerified ? telegramInitData : "",
    );
    setCatalogItems(Array.isArray(data.items) ? data.items : []);
    setCategories(Array.isArray(data.categories) ? data.categories : []);
    setBanners(Array.isArray(data.banners) ? data.banners : []);
    setActiveEvent(data.activeEvent ?? null);
    setMarketplaceTheme(data.marketplaceTheme ?? null);
    setNextEventStartsAt(data.nextEventStartsAt ?? null);
    setGlobalSettings(data.settings ?? null);
    setUserModeration(data.userStatus ?? null);
    if (data.profile && data.appState) {
      setState((previous) => ({
        ...previous,
        profile: { ...previous.profile, ...data.profile },
        settings: { ...previous.settings, ...data.appState.settings },
        inquiries: data.appState.inquiries,
        activity: data.appState.activity,
        notifications: data.appState.notifications,
        supportTickets: data.appState.supportTickets,
      }));
    }
    lastBootstrapAt.current = Date.now();
    setBackendError("");
  }, [telegramInitData, telegramVerified]);
  useEffect(() => {
    void refreshBootstrap().catch((error) => {
      setBackendError(error instanceof Error ? error.message : "Unable to load Supabase data.");
    });
  }, [refreshBootstrap]);
  useEffect(() => {
    if (!isSupabaseConfigured()) return undefined;
    const refreshSignedCatalogIfNeeded = () => {
      const catalogRefreshInterval = 30 * 1000;
      if (
        document.visibilityState !== "visible" ||
        Date.now() - lastBootstrapAt.current < catalogRefreshInterval
      ) {
        return;
      }
      void refreshBootstrap().catch((error) => {
        setBackendError(
          error instanceof Error ? error.message : "Unable to refresh Supabase data.",
        );
      });
    };
    const refreshInterval = window.setInterval(
      refreshSignedCatalogIfNeeded,
      15 * 1000,
    );
    window.addEventListener("focus", refreshSignedCatalogIfNeeded);
    document.addEventListener("visibilitychange", refreshSignedCatalogIfNeeded);
    return () => {
      window.clearInterval(refreshInterval);
      window.removeEventListener("focus", refreshSignedCatalogIfNeeded);
      document.removeEventListener(
        "visibilitychange",
        refreshSignedCatalogIfNeeded,
      );
    };
  }, [refreshBootstrap]);
  useEffect(() => {
    if (!nextEventStartsAt) return undefined;
    const startsAt = new Date(nextEventStartsAt).getTime();
    if (!Number.isFinite(startsAt)) {
      setBackendError("The scheduled event start time is invalid.");
      return undefined;
    }
    const timer = window.setTimeout(() => {
      void refreshBootstrap().catch((error) => {
        setBackendError(
          error instanceof Error ? error.message : "Unable to activate the scheduled event.",
        );
      });
    }, Math.min(2_147_000_000, Math.max(0, startsAt - Date.now() + 1000)));
    return () => window.clearTimeout(timer);
  }, [nextEventStartsAt, refreshBootstrap]);
  useEffect(() => {
    if (!telegramUser) return;
    setState((prev) => {
      const base = prev.profile.telegramId === telegramUser.id
        ? prev
        : createInitialAppState();
      const fullName = [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(" ");
      if (prev.profile.telegramId === telegramUser.id && prev.profile.telegramVerified === telegramVerified) {
        return prev;
      }
      return {
        ...base,
        profile: {
          ...base.profile,
          telegramId: telegramUser.id,
          username: telegramUser.username || base.profile.username,
          displayName: fullName || base.profile.displayName,
          telegramVerified
        }
      };
    });
  }, [telegramUser, telegramVerified]);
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
    async (input) => {
      if (userModeration?.isBanned) {
        throw new Error(
          userModeration.bannedReason || "Your account access has been suspended."
        );
      }
      if (globalSettings && !globalSettings.allowNewInquiries) {
        throw new Error("New product inquiries are temporarily paused.");
      }
      const refNum = Math.floor(1050 + Math.random() * 8900);
      const nowIso = new Date().toISOString();
      const cleanedPhone = input.phone.trim();
      const cleanedDistrict = input.deliveryDistrict.trim();
      const response = telegramVerified
        ? await callTelegramAppFunction("create-inquiries", telegramInitData, {
          items: [{
            productId: input.product.id,
            quantity: input.quantity,
          }],
          phone: cleanedPhone,
          deliveryDistrict: cleanedDistrict,
          deliveryLat: input.deliveryLat,
          deliveryLng: input.deliveryLng,
          deliveryPlaceId: input.deliveryPlaceId,
          note: input.note.trim(),
        })
        : null;
      const newInquiry = response?.inquiries?.[0] ?? {
        id: `inq-${Date.now()}`,
        referenceCode: `MC-${refNum}`,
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
        createdAt: nowIso,
      };
      const referenceCode = newInquiry.referenceCode;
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
      return referenceCode;
    },
    [telegramInitData, telegramVerified, userModeration, globalSettings]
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
    async (input) => {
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
      const response = telegramVerified
        ? await callTelegramAppFunction("create-inquiries", telegramInitData, {
          items: state.cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
          phone: cleanedPhone,
          deliveryDistrict: cleanedDistrict,
          deliveryLat: input.deliveryLat,
          deliveryLng: input.deliveryLng,
          deliveryPlaceId: input.deliveryPlaceId,
          note: input.note.trim(),
        })
        : null;
      const createdRecords = response?.inquiries ?? state.cart.map((item, idx) => {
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
      return refCodes;
    },
    [telegramInitData, telegramVerified, state.cart, userModeration, globalSettings]
  );
  const updateInquiryStatus = useCallback(async (inquiryId, nextStatus) => {
    if (telegramVerified) {
      await callTelegramAppFunction("update-inquiry-status", telegramInitData, {
        inquiryId,
        status: nextStatus,
      });
    }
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
  }, [telegramInitData, telegramVerified]);
  const markNotificationRead = useCallback(async (id) => {
    if (telegramVerified) {
      await callTelegramAppFunction("notification-read", telegramInitData, {
        notificationId: id,
      });
    }
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => n.id === id ? { ...n, read: true } : n)
    }));
  }, [telegramInitData, telegramVerified]);
  const markAllNotificationsRead = useCallback(async () => {
    if (telegramVerified) {
      await callTelegramAppFunction("notifications-read-all", telegramInitData);
    }
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true }))
    }));
  }, [telegramInitData, telegramVerified]);
  const clearReadNotifications = useCallback(async () => {
    if (telegramVerified) {
      await callTelegramAppFunction("notifications-clear-read", telegramInitData);
    }
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => !n.read)
    }));
  }, [telegramInitData, telegramVerified]);
  const updateProfile = useCallback(
    async (patch) => {
      const response = telegramVerified
        ? await callTelegramAppFunction("sync-profile", telegramInitData, { patch })
        : null;
      setState((prev) => {
        const nextProfile = response?.profile ?? { ...prev.profile, ...patch };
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
    [telegramInitData, telegramVerified]
  );
  const updateSettings = useCallback(async (patch) => {
    if (telegramVerified) {
      await callTelegramAppFunction("update-settings", telegramInitData, { patch });
    }
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch }
    }));
  }, [telegramInitData, telegramVerified]);
  const submitSupportTicket = useCallback(
    async (input) => {
      const nowIso = new Date().toISOString();
      const response = telegramVerified
        ? await callTelegramAppFunction("create-support-ticket", telegramInitData, {
          ticket: input,
        })
        : null;
      const ticket = response?.ticket ?? {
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
    [telegramInitData, telegramVerified]
  );
  const resetAppState = useCallback(() => {
    setState(createInitialAppState());
  }, []);
  const clearBackendError = useCallback(() => {
    setBackendError("");
  }, []);
  return {
    state,
    catalogItems,
    categories,
    banners,
    activeEvent,
    marketplaceTheme,
    nextEventStartsAt,
    globalSettings,
    userModeration,
    backendError,
    clearBackendError,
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
