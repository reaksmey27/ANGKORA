const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/+$/, "") ?? "";
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "";

function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}

async function callTelegramAppFunction(action, initData, payload = {}) {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase URL and publishable key are not configured.");
  }
  if (action !== "bootstrap" && !initData) {
    throw new Error("Open the app in Telegram to verify your account.");
  }

  const response = await fetch(`${SUPABASE_URL}/functions/v1/telegram-app`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({ action, initData, ...payload }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.error || `Supabase request failed (${response.status}).`);
  }
  return result;
}

export { callTelegramAppFunction, isSupabaseConfigured };
