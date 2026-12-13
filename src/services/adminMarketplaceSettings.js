import { listAdminCategories } from "./adminCategories.js";
import {
  DEFAULT_MARKETPLACE_SETTINGS,
  normalizeMarketplaceSettings,
} from "../utils/marketplaceSettings.js";

const MARKETPLACE_ASSET_BUCKET = "marketplace-assets";
const MARKETPLACE_IMAGE_LIMIT = 5 * 1024 * 1024;
const MARKETPLACE_IMAGE_TYPES = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"],
]);

function assertClient(client) {
  if (!client) throw new Error("Supabase is not configured.");
}

function throwQueryError(label, error) {
  if (error) {
    throw new Error(`${label}: ${error.message || "database request failed."}`, {
      cause: error,
    });
  }
}

function getPublicAssetUrl(client, path) {
  if (!path) return null;
  const { data } = client.storage
    .from(MARKETPLACE_ASSET_BUCKET)
    .getPublicUrl(path);
  if (!data?.publicUrl) {
    throw new Error("Unable to create a public marketplace image URL.");
  }
  return data.publicUrl;
}

function validateMarketplaceImage(file) {
  if (!file) return;
  if (!MARKETPLACE_IMAGE_TYPES.has(file.type)) {
    throw new Error("Use a JPEG, PNG, WebP, or AVIF image.");
  }
  if (file.size <= 0 || file.size > MARKETPLACE_IMAGE_LIMIT) {
    throw new Error("Images must be larger than 0 and no larger than 5 MB.");
  }
}

function validateMarketplaceSettings(input) {
  const settings = normalizeMarketplaceSettings(input);
  const name = settings.marketplaceName.trim();
  const description = settings.marketplaceDescription.trim();
  if (!name || name.length > 100) {
    throw new Error("Marketplace name must be between 1 and 100 characters.");
  }
  if (description.length > 2000) {
    throw new Error("Marketplace description must be 2000 characters or fewer.");
  }
  for (const [label, value] of [
    ["Primary", settings.primaryColor],
    ["Secondary", settings.secondaryColor],
    ["Background", settings.backgroundColor],
  ]) {
    if (!/^#[\da-f]{6}$/i.test(value)) {
      throw new Error(`${label} color must be a valid six-digit hex color.`);
    }
  }
  if (!["USD", "KHR"].includes(settings.currency)) {
    throw new Error("Choose USD or KHR as the marketplace currency.");
  }
  if (
    settings.currency === "KHR" &&
    (!Number.isFinite(settings.khrPerUsd) ||
      settings.khrPerUsd < 1 ||
      settings.khrPerUsd > 1_000_000)
  ) {
    throw new Error("Enter a KHR-per-USD rate between 1 and 1,000,000.");
  }
  if (!["en", "km"].includes(settings.defaultLanguage)) {
    throw new Error("Choose English or Khmer as the default language.");
  }
  if (!["light", "dark"].includes(settings.defaultTheme)) {
    throw new Error("Choose a valid default theme.");
  }
  if (settings.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.contactEmail)) {
    throw new Error("Enter a valid contact email address.");
  }
  const allowedAppearance = {
    homepageLayout: ["standard", "wide", "compact"],
    buttonStyle: ["rounded", "pill", "square"],
    productCardStyle: ["standard", "outlined", "elevated"],
    categoryCardStyle: ["standard", "tiles", "image"],
  };
  for (const [key, choices] of Object.entries(allowedAppearance)) {
    if (!choices.includes(settings.appearanceSettings[key])) {
      throw new Error(`Choose a valid ${key} setting.`);
    }
  }
  for (const key of ["heroBanner", "categories", "featuredProducts"]) {
    if (typeof settings.homepageSections[key] !== "boolean") {
      throw new Error("Homepage section settings must be enabled or disabled.");
    }
  }
  if (
    settings.featuredProductIds !== null &&
    (!Array.isArray(settings.featuredProductIds) ||
      settings.featuredProductIds.length > 100 ||
      new Set(settings.featuredProductIds).size !==
        settings.featuredProductIds.length ||
      settings.featuredProductIds.some((id) => typeof id !== "string" || !id))
  ) {
    throw new Error("Choose up to 100 unique featured products.");
  }

  return {
    marketplace_name: name,
    marketplace_logo_path: settings.marketplaceLogoPath ?? null,
    marketplace_description: description,
    contact_email: settings.contactEmail.trim(),
    contact_phone: settings.contactPhone.trim(),
    contact_telegram: settings.contactTelegram.trim().replace(/^@/, ""),
    currency: settings.currency,
    khr_per_usd:
      settings.currency === "KHR" ? settings.khrPerUsd : settings.khrPerUsd,
    default_language: settings.defaultLanguage,
    default_theme: settings.defaultTheme,
    primary_color: settings.primaryColor.toUpperCase(),
    secondary_color: settings.secondaryColor.toUpperCase(),
    background_color: settings.backgroundColor.toUpperCase(),
    appearance_settings: settings.appearanceSettings,
    homepage_sections: settings.homepageSections,
    show_homepage_banners: Boolean(settings.showHomepageBanners),
    featured_product_ids: settings.featuredProductIds,
  };
}

