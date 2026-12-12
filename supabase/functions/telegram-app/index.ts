import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const encoder = new TextEncoder();
const telegramMaxAgeSeconds = 24 * 60 * 60;

type TelegramUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing Edge Function secret: ${name}`);
  return value;
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

async function hmac(keyBytes: Uint8Array, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

async function verifyTelegramInitData(initData: string): Promise<TelegramUser> {
  if (!initData) throw new Error("Missing Telegram initData.");
  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash") ?? "";
  if (!/^[a-f0-9]{64}$/i.test(receivedHash)) {
    throw new Error("Invalid Telegram signature.");
  }

  const pairs: string[] = [];
  params.forEach((value, key) => {
    if (key !== "hash") pairs.push(`${key}=${value}`);
  });
  pairs.sort();

  const secretKey = await hmac(encoder.encode("WebAppData"), requiredEnv("TELEGRAM_BOT_TOKEN"));
  const calculatedHash = toHex(await hmac(secretKey, pairs.join("\n")));
  if (!constantTimeEqual(calculatedHash, receivedHash.toLowerCase())) {
    throw new Error("Invalid Telegram signature.");
  }

  const authDate = Number(params.get("auth_date"));
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(authDate) || authDate > nowSeconds + 60 ||
    nowSeconds - authDate > telegramMaxAgeSeconds) {
    throw new Error("Telegram session has expired. Reopen the Mini App and try again.");
  }

  let user: TelegramUser;
  try {
    user = JSON.parse(params.get("user") ?? "");
  } catch {
    throw new Error("Telegram user data is missing or malformed.");
  }
  if (!Number.isSafeInteger(user.id) || user.id <= 0) {
    throw new Error("Telegram user ID is invalid.");
  }
  return user;
}

function createServiceClient() {
  return createClient(
    requiredEnv("SUPABASE_URL"),
    requiredEnv("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

function fullName(user: TelegramUser) {
  return [user.first_name, user.last_name].filter(Boolean).join(" ").trim() ||
    "Telegram member";
}

async function ensureProfile(supabase: ReturnType<typeof createServiceClient>, user: TelegramUser) {
  const { data: existing, error: readError } = await supabase
    .from("profiles")
    .select("*")
    .eq("telegram_id", user.id)
    .maybeSingle();
  if (readError) throw readError;

  const values = {
    telegram_verified: true,
    updated_at: new Date().toISOString(),
    ...(user.username ? { username: user.username } : {}),
  };
  if (existing) {
    const { data, error } = await supabase
      .from("profiles")
      .update(values)
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from("profiles")
    .insert({
      telegram_id: user.id,
      display_name: fullName(user),
      ...values,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

function mapProfile(row: Record<string, unknown>) {
  return {
    telegramId: row.telegram_id,
    username: row.username ?? "",
    displayName: row.display_name ?? "",
    phone: row.phone ?? "",
    city: row.city ?? "",
    hairProfile: row.hair_profile ?? "",
    memberTier: row.member_tier ?? "Buyer",
    joinedAt: row.created_at ?? null,
    telegramVerified: row.telegram_verified === true,
    addressLat: row.address_lat ?? undefined,
    addressLng: row.address_lng ?? undefined,
    addressPlaceId: row.address_place_id ?? undefined,
    addressNote: row.address_note ?? "",
  };
}

function mapItem(row: Record<string, unknown>) {
  return {
    id: row.id,
    sku: row.sku ?? undefined,
    name: row.name,
    subtitle: row.subtitle ?? "",
    brand: row.brand ?? undefined,
    volume: row.volume ?? undefined,
    category: row.category_slug ?? "",
    description: row.description ?? "",
    keyIngredients: row.key_ingredients ?? [],
    imageUrl: row.image_url ?? undefined,
    illustrationKey: row.illustration_key ?? undefined,
    priceUsd: row.price_usd == null ? undefined : Number(row.price_usd),
    originalPriceUsd: row.original_price_usd == null
      ? undefined
      : Number(row.original_price_usd),
    discountPercent: row.discount_percent ?? undefined,
    featured: row.featured === true,
  };
}

function mapInquiry(row: Record<string, unknown>) {
  return {
    id: row.id,
    referenceCode: row.reference_code,
    productId: row.product_id,
    productName: row.product_name,
    quantity: row.quantity,
    phone: row.phone ?? undefined,
    deliveryDistrict: row.delivery_district,
    deliveryLat: row.delivery_lat ?? undefined,
    deliveryLng: row.delivery_lng ?? undefined,
    deliveryPlaceId: row.delivery_place_id ?? undefined,
    note: row.note ?? "",
    status: row.status,
    createdAt: row.created_at,
  };
}

async function getBootstrap(supabase: ReturnType<typeof createServiceClient>, profile?: Record<string, unknown>) {
  const [categoryResult, itemResult, settingsResult] = await Promise.all([
    supabase.from("catalog_categories").select("*").eq("is_active", true).order("sort_order"),
    supabase.from("catalog_items").select("*").eq("is_published", true).order("sort_order"),
    supabase.from("app_settings").select("*").eq("id", true).maybeSingle(),
  ]);
  if (categoryResult.error) throw categoryResult.error;
  if (itemResult.error) throw itemResult.error;
  if (settingsResult.error) throw settingsResult.error;

  const categories = categoryResult.data.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    sortOrder: row.sort_order,
    isActive: row.is_active,
  }));
  const activeSlugs = new Set(categories.map((category) => category.slug));
  const items = itemResult.data
    .filter((row) => row.category_slug == null || activeSlugs.has(row.category_slug))
    .map(mapItem);
  const settings = settingsResult.data ? {
    conciergeLocation: settingsResult.data.concierge_location,
    supportHours: settingsResult.data.support_hours,
    heroNotice: settingsResult.data.hero_notice,
    maintenanceMode: settingsResult.data.maintenance_mode,
    allowNewInquiries: settingsResult.data.allow_new_inquiries,
  } : null;

  if (!profile) return { items, categories, settings, profile: null };

  const [userSettings, inquiries, activity, notifications, supportTickets] = await Promise.all([
    supabase.from("user_settings").select("*").eq("profile_id", profile.id).maybeSingle(),
    supabase.from("inquiries").select("*").eq("profile_id", profile.id).order("created_at", { ascending: false }),
    supabase.from("user_activity").select("*").eq("profile_id", profile.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("notifications").select("*").eq("profile_id", profile.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("support_tickets").select("*").eq("profile_id", profile.id).order("created_at", { ascending: false }),
  ]);
  for (const result of [userSettings, inquiries, activity, notifications, supportTickets]) {
    if (result.error) throw result.error;
  }

  return {
    items,
    categories,
    settings,
    profile: mapProfile(profile),
    appState: {
      settings: userSettings.data ? {
        theme: userSettings.data.theme,
        language: userSettings.data.language,
        campaignAlerts: userSettings.data.campaign_alerts,
        hapticFeedback: userSettings.data.haptic_feedback,
      } : null,
      inquiries: inquiries.data.map(mapInquiry),
      activity: activity.data.map((row) => ({
        id: row.id,
        title: row.title,
        detail: row.detail,
        category: row.category,
        createdAt: row.created_at,
      })),
      notifications: notifications.data.map((row) => ({
        id: row.id,
        title: row.title,
        message: row.message,
        category: row.category,
        read: row.read,
        createdAt: row.created_at,
      })),
      supportTickets: supportTickets.data.map((row) => ({
        id: row.id,
        subject: row.subject,
        topic: row.topic,
        message: row.message,
        status: row.status,
        createdAt: row.created_at,
      })),
    },
    userStatus: {
      isBanned: profile.is_banned === true,
      bannedReason: profile.banned_reason ?? "",
      memberRole: profile.member_tier ?? "Buyer",
    },
  };
}

async function recordActivity(
  supabase: ReturnType<typeof createServiceClient>,
  profileId: string,
  title: string,
  detail: string,
  category: string,
) {
  const { error } = await supabase.from("user_activity").insert({
    profile_id: profileId,
    title,
    detail,
    category,
  });
  if (error) throw error;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  try {
    const body = await request.json();
    const supabase = createServiceClient();
    const action = body.action;

    if (action === "bootstrap" && !body.initData) {
      return jsonResponse(await getBootstrap(supabase));
    }

    const telegramUser = await verifyTelegramInitData(body.initData ?? "");
    const profile = await ensureProfile(supabase, telegramUser);

    if (action === "validate") {
      return jsonResponse({ verified: true, profile: mapProfile(profile) });
    }
    if (action === "bootstrap") {
      return jsonResponse(await getBootstrap(supabase, profile));
    }
    if (action === "sync-profile") {
      const patch = body.patch ?? {};
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      for (const [source, target, maxLength] of [
        ["displayName", "display_name", 120],
        ["username", "username", 64],
        ["phone", "phone", 40],
        ["city", "city", 240],
        ["hairProfile", "hair_profile", 240],
        ["addressNote", "address_note", 240],
        ["addressPlaceId", "address_place_id", 240],
      ] as const) {
        if (typeof patch[source] === "string") {
          const value = patch[source].trim();
          if (value.length > maxLength) throw new Error(`${source} is too long.`);
          updates[target] = value;
        }
      }
      for (const [source, target] of [
        ["addressLat", "address_lat"],
        ["addressLng", "address_lng"],
      ] as const) {
        if (patch[source] === null || typeof patch[source] === "number") {
          updates[target] = patch[source];
        }
      }
      const { data, error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", profile.id)
        .select("*")
        .single();
      if (error) throw error;
      await recordActivity(supabase, profile.id, "Account profile updated", "Saved account details.", "profile");
      return jsonResponse({ profile: mapProfile(data) });
    }
    if (action === "update-settings") {
      const patch = body.patch ?? {};
      const values: Record<string, unknown> = { profile_id: profile.id, updated_at: new Date().toISOString() };
      if (["light", "dark", "telegram"].includes(patch.theme)) values.theme = patch.theme;
      if (["en", "km"].includes(patch.language)) values.language = patch.language;
      if (typeof patch.campaignAlerts === "boolean") values.campaign_alerts = patch.campaignAlerts;
      if (typeof patch.hapticFeedback === "boolean") values.haptic_feedback = patch.hapticFeedback;
      const { error } = await supabase.from("user_settings").upsert(values, { onConflict: "profile_id" });
      if (error) throw error;
      return jsonResponse({ saved: true });
    }
    if (action === "create-inquiries") {
      const items = body.items;
      if (!Array.isArray(items) || items.length < 1 || items.length > 20) {
        throw new Error("Select between 1 and 20 items.");
      }
      if (profile.is_banned) throw new Error(profile.banned_reason || "Account access is suspended.");
      const { data: appSettings, error: settingsError } = await supabase
        .from("app_settings")
        .select("allow_new_inquiries")
        .eq("id", true)
        .maybeSingle();
      if (settingsError) throw settingsError;
      if (appSettings && !appSettings.allow_new_inquiries) {
        throw new Error("New product inquiries are temporarily paused.");
      }

      const productIds = [...new Set(items.map((item) => item.productId))];
      const { data: products, error: productsError } = await supabase
        .from("catalog_items")
        .select("id,name,is_published,category_slug")
        .in("id", productIds)
        .eq("is_published", true);
      if (productsError) throw productsError;
      const productById = new Map(products.map((product) => [product.id, product]));
      const district = String(body.deliveryDistrict ?? "").trim();
      const phone = String(body.phone ?? "").trim();
      if (district.length < 2 || district.length > 240) throw new Error("Enter a valid delivery address.");
      if (!phone || phone.length > 40) throw new Error("Enter a valid contact phone number.");
      const rows = items.map((item) => {
        const product = productById.get(item.productId);
        const quantity = Number(item.quantity);
        if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
          throw new Error("One or more selected products are unavailable.");
        }
        return {
          profile_id: profile.id,
          reference_code: `MC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          product_id: product.id,
          product_name: product.name,
          quantity,
          phone,
          delivery_district: district,
          delivery_lat: typeof body.deliveryLat === "number" ? body.deliveryLat : null,
          delivery_lng: typeof body.deliveryLng === "number" ? body.deliveryLng : null,
          delivery_place_id: typeof body.deliveryPlaceId === "string" ? body.deliveryPlaceId : null,
          note: String(body.note ?? "").trim().slice(0, 1000),
        };
      });
      const { data, error } = await supabase.from("inquiries").insert(rows).select("*");
      if (error) throw error;
      const profileUpdates: Record<string, unknown> = {
        phone,
        updated_at: new Date().toISOString(),
      };
      if (typeof body.deliveryLat === "number" && typeof body.deliveryLng === "number") {
        profileUpdates.city = district;
        profileUpdates.address_lat = body.deliveryLat;
        profileUpdates.address_lng = body.deliveryLng;
        profileUpdates.address_place_id =
          typeof body.deliveryPlaceId === "string" ? body.deliveryPlaceId : null;
      }
      const { error: profileError } = await supabase
        .from("profiles")
        .update(profileUpdates)
        .eq("id", profile.id);
      if (profileError) throw profileError;
      const itemSummary = data.map((item) => `${item.quantity} × ${item.product_name}`).join(", ");
      await recordActivity(
        supabase,
        profile.id,
        `Submitted inquiry${data.length === 1 ? "" : "s"} (${data.map((item) => item.reference_code).join(", ")})`,
        `${itemSummary} · ${district}`,
        "inquiry",
      );
      const { error: notificationError } = await supabase.from("notifications").insert({
        profile_id: profile.id,
        title: `Inquiry${data.length === 1 ? "" : "s"} received`,
        message: `Your request for ${itemSummary} was received.`,
        category: "inquiry",
      });
      if (notificationError) throw notificationError;
      return jsonResponse({ inquiries: data.map(mapInquiry) });
    }
    if (action === "update-inquiry-status") {
      if (!["Completed", "Cancelled"].includes(body.status)) {
        throw new Error("Unsupported inquiry status.");
      }
      const { data: current, error: readError } = await supabase
        .from("inquiries")
        .select("*")
        .eq("id", body.inquiryId)
        .eq("profile_id", profile.id)
        .maybeSingle();
      if (readError) throw readError;
      if (!current || !["Pending Review", "Confirmed"].includes(current.status)) {
        throw new Error("This inquiry can no longer be updated.");
      }
      const { error } = await supabase
        .from("inquiries")
        .update({ status: body.status })
        .eq("id", current.id)
        .eq("profile_id", profile.id);
      if (error) throw error;
      await recordActivity(
        supabase,
        profile.id,
        `Inquiry ${current.reference_code} marked ${body.status}`,
        `${current.product_name} · ${current.delivery_district}`,
        "inquiry",
      );
      return jsonResponse({ saved: true });
    }
    if (action === "notification-read") {
      const { error } = await supabase.from("notifications")
        .update({ read: true })
        .eq("id", body.notificationId)
        .eq("profile_id", profile.id);
      if (error) throw error;
      return jsonResponse({ saved: true });
    }
    if (action === "notifications-read-all") {
      const { error } = await supabase.from("notifications")
        .update({ read: true })
        .eq("profile_id", profile.id)
        .eq("read", false);
      if (error) throw error;
      return jsonResponse({ saved: true });
    }
    if (action === "notifications-clear-read") {
      const { error } = await supabase.from("notifications")
        .delete()
        .eq("profile_id", profile.id)
        .eq("read", true);
      if (error) throw error;
      return jsonResponse({ saved: true });
    }
    if (action === "create-support-ticket") {
      const input = body.ticket ?? {};
      const subject = String(input.subject ?? "").trim();
      const topic = String(input.topic ?? "").trim();
      const message = String(input.message ?? "").trim();
      if (subject.length < 3 || subject.length > 160 || !topic || topic.length > 80 ||
        message.length < 10 || message.length > 4000) {
        throw new Error("Check the support form and try again.");
      }
      const { data, error } = await supabase.from("support_tickets").insert({
        profile_id: profile.id,
        subject,
        topic,
        message,
      }).select("*").single();
      if (error) throw error;
      await recordActivity(supabase, profile.id, `Support request sent: ${subject}`, `Topic: ${topic}`, "support");
      const { error: notificationError } = await supabase.from("notifications").insert({
        profile_id: profile.id,
        title: "Support request received",
        message: `We received "${subject}".`,
        category: "account",
      });
      if (notificationError) throw notificationError;
      return jsonResponse({
        ticket: {
          id: data.id,
          subject: data.subject,
          topic: data.topic,
          message: data.message,
          status: data.status,
          createdAt: data.created_at,
        },
      });
    }

    return jsonResponse({ error: "Unknown action." }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected service error.";
    const status = /signature|Telegram|session/i.test(message) ? 401 : 400;
    console.error("telegram-app function error:", message);
    return jsonResponse({ error: message }, status);
  }
});
