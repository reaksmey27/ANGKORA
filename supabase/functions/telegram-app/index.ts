import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const encoder = new TextEncoder();
const telegramMaxAgeSeconds = 24 * 60 * 60;
const productImageBucket = "product-images";
const productImageUrlTtlSeconds = 60 * 60;
const categoryImageBucket = "category-images";
const bannerImageBucket = "banner-images";
const eventImageBucket = "event-images";
const marketplaceAssetBucket = "marketplace-assets";

type TelegramUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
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

function notificationText(value: unknown, maxLength = 300) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function telegramMarkdownText(value: unknown, maxLength = 300) {
  return notificationText(value, maxLength)
    .replace(/([_*\[\]()~`>#+\-=|{}.!\\])/g, "\\$1");
}

function orderStatusEmoji(value: unknown) {
  switch (value) {
    case "Confirmed": return "🟢";
    case "Completed": return "✅";
    case "Cancelled": return "🔴";
    default: return "🟡";
  }
}

function formatOrderAmount(
  amountUsd: number,
  appSettings: Record<string, unknown> | null | undefined,
) {
  const settings = appSettings ?? {};
  const exchangeRate = Number(settings.khr_per_usd);
  const useKhr = settings.currency === "KHR" &&
    Number.isFinite(exchangeRate) && exchangeRate > 0;
  const currency = useKhr ? "KHR" : "USD";
  const amount = useKhr ? Math.round(amountUsd * exchangeRate) : amountUsd;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: useKhr ? 0 : 2,
  }).format(amount);
}

function formatOrderDate(value: unknown) {
  const date = new Date(String(value ?? ""));
  if (!Number.isFinite(date.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Phnom_Penh",
  }).format(date);
}

function formatOrderTime(value: unknown) {
  const date = new Date(String(value ?? ""));
  if (!Number.isFinite(date.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Phnom_Penh",
  }).format(date);
}

async function notifyShopOwner(
  message: string,
  replyMarkup?: Record<string, unknown>,
) {
  const ownerChatId = Deno.env.get("TELEGRAM_OWNER_CHAT_ID")?.trim();
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN")?.trim();
  if (!ownerChatId || !botToken) {
    console.warn("Shop-owner order notification skipped: Telegram owner chat is not configured.");
    return;
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: ownerChatId,
        text: message,
        parse_mode: "MarkdownV2",
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      }),
      signal: AbortSignal.timeout(5000),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true) {
      const telegramError = notificationText(result?.description, 200);
      console.error(
        "Shop-owner order notification failed:",
        response.status,
        telegramError || "Telegram returned no error detail.",
      );
    }
  } catch {
    // A Telegram notification failure must not undo a successfully saved order.
    console.error("Shop-owner order notification failed.");
  }
}

function telegramPhotoUrl(user: TelegramUser) {
  if (!user.photo_url) return null;
  try {
    const url = new URL(user.photo_url);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (url.hostname !== "t.me" && !url.hostname.endsWith(".telegram.org"))
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

async function ensureProfile(supabase: ReturnType<typeof createServiceClient>, user: TelegramUser) {
  const { data: existing, error: readError } = await supabase
    .from("profiles")
    .select("*")
    .eq("telegram_id", user.id)
    .maybeSingle();
  if (readError) throw readError;

  const now = new Date().toISOString();
  const photoUrl = telegramPhotoUrl(user);
  const values = {
    telegram_verified: true,
    telegram_full_name: fullName(user),
    telegram_username: user.username ?? "",
    photo_url: photoUrl,
    last_active_at: now,
    updated_at: now,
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
      username: user.username ?? "",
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

function mapItem(row: Record<string, unknown>, imageUrls: string[] = []) {
  const allImageUrls = row.image_url
    ? [String(row.image_url), ...imageUrls]
    : imageUrls;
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
    imageUrl: allImageUrls[0] ?? undefined,
    imageUrls: allImageUrls,
    illustrationKey: row.illustration_key ?? undefined,
    priceUsd: row.price_usd == null ? undefined : Number(row.price_usd),
    originalPriceUsd: row.original_price_usd == null
      ? undefined
      : Number(row.original_price_usd),
    discountPercent: row.discount_percent ?? undefined,
    featured: row.featured === true,
  };
}

function getBannerImageUrl(supabase: any, bucket: string, value: unknown) {
  if (typeof value !== "string" || !value.trim()) return null;
  const path = String(value ?? "");
  try {
    const url = new URL(path);
    if (["http:", "https:"].includes(url.protocol)) return path;
  } catch {
    // Storage object paths are not absolute URLs.
  }
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

function mapInquiry(row: Record<string, unknown>) {
  return {
    id: row.id,
    orderNumber: row.order_number ?? undefined,
    referenceCode: row.reference_code,
    productId: row.product_id,
    productName: row.product_name,
    productSku: row.product_sku ?? undefined,
    quantity: row.quantity,
    unitPriceUsd: row.unit_price_usd == null ? undefined : Number(row.unit_price_usd),
    itemSubtotalUsd: row.item_subtotal_usd == null ? undefined : Number(row.item_subtotal_usd),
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
  const serverNow = new Date().toISOString();
  const { error: expirationError } = await supabase.rpc(
    "expire_scheduled_events",
  );
  if (expirationError) throw expirationError;

  const [
    categoryResult,
    itemResult,
    settingsResult,
    bannerResult,
    eventResult,
    nextEventResult,
  ] = await Promise.all([
    supabase
      .from("catalog_categories")
      .select("*")
      .eq("is_active", true)
      .order("sort_order")
      .order("name"),
    supabase.from("catalog_items").select("*").eq("is_published", true).order("sort_order"),
    supabase.from("app_settings").select("*").eq("id", true).maybeSingle(),
    supabase
      .from("banners")
      .select("*")
      .eq("is_active", true)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("events")
      .select("*")
      .eq("is_active", true)
      .lte("starts_at", serverNow)
      .gt("ends_at", serverNow)
      .order("starts_at", { ascending: false }),
    supabase
      .from("events")
      .select("starts_at")
      .eq("is_active", true)
      .gt("starts_at", serverNow)
      .order("starts_at", { ascending: true })
      .limit(1),
  ]);
  if (categoryResult.error) throw categoryResult.error;
  if (itemResult.error) throw itemResult.error;
  if (settingsResult.error) throw settingsResult.error;
  if (bannerResult.error) throw bannerResult.error;
  if (eventResult.error) throw eventResult.error;
  if (nextEventResult.error) throw nextEventResult.error;
  if ((eventResult.data?.length ?? 0) > 1) {
    throw new Error("More than one event is active for the current schedule.");
  }

  const selectedThemeKey = settingsResult.data?.selected_theme_key ?? "default";
  let marketplaceTheme: Record<string, unknown> = {
    key: "default",
    themeSettings: null,
  };
  if (selectedThemeKey !== "default") {
    const { data: themeRow, error: themeError } = await supabase
      .from("event_theme_templates")
      .select("template_key, name, name_km, theme_settings")
      .eq("template_key", selectedThemeKey)
      .maybeSingle();
    if (themeError) throw themeError;
    if (themeRow) {
      marketplaceTheme = {
        key: themeRow.template_key,
        name: themeRow.name,
        nameKm: themeRow.name_km ?? "",
        themeSettings: themeRow.theme_settings,
      };
    }
  }

  const categories = categoryResult.data.map((row) => ({
    id: row.id,
    name: row.name,
    nameKm: row.name_km ?? "",
    slug: row.slug,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    imageUrl: row.image_path
      ? supabase.storage
          .from(categoryImageBucket)
          .getPublicUrl(String(row.image_path)).data.publicUrl
      : row.image_url ?? null,
  }));
  const activeSlugs = new Set(categories.map((category) => category.slug));
  const visibleRows = itemResult.data.filter(
    (row) => row.category_slug == null || activeSlugs.has(row.category_slug),
  );
  const productIds = visibleRows.map((row) => row.id);
  let imageRows: Array<Record<string, unknown>> = [];
  if (productIds.length) {
    const { data, error } = await supabase
      .from("product_images")
      .select("product_id, storage_path, sort_order")
      .in("product_id", productIds)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw error;
    imageRows = data ?? [];
  }

  const signedImages = await Promise.all(
    imageRows.map(async (image) => {
      const { data, error } = await supabase.storage
        .from(productImageBucket)
        .createSignedUrl(
          String(image.storage_path),
          productImageUrlTtlSeconds,
        );
      if (error) throw error;
      if (!data?.signedUrl) {
        throw new Error("Unable to create a signed URL for a published product image.");
      }
      return {
        productId: String(image.product_id),
        url: data.signedUrl,
      };
    }),
  );
  const imageUrlsByProduct = new Map<string, string[]>();
  for (const image of signedImages) {
    const urls = imageUrlsByProduct.get(image.productId) ?? [];
    urls.push(image.url);
    imageUrlsByProduct.set(image.productId, urls);
  }
  const items = visibleRows.map((row) =>
    mapItem(row, imageUrlsByProduct.get(String(row.id)) ?? [])
  );
  const activeEventRow = eventResult.data?.[0] ?? null;
  const visibleProductIds = new Set(visibleRows.map((row) => String(row.id)));
  const activeEvent = activeEventRow
    ? {
      id: activeEventRow.id,
      templateKey: activeEventRow.template_key,
      startsAt: activeEventRow.starts_at,
      endsAt: activeEventRow.ends_at,
      name: activeEventRow.name,
      nameKm: activeEventRow.name_km ?? "",
      description: activeEventRow.description ?? "",
      descriptionKm: activeEventRow.description_km ?? "",
      bannerImageUrl: activeEventRow.banner_image_path
        ? supabase.storage
            .from(eventImageBucket)
            .getPublicUrl(String(activeEventRow.banner_image_path)).data.publicUrl
        : null,
      selectedProductIds: Array.isArray(activeEventRow.selected_product_ids)
        ? activeEventRow.selected_product_ids
            .map(String)
            .filter((id) => visibleProductIds.has(id))
        : [],
      themeSettings: activeEventRow.theme_settings,
    }
    : null;
  const settings = settingsResult.data ? {
    conciergeLocation: settingsResult.data.concierge_location,
    supportHours: settingsResult.data.support_hours,
    heroNotice: settingsResult.data.hero_notice,
    maintenanceMode: settingsResult.data.maintenance_mode,
    allowNewInquiries: settingsResult.data.allow_new_inquiries,
    marketplaceName: settingsResult.data.marketplace_name,
    marketplaceLogoUrl: settingsResult.data.marketplace_logo_path
      ? supabase.storage
          .from(marketplaceAssetBucket)
          .getPublicUrl(String(settingsResult.data.marketplace_logo_path)).data.publicUrl
      : null,
    marketplaceDescription: settingsResult.data.marketplace_description ?? "",
    contactEmail: settingsResult.data.contact_email ?? "",
    contactPhone: settingsResult.data.contact_phone ?? "",
    contactTelegram: settingsResult.data.contact_telegram ?? "",
    currency: settingsResult.data.currency ?? "USD",
    khrPerUsd: settingsResult.data.khr_per_usd == null
      ? null
      : Number(settingsResult.data.khr_per_usd),
    defaultLanguage: settingsResult.data.default_language ?? "en",
    defaultTheme: settingsResult.data.default_theme ?? "light",
    primaryColor: settingsResult.data.primary_color ?? "#059669",
    secondaryColor: settingsResult.data.secondary_color ?? "#C29B61",
    backgroundColor: settingsResult.data.background_color ?? "#FAF9F7",
    appearanceSettings: settingsResult.data.appearance_settings ?? {},
    homepageSections: settingsResult.data.homepage_sections ?? {},
    showHomepageBanners: settingsResult.data.show_homepage_banners ?? true,
    featuredProductIds: settingsResult.data.featured_product_ids ?? null,
  } : null;

  const now = Date.now();
  const banners = bannerResult.data
    .filter(
      (row) =>
        (row.desktop_image_path || row.mobile_image_path) &&
        (!row.starts_at || new Date(row.starts_at).getTime() <= now) &&
        (!row.ends_at || new Date(row.ends_at).getTime() > now),
    )
    .map((row) => ({
      id: row.id,
      title: row.title,
      titleKm: row.title_km,
      description: row.description ?? "",
      destinationUrl: row.destination_url ?? null,
      desktopImageUrl: getBannerImageUrl(
        supabase,
        bannerImageBucket,
        row.desktop_image_path,
      ),
      mobileImageUrl: getBannerImageUrl(
        supabase,
        bannerImageBucket,
        row.mobile_image_path,
      ),
      sortOrder: row.sort_order,
    }));

  if (!profile) {
    return {
      items,
      categories,
      banners,
      activeEvent,
      nextEventStartsAt: nextEventResult.data?.[0]?.starts_at ?? null,
      settings,
      marketplaceTheme,
      profile: null,
    };
  }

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
    banners,
    activeEvent,
    nextEventStartsAt: nextEventResult.data?.[0]?.starts_at ?? null,
    settings,
    marketplaceTheme,
    profile: mapProfile(profile),
    appState: {
      settings: userSettings.data ? {
        theme: userSettings.data.theme,
        language: userSettings.data.language,
        campaignAlerts: userSettings.data.campaign_alerts,
        hapticFeedback: userSettings.data.haptic_feedback,
      } : {
        theme: settings?.defaultTheme === "dark" ? "dark" : "light",
        language: settings?.defaultLanguage === "km" ? "km" : "en",
        campaignAlerts: true,
        hapticFeedback: true,
      },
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
    if (
      profile.is_banned &&
      !["bootstrap", "validate"].includes(action)
    ) {
      throw new Error(
        profile.banned_reason || "Account access is suspended.",
      );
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
      const { data: appSettings, error: settingsError } = await supabase
        .from("app_settings")
        .select("allow_new_inquiries,currency,khr_per_usd,marketplace_name")
        .eq("id", true)
        .maybeSingle();
      if (settingsError) throw settingsError;
      if (appSettings && !appSettings.allow_new_inquiries) {
        throw new Error("New product inquiries are temporarily paused.");
      }

      const requestId = typeof body.requestId === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.requestId)
        ? body.requestId
        : crypto.randomUUID();
      const district = String(body.deliveryDistrict ?? "").trim();
      const phone = String(body.phone ?? "").trim();
      const note = String(body.note ?? "").trim().slice(0, 1000);
      const deliveryInstructions = typeof body.deliveryInstructions === "string"
        ? body.deliveryInstructions.trim().slice(0, 1000) || null
        : null;
      const deliveryMethod = typeof body.deliveryMethod === "string"
        ? body.deliveryMethod.trim().slice(0, 80) || null
        : null;
      if (district.length < 2 || district.length > 240) throw new Error("Enter a valid delivery address.");
      if (!phone || phone.length > 40) throw new Error("Enter a valid contact phone number.");
      const requestedItems = items.map((item, orderItemIndex) => {
        const productId = typeof item.productId === "string" ? item.productId.trim() : "";
        const quantity = Number(item.quantity);
        if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
          throw new Error("One or more selected products are unavailable.");
        }
        return { productId, quantity, orderItemIndex };
      });

      const { data: previousRows, error: previousRowsError } = await supabase
        .from("inquiries")
        .select("*")
        .eq("profile_id", profile.id)
        .eq("order_request_id", requestId)
        .order("order_item_index", { ascending: true });
      if (previousRowsError) throw previousRowsError;

      let data = previousRows ?? [];
      let isNewOrder = false;
      if (data.length > 0) {
        const sameRequest = data.length === requestedItems.length &&
          data.every((row, index) => {
            const requested = requestedItems[index];
            return row.order_item_index === index &&
              row.product_id === requested.productId &&
              row.quantity === requested.quantity &&
              row.phone === phone &&
              row.delivery_district === district &&
              row.note === note;
          });
        if (!sameRequest) {
          throw new Error("This order request ID was already used for different details.");
        }
      } else {
        const productIds = [...new Set(requestedItems.map((item) => item.productId))];
        const { data: products, error: productsError } = await supabase
          .from("catalog_items")
          .select("id,name,sku,is_published,price_usd")
          .in("id", productIds)
          .eq("is_published", true);
        if (productsError) throw productsError;
        const productById = new Map(products.map((product) => [product.id, product]));
        const normalizedItems = requestedItems.map((item) => {
          const product = productById.get(item.productId);
          if (!product) throw new Error("One or more selected products are unavailable.");
          return { ...item, product };
        });
        const { data: orderNumber, error: orderNumberError } = await supabase.rpc(
          "next_angkora_order_number",
        );
        if (orderNumberError) throw orderNumberError;
        const rows = normalizedItems.map(({ product, quantity, orderItemIndex }) => {
          const unitPrice = product.price_usd == null ? null : Number(product.price_usd);
          return {
            profile_id: profile.id,
            reference_code: `MC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
            product_id: product.id,
            product_name: product.name,
            product_sku: product.sku ?? null,
            quantity,
            unit_price_usd: unitPrice,
            item_subtotal_usd: unitPrice == null ? null : unitPrice * quantity,
            order_number: orderNumber,
            order_request_id: requestId,
            order_item_index: orderItemIndex,
            phone,
            delivery_district: district,
            delivery_instructions: deliveryInstructions,
            delivery_method: deliveryMethod,
            delivery_lat: typeof body.deliveryLat === "number" ? body.deliveryLat : null,
            delivery_lng: typeof body.deliveryLng === "number" ? body.deliveryLng : null,
            delivery_place_id: typeof body.deliveryPlaceId === "string" ? body.deliveryPlaceId : null,
            note,
          };
        });
        const { data: insertedRows, error: insertError } = await supabase
          .from("inquiries")
          .upsert(rows, {
            onConflict: "profile_id,order_request_id,order_item_index",
            ignoreDuplicates: true,
          })
          .select("*");
        if (insertError) throw insertError;
        data = insertedRows ?? [];
        isNewOrder = data.length > 0;

        if (data.length === 0) {
          const { data: concurrentRows, error: concurrentReadError } = await supabase
            .from("inquiries")
            .select("*")
            .eq("profile_id", profile.id)
            .eq("order_request_id", requestId)
            .order("order_item_index", { ascending: true });
          if (concurrentReadError) throw concurrentReadError;
          data = concurrentRows ?? [];
        }
        if (data.length !== requestedItems.length) {
          throw new Error("The order could not be saved completely. Please retry.");
        }
      }

      data = [...data].sort((left, right) => left.order_item_index - right.order_item_index);
      const itemSummary = data.map((item) => `${item.quantity} × ${item.product_name}`).join(", ");

      if (isNewOrder) {
        const createdAt = data[0]?.created_at;
        const rawOrderNumber = data[0]?.order_number;
        const orderId = rawOrderNumber == null
          ? "Unavailable"
          : `#ANG-${String(rawOrderNumber).padStart(6, "0")}`;
        const allPricesAvailable = data.every((item) =>
          item.unit_price_usd != null && Number.isFinite(Number(item.unit_price_usd)) &&
          item.item_subtotal_usd != null && Number.isFinite(Number(item.item_subtotal_usd))
        );
        const subtotalUsd = allPricesAvailable
          ? data.reduce((cents, item) => cents + Math.round(Number(item.item_subtotal_usd) * 100), 0) / 100
          : null;
        const deliveryFeeUsd = data[0]?.delivery_fee_usd;
        const discountUsd = data[0]?.discount_usd;
        const storedGrandTotalUsd = data[0]?.grand_total_usd;
        const calculatedGrandTotalUsd = subtotalUsd != null &&
            deliveryFeeUsd != null && discountUsd != null &&
            Number.isFinite(Number(deliveryFeeUsd)) &&
            Number.isFinite(Number(discountUsd))
          ? subtotalUsd + Number(deliveryFeeUsd) - Number(discountUsd)
          : null;
        const grandTotalUsd = storedGrandTotalUsd != null
          ? Number(storedGrandTotalUsd)
          : calculatedGrandTotalUsd != null && calculatedGrandTotalUsd >= 0
            ? calculatedGrandTotalUsd
            : null;
        const orderAddress = String(data[0]?.delivery_district ?? district);
        const orderPhone = String(data[0]?.phone ?? phone);
        const orderNote = String(data[0]?.note ?? note);
        const markdownText = (value: unknown, maxLength = 300) =>
          telegramMarkdownText(value, maxLength);
        const savedStatus = String(data[0]?.status || "Pending Review");
        const savedUsername = String(profile.username ?? "").replace(/^@/, "");
        const formattedUsername = /^[A-Za-z0-9_]{5,32}$/.test(savedUsername)
          ? `@${markdownText(savedUsername, 32)}`
          : "Not recorded";
        const ownerMessage = [
          "🛍️ *NEW ORDER — ANGKORA*",
          "━━━━━━━━━━━━━━━━━━━━",
          "",
          `*Order ${markdownText(orderId, 32)}*`,
          `${orderStatusEmoji(savedStatus)} Status: ${markdownText(savedStatus, 40)}`,
          `📅 Date: ${markdownText(formatOrderDate(createdAt), 40)}`,
          `🕒 Time: ${markdownText(formatOrderTime(createdAt), 24)} · ${markdownText("UTC+7")}`,
          "",
          "👤 *CUSTOMER*",
          `• Name: ${markdownText(profile.display_name || "Telegram member", 80)}`,
          `• Telegram: ${formattedUsername}`,
          `• Phone: ${markdownText(orderPhone || "Not recorded", 40)}`,
          "",
          "📦 *DELIVERY*",
          `• Address: ${markdownText(orderAddress || "Not recorded", 240)}`,
          orderNote ? `• Customer note: ${markdownText(orderNote, 240)}` : "",
          data[0]?.delivery_instructions
            ? `• Instructions: ${markdownText(data[0].delivery_instructions, 240)}`
            : "",
          data[0]?.delivery_method
            ? `• Method: ${markdownText(data[0].delivery_method, 60)}`
            : "",
          "",
          "🧾 *ORDER ITEMS*",
          ...data.map((item) => {
            const name = markdownText(item.product_name, 80);
            const sku = item.product_sku
              ? ` · SKU ${markdownText(item.product_sku, 40)}`
              : "";
            const quantity = Number(item.quantity);
            const unitPrice = item.unit_price_usd == null || !Number.isFinite(Number(item.unit_price_usd))
              ? "Not recorded"
              : formatOrderAmount(Number(item.unit_price_usd), appSettings);
            const itemSubtotal = item.item_subtotal_usd == null || !Number.isFinite(Number(item.item_subtotal_usd))
              ? "Not recorded"
              : formatOrderAmount(Number(item.item_subtotal_usd), appSettings);
            return `• *${name}*${sku}\n  Quantity: ${quantity} · Unit: ${markdownText(unitPrice, 24)} · Subtotal: ${markdownText(itemSubtotal, 24)}`;
          }),
          "",
          "💰 *PRICE SUMMARY*",
          `• Subtotal: ${markdownText(subtotalUsd == null ? "Not available" : formatOrderAmount(subtotalUsd, appSettings), 32)}`,
          `• Delivery Fee: ${markdownText(deliveryFeeUsd == null ? "Not recorded" : formatOrderAmount(Number(deliveryFeeUsd), appSettings), 32)}`,
          `• Discount: ${markdownText(discountUsd == null ? "Not recorded" : formatOrderAmount(Number(discountUsd), appSettings), 32)}`,
          "",
          `*GRAND TOTAL: ${markdownText(grandTotalUsd == null ? "Not available" : formatOrderAmount(grandTotalUsd, appSettings), 32)}*`,
          "",
          "💳 *PAYMENT*",
          `• Payment Method: ${markdownText(data[0]?.payment_method || "Not recorded", 60)}`,
          `• Payment Status: ${markdownText(data[0]?.payment_status || "Not recorded", 60)}`,
          data[0]?.transaction_reference
            ? `• Transaction Reference: ${markdownText(data[0].transaction_reference, 80)}`
            : "",
          "",
          "━━━━━━━━━━━━━━━━━━━━",
          "",
          "🔔 *ADMIN ACTION*",
          "Open ANGKORA → Admin → Orders to review and manage this order\\.",
          "",
          "🇰🇭 Thank you for choosing ANGKORA\\!",
        ].filter(Boolean).join("\n");
        const contactBuyerUrl = /^[A-Za-z0-9_]{5,32}$/.test(savedUsername)
          ? `https://t.me/${savedUsername}`
          : null;
        const replyMarkup = {
          inline_keyboard: [
            [{ text: "📋 View / manage orders", url: "https://angkora.vercel.app/admin/orders" }],
            ...(contactBuyerUrl
              ? [[{ text: "💬 Contact buyer", url: contactBuyerUrl }]]
              : []),
          ],
        };
        await notifyShopOwner(ownerMessage, replyMarkup);
      }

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
      if (isNewOrder) {
        const orderLabel = data[0]?.order_number
          ? `#ANG-${String(data[0].order_number).padStart(6, "0")}`
          : data[0]?.reference_code;
        await recordActivity(
          supabase,
          profile.id,
          `Submitted order ${orderLabel}`,
          `${itemSummary} · ${district}`,
          "inquiry",
        );
        const { error: notificationError } = await supabase.from("notifications").insert({
          profile_id: profile.id,
          title: "Order received",
          message: `Your request for ${itemSummary} was received.`,
          category: "inquiry",
        });
        if (notificationError) throw notificationError;
      }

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
