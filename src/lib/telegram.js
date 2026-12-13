import {
  callTelegramAppFunction,
  isSupabaseConfigured,
} from "../services/supabaseApi";

function getTelegramWebApp() {
  return typeof window === "undefined" ? null : window.Telegram?.WebApp ?? null;
}

function supportsTelegramVersion(tg, minimumVersion) {
  if (!tg) return false;
  if (typeof tg.isVersionAtLeast === "function") {
    try {
      return tg.isVersionAtLeast(minimumVersion);
    } catch {
      return false;
    }
  }
  const current = String(tg.version ?? "").split(".").map(Number);
  const minimum = minimumVersion.split(".").map(Number);
  if (!current.length || current.some((part) => !Number.isFinite(part))) return false;
  for (let index = 0; index < minimum.length; index += 1) {
    const currentPart = current[index] ?? 0;
    const minimumPart = minimum[index] ?? 0;
    if (currentPart !== minimumPart) return currentPart > minimumPart;
  }
  return true;
}

function getTelegramBridgeState() {
  const tg = getTelegramWebApp();
  const initData = tg?.initData || "";
  const unsafeUser = tg?.initDataUnsafe?.user ?? null;
  const isTelegramEnvironment = Boolean(
    tg && (initData.length > 0 || unsafeUser !== null || tg.platform !== "unknown")
  );
  return {
    isTelegramEnvironment,
    platform: tg?.platform || "web",
    colorScheme: tg?.colorScheme === "dark" ? "dark" : "light",
    initData,
    user: unsafeUser,
    themeParams: tg ? {
      bgColor: tg.themeParams?.bg_color,
      textColor: tg.themeParams?.text_color,
      hintColor: tg.themeParams?.hint_color,
      buttonColor: tg.themeParams?.button_color,
      buttonTextColor: tg.themeParams?.button_text_color
    } : {}
  };
}
function initTelegramWebApp() {
  try {
    const tg = getTelegramWebApp();
    if (!tg) return;
    tg.ready();
    tg.expand();
  } catch {
  }
}
function syncTelegramBackButton(visible, onBack) {
  try {
    const tg = getTelegramWebApp();
    if (!tg?.BackButton || !supportsTelegramVersion(tg, "6.1")) return () => {
    };
    if (visible) {
      tg.BackButton.onClick(onBack);
      tg.BackButton.show();
      return () => {
        tg.BackButton.offClick(onBack);
        tg.BackButton.hide();
      };
    }
    tg.BackButton.hide();
    return () => {
    };
  } catch {
    return () => {
    };
  }
}
function syncTelegramMainButton(options) {
  try {
    const tg = getTelegramWebApp();
    if (!tg?.MainButton) return () => {
    };
    if (options.visible) {
      tg.MainButton.setText(options.text);
      if (options.disabled) {
        tg.MainButton.disable();
      } else {
        tg.MainButton.enable();
      }
      tg.MainButton.onClick(options.onClick);
      tg.MainButton.show();
      return () => {
        tg.MainButton.offClick(options.onClick);
        tg.MainButton.hide();
      };
    }
    tg.MainButton.hide();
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
    const tg = getTelegramWebApp();
    if (!tg?.HapticFeedback || !supportsTelegramVersion(tg, "6.1")) return;
    if (type === "success") {
      tg.HapticFeedback.notificationOccurred("success");
    } else {
      tg.HapticFeedback.impactOccurred(type);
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
      const tg = getTelegramWebApp();
      if (!tg || typeof tg.requestContact !== "function" || typeof tg.isVersionAtLeast === "function" && !tg.isVersionAtLeast("6.9")) {
        resolve({ ok: false, reason: "unavailable" });
        return;
      }
      let settled = false;
      const timeout = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        resolve({ ok: false, reason: "cancelled" });
      }, 3e4);
      tg.requestContact((access, response) => {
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
    const tg = getTelegramWebApp();
    const isRealTelegram = Boolean(tg && (tg.initData || tg.platform !== "unknown"));
    if (isRealTelegram && typeof tg.openTelegramLink === "function") {
      tg.openTelegramLink(shareUrl);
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
