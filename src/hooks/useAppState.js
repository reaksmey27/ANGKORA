import { useCallback, useEffect, useState } from "react";
import { createInitialAppState, loadAppState, saveAppState } from "../services/storageService";
import { callTelegramAppFunction } from "../services/supabaseApi";
import { addItemToCart, updateCartItemQuantity } from "../utils/catalogLogic";
import { appendActivity } from "../utils/appStateHelpers";
import { useAppBootstrap } from "./useAppBootstrap";
import { useInquiryActions } from "./useInquiryActions";
function useAppState(telegramUser, telegramVerified, telegramInitData) {
  const [state, setState] = useState(() => loadAppState());
  const bootstrap = useAppBootstrap({
    telegramVerified,
    telegramInitData,
    setAppState: setState,
  });
  const {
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
  } = bootstrap;
  useEffect(() => {
    saveAppState(state);
  }, [state]);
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
  const { submitProductInquiry, submitCartInquiries, updateInquiryStatus } =
    useInquiryActions({
      state,
      setState,
      telegramVerified,
      telegramInitData,
      userModeration,
      globalSettings,
    });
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
