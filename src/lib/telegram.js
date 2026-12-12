import WebApp from "@twa-dev/sdk";
import {
  callTelegramAppFunction,
  isSupabaseConfigured,
} from "../services/supabaseApi";
function getTelegramBridgeState() {
  const hasTelegramGlobal = typeof window !== "undefined" && Boolean(window.Telegram?.WebApp);
  const initData = hasTelegramGlobal ? WebApp.initData || "" : "";
  const unsafeUser = hasTelegramGlobal ? WebApp.initDataUnsafe?.user ?? null : null;
  const isTelegramEnvironment = Boolean(
    hasTelegramGlobal && (initData.length > 0 || unsafeUser !== null || WebApp.platform !== "unknown")
  );
  return {
    isTelegramEnvironment,
    platform: hasTelegramGlobal ? WebApp.platform || "web" : "web",
    colorScheme: hasTelegramGlobal && WebApp.colorScheme === "dark" ? "dark" : "light",
    initData,
    user: unsafeUser,
    themeParams: hasTelegramGlobal ? {
      bgColor: WebApp.themeParams?.bg_color,
      textColor: WebApp.themeParams?.text_color,
      hintColor: WebApp.themeParams?.hint_color,
      buttonColor: WebApp.themeParams?.button_color,
      buttonTextColor: WebApp.themeParams?.button_text_color
    } : {}
  };
}
function initTelegramWebApp() {
  try {
    if (typeof window === "undefined") return;
    const tg = window.Telegram?.WebApp;
    if (!tg) return;
    WebApp.ready();
    WebApp.expand();
  } catch {
  }
}
function syncTelegramBackButton(visible, onBack) {
  try {
    const tg = window.Telegram?.WebApp;
    if (!tg || !WebApp.BackButton) return () => {
    };
    if (visible) {
      WebApp.BackButton.onClick(onBack);
      WebApp.BackButton.show();
      return () => {
        WebApp.BackButton.offClick(onBack);
        WebApp.BackButton.hide();
      };
    }
    WebApp.BackButton.hide();
    return () => {
    };
  } catch {
    return () => {
    };
  }
}
function syncTelegramMainButton(options) {
  try {
    const tg = window.Telegram?.WebApp;
    if (!tg || !WebApp.MainButton) return () => {
    };
    if (options.visible) {
      WebApp.MainButton.setText(options.text);
      if (options.disabled) {
        WebApp.MainButton.disable();
      } else {
        WebApp.MainButton.enable();
      }
      WebApp.MainButton.onClick(options.onClick);
      WebApp.MainButton.show();
      return () => {
        WebApp.MainButton.offClick(options.onClick);
        WebApp.MainButton.hide();
      };
    }
    WebApp.MainButton.hide();
    return () => {
    };
  } catch {
    return () => {
    };
  }
}
function triggerTelegramHaptic(type, enabled) {
  if (!enabled) return;
  try {
    const tg = window.Telegram?.WebApp;
    if (!tg || !WebApp.HapticFeedback) return;
    if (type === "success") {
      WebApp.HapticFeedback.notificationOccurred("success");
    } else {
      WebApp.HapticFeedback.impactOccurred(type);
    }
  } catch {
  }
}
async function validateTelegramInitDataOnServer(initData) {
  if (!isSupabaseConfigured()) {
    return {
      verified: false,
      mode: "unconfigured-token",
      reason: "Supabase URL and publishable key are not configured.",
    };
  }
  try {
    return await callTelegramAppFunction("validate", initData);
  } catch (error) {
    return {
      verified: false,
      reason: error instanceof Error ? error.message : "Unable to verify Telegram session.",
    };
  }
}
function normalizeTelegramPhone(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("+")) return trimmed;
  if (/^\d{7,15}$/.test(trimmed)) return `+${trimmed}`;
  return trimmed;
}
function requestTelegramPhoneContact() {
  return new Promise((resolve) => {
    try {
      if (typeof window === "undefined") {
        resolve({ ok: false, reason: "unavailable" });
        return;
      }
      const tg = window.Telegram?.WebApp;
      if (!tg || typeof WebApp.requestContact !== "function" || typeof WebApp.isVersionAtLeast === "function" && !WebApp.isVersionAtLeast("6.9")) {
        resolve({ ok: false, reason: "unavailable" });
        return;
      }
      let settled = false;
      const timeout = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        resolve({ ok: false, reason: "cancelled" });
      }, 3e4);
      WebApp.requestContact((access, response) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        if (access && response?.status === "sent" && response.responseUnsafe?.contact?.phone_number) {
          const phoneNumber = normalizeTelegramPhone(response.responseUnsafe.contact.phone_number);
          if (phoneNumber) {
            resolve({ ok: true, phoneNumber });
            return;
          }
        }
        resolve({ ok: false, reason: access ? "error" : "cancelled" });
      });
    } catch {
      resolve({ ok: false, reason: "unavailable" });
    }
  });
}
function buildTelegramShareUrl(text, appUrl) {
  const params = new URLSearchParams();
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    params.set("url", appUrl);
  }
  params.set("text", text);
  return `https://t.me/share/url?${params.toString()}`;
}
function openTelegramShare(text, appUrl) {
  try {
    if (typeof window === "undefined") return false;
    const shareUrl = buildTelegramShareUrl(text, appUrl);
    const tg = window.Telegram?.WebApp;
    const isRealTelegram = Boolean(tg && (WebApp.initData || WebApp.platform !== "unknown"));
    if (isRealTelegram && typeof WebApp.openTelegramLink === "function") {
      WebApp.openTelegramLink(shareUrl);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
export {
  buildTelegramShareUrl,
  getTelegramBridgeState,
  initTelegramWebApp,
  openTelegramShare,
  requestTelegramPhoneContact,
  syncTelegramBackButton,
  syncTelegramMainButton,
  triggerTelegramHaptic,
  validateTelegramInitDataOnServer
};