async function removeMarketplaceAsset(client, path) {
  if (!path) return null;
  try {
    const { error } = await client.storage
      .from(MARKETPLACE_ASSET_BUCKET)
      .remove([path]);
    return error?.message ?? null;
  } catch (error) {
    return error instanceof Error ? error.message : "storage request failed.";
  }
}

async function uploadMarketplaceImage(client, pathPrefix, file) {
  validateMarketplaceImage(file);
  const extension = MARKETPLACE_IMAGE_TYPES.get(file.type);
  const path = `${pathPrefix}/${crypto.randomUUID()}.${extension}`;
  const { error } = await client.storage
    .from(MARKETPLACE_ASSET_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });
  throwQueryError("Unable to upload image", error);
  return path;
}

async function loadAdminMarketplaceSettings(client) {
  assertClient(client);
  const { data: row, error } = await client
    .from("app_settings")
    .select("*")
    .eq("id", true)
    .single();
  throwQueryError("Unable to load marketplace settings", error);

  const [categories, productsResult] = await Promise.all([
    listAdminCategories(client),
    (() => {
      let query = client
        .from("catalog_items")
        .select("id, name, featured, is_published")
        .order("name", { ascending: true })
        .limit(100);
      if (Array.isArray(row.featured_product_ids)) {
        query = row.featured_product_ids.length
          ? query.in("id", row.featured_product_ids)
          : query.in("id", ["__no_selected_products__"]);
      } else {
        query = query.eq("is_published", true).eq("featured", true);
      }
      return query;
    })(),
  ]);
  throwQueryError("Unable to load featured products", productsResult.error);

  return {
    settings: {
      ...normalizeMarketplaceSettings(row),
      marketplaceLogoPath: row.marketplace_logo_path ?? null,
      marketplaceLogoUrl: getPublicAssetUrl(
        client,
        row.marketplace_logo_path,
      ),
    },
    categories,
    featuredProducts: productsResult.data ?? [],
  };
}

async function searchMarketplaceProducts(client, search = "") {
  assertClient(client);
  let query = client
    .from("catalog_items")
    .select("id, name, featured, is_published")
    .eq("is_published", true)
    .order("name", { ascending: true })
    .limit(50);
  const term = search.trim();
  if (term) query = query.ilike("name", `%${term}%`);
  const { data, error } = await query;
  throwQueryError("Unable to search featured products", error);
  return data ?? [];
}

async function saveAdminMarketplaceSettings(
  client,
  input,
  { logoFile = null, removeLogo = false } = {},
) {
  assertClient(client);
  validateMarketplaceImage(logoFile);
  const validatedSettings = validateMarketplaceSettings(input);
  const previousPath = input.marketplaceLogoPath ?? null;
  let uploadedPath = null;
  if (logoFile) {
    uploadedPath = await uploadMarketplaceImage(
      client,
      "storefront",
      logoFile,
    );
  }
  const nextPath = uploadedPath ?? (removeLogo ? null : previousPath);
  const row = {
    ...validatedSettings,
    marketplace_logo_path: nextPath,
    id: true,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await client
    .from("app_settings")
    .upsert(row, { onConflict: "id" })
    .select("*")
    .single();

  if (error) {
    const cleanupError = await removeMarketplaceAsset(client, uploadedPath);
    throw new Error(
      cleanupError
        ? `Unable to save marketplace settings: ${error.message}. Uploaded image cleanup failed: ${cleanupError}`
        : `Unable to save marketplace settings: ${error.message}`,
      { cause: error },
    );
  }

  const oldPath = previousPath && previousPath !== nextPath ? previousPath : null;
  const warning = await removeMarketplaceAsset(client, oldPath);
  return {
    settings: {
      ...normalizeMarketplaceSettings(data),
      marketplaceLogoPath: data.marketplace_logo_path ?? null,
      marketplaceLogoUrl: getPublicAssetUrl(
        client,
        data.marketplace_logo_path,
      ),
    },
    warning,
  };
}

async function saveAdminProfile(
  client,
  currentAdmin,
  { displayName, avatarFile = null, removeAvatar = false },
) {
  assertClient(client);
  const name = displayName?.trim();
  if (!name || name.length > 120) {
    throw new Error("Admin name must be between 1 and 120 characters.");
  }
  validateMarketplaceImage(avatarFile);
  if (!currentAdmin?.auth_user_id) {
    throw new Error("Unable to verify the current administrator.");
  }

  const previousPath = currentAdmin.avatar_path ?? null;
  let uploadedPath = null;
  if (avatarFile) {
    uploadedPath = await uploadMarketplaceImage(
      client,
      `admin-avatars/${currentAdmin.auth_user_id}`,
      avatarFile,
    );
  }
  const nextPath = uploadedPath ?? (removeAvatar ? null : previousPath);
  const { data, error } = await client.rpc("admin_update_profile", {
    p_display_name: name,
    p_avatar_path: nextPath,
  });
  if (error) {
    const cleanupError = await removeMarketplaceAsset(client, uploadedPath);
    throw new Error(
      cleanupError
        ? `Unable to save admin profile: ${error.message}. Uploaded image cleanup failed: ${cleanupError}`
        : `Unable to save admin profile: ${error.message}`,
      { cause: error },
    );
  }

  const oldPath = previousPath && previousPath !== nextPath ? previousPath : null;
  const warning = await removeMarketplaceAsset(client, oldPath);
  return {
    admin: {
      ...data,
      avatar_url: getPublicAssetUrl(client, data.avatar_path),
    },
    warning,
  };
}

async function updateAdminPassword(client, password, confirmation) {
  assertClient(client);
  if (typeof password !== "string" || password.length < 12) {
    throw new Error("Password must be at least 12 characters.");
  }
  if (password !== confirmation) {
    throw new Error("Password confirmation does not match.");
  }
  const { error } = await client.auth.updateUser({ password });
  throwQueryError("Unable to update password", error);
}

export {
  DEFAULT_MARKETPLACE_SETTINGS,
  MARKETPLACE_ASSET_BUCKET,
  MARKETPLACE_IMAGE_LIMIT,
  MARKETPLACE_IMAGE_TYPES,
  loadAdminMarketplaceSettings,
  saveAdminMarketplaceSettings,
  saveAdminProfile,
  searchMarketplaceProducts,
  updateAdminPassword,
  validateMarketplaceImage,
  validateMarketplaceSettings,
};
