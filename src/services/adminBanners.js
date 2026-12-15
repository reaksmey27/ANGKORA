import {
  isExternalImageUrl,
  normalizePublicImageUrl,
} from "../utils/publicImageUrl.js";

const BANNER_IMAGE_BUCKET = "banner-images";
const MAX_BANNER_IMAGE_SIZE = 10 * 1024 * 1024;
const BANNER_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const BANNER_IMAGE_EXTENSIONS = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"],
]);
const BANNER_FIELDS =
  "id, title, title_km, description, destination_url, desktop_image_path, mobile_image_path, is_active, sort_order, starts_at, ends_at, created_at, updated_at";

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

function normalizeDestinationUrl(value) {
  const destination = value?.trim();
  if (!destination) return null;
  if (destination.length > 2048) {
    throw new Error("Destination URL must be 2048 characters or fewer.");
  }
  if (destination.startsWith("/")) {
    if (destination.startsWith("//") || destination.includes("\\")) {
      throw new Error("Enter a safe site path or an HTTP(S) destination URL.");
    }
    return destination;
  }
  let url;
  try {
    url = new URL(destination);
  } catch {
    throw new Error("Enter a valid HTTP(S) destination URL.");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new Error("Destination URLs must use HTTP or HTTPS.");
  }
  return url.toString();
}

function normalizeScheduleDate(value, label) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Enter a valid ${label} date and time.`);
  }
  return date.toISOString();
}

function validateBannerInput(input) {
  const title = input.title?.trim();
  const titleKm = input.title_km?.trim();
  const description = input.description?.trim() ?? "";
  if (!title) throw new Error("Enter the banner title in English.");
  if (!titleKm) throw new Error("Enter the banner title in Khmer.");
  if (title.length > 120 || titleKm.length > 120) {
    throw new Error("Banner titles must be 120 characters or fewer.");
  }
  if (description.length > 500) {
    throw new Error("Banner description must be 500 characters or fewer.");
  }
  const startsAt = normalizeScheduleDate(input.starts_at, "start");
  const endsAt = normalizeScheduleDate(input.ends_at, "end");
  if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
    throw new Error("The end time must be later than the start time.");
  }
  return {
    title,
    title_km: titleKm,
    description,
    destination_url: normalizeDestinationUrl(input.destination_url),
    is_active: Boolean(input.is_active),
    starts_at: startsAt,
    ends_at: endsAt,
  };
}

function validateBannerImage(file, label, required = false) {
  if (!file) {
    if (required) throw new Error(`Choose a ${label} banner image.`);
    return;
  }
  if (!BANNER_IMAGE_TYPES.has(file.type)) {
    throw new Error(`${label}: use JPEG, PNG, WebP, or AVIF.`);
  }
  if (file.size <= 0 || file.size > MAX_BANNER_IMAGE_SIZE) {
    throw new Error(`${label}: image size must be larger than 0 and no larger than 10 MB.`);
  }
}

function mapBanner(client, banner) {
  const getImageUrl = (path) => {
    if (!path) return null;
    if (isExternalImageUrl(path)) return path;
    return client.storage
      .from(BANNER_IMAGE_BUCKET)
      .getPublicUrl(path).data?.publicUrl ?? null;
  };
  return {
    ...banner,
    desktopImageUrl: getImageUrl(banner.desktop_image_path),
    desktopImageSource: isExternalImageUrl(banner.desktop_image_path)
      ? banner.desktop_image_path
      : "",
    mobileImageUrl: getImageUrl(banner.mobile_image_path),
    mobileImageSource: isExternalImageUrl(banner.mobile_image_path)
      ? banner.mobile_image_path
      : "",
  };
}

function filterAdminBanners(banners, search = "") {
  const query = search.trim().toLocaleLowerCase();
  if (!query) return banners;
  return banners.filter((banner) =>
    [banner.title, banner.title_km, banner.destination_url]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query),
  );
}

function isBannerVisibleAt(banner, now = new Date()) {
  if (!banner.is_active) return false;
  const currentTime = new Date(now).getTime();
  if (Number.isNaN(currentTime)) return false;
  const startsAt = banner.starts_at ? new Date(banner.starts_at).getTime() : null;
  const endsAt = banner.ends_at ? new Date(banner.ends_at).getTime() : null;
  if (startsAt !== null && (!Number.isFinite(startsAt) || startsAt > currentTime)) {
    return false;
  }
  if (endsAt !== null && (!Number.isFinite(endsAt) || endsAt <= currentTime)) {
    return false;
  }
  return true;
}

async function listAdminBanners(client) {
  assertClient(client);
  const { data, error } = await client
    .from("banners")
    .select(BANNER_FIELDS)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  throwQueryError("Unable to load banners", error);
  return (data ?? []).map((banner) => mapBanner(client, banner));
}

async function uploadBannerImage(client, bannerId, kind, file) {
  const extension = BANNER_IMAGE_EXTENSIONS.get(file.type);
  const path = `${bannerId}/${kind}-${crypto.randomUUID()}.${extension}`;
  const { error } = await client.storage
    .from(BANNER_IMAGE_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });
  throwQueryError(`Unable to upload ${kind} banner image`, error);
  return path;
}

async function removeBannerImages(client, paths) {
  if (!paths.length) return null;
  try {
    const { error } = await client.storage
      .from(BANNER_IMAGE_BUCKET)
      .remove(paths);
    return error?.message ?? null;
  } catch (error) {
    return error instanceof Error ? error.message : "storage request failed.";
  }
}

async function createAdminBanner(
  client,
  input,
  imageFile,
) {
  assertClient(client);
  const banner = validateBannerInput(input);
  validateBannerImage(imageFile, "Banner");
  const imageUrl = normalizePublicImageUrl(input.image_url, "Banner image URL");
  if (!imageFile && !imageUrl) {
    throw new Error("Choose a banner image or enter its public URL.");
  }
  const { data: orderRows, error: orderError } = await client
    .from("banners")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1);
  throwQueryError("Unable to determine banner ordering", orderError);

  const id = crypto.randomUUID();
  const uploadedPaths = [];
  try {
    const imagePath = imageFile
      ? await uploadBannerImage(client, id, "banner", imageFile)
      : imageUrl;
    if (imageFile) uploadedPaths.push(imagePath);

    const { data, error } = await client
      .from("banners")
      .insert({
        ...banner,
        id,
        desktop_image_path: imagePath,
        mobile_image_path: imagePath,
        sort_order: (orderRows?.[0]?.sort_order ?? -1) + 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select(BANNER_FIELDS)
      .single();
    throwQueryError("Unable to create banner", error);
    return mapBanner(client, data);
  } catch (error) {
    const cleanupError = await removeBannerImages(client, uploadedPaths);
    if (cleanupError) {
      throw new Error(`${error.message} Image cleanup failed: ${cleanupError}`, {
        cause: error,
      });
    }
    throw error;
  }
}

async function updateAdminBanner(
  client,
  bannerId,
  input,
  imageFile = null,
) {
  assertClient(client);
  const banner = validateBannerInput(input);
  validateBannerImage(imageFile, "Banner");
  const imageUrl = normalizePublicImageUrl(input.image_url, "Banner image URL");
  const { data: existing, error: existingError } = await client
    .from("banners")
    .select("id, desktop_image_path, mobile_image_path")
    .eq("id", bannerId)
    .maybeSingle();
  throwQueryError("Unable to load banner", existingError);
  if (!existing) throw new Error("Banner not found.");

  const uploadedPaths = [];
  let desktopPath = existing.desktop_image_path;
  let mobilePath = existing.mobile_image_path;
  try {
    if (imageFile) {
      desktopPath = await uploadBannerImage(
        client,
        bannerId,
        "banner",
        imageFile,
      );
      mobilePath = desktopPath;
      uploadedPaths.push(desktopPath);
    } else if (imageUrl) {
      desktopPath = imageUrl;
      mobilePath = imageUrl;
    }
    const { data, error } = await client
      .from("banners")
      .update({
        ...banner,
        desktop_image_path: desktopPath,
        mobile_image_path: mobilePath,
        updated_at: new Date().toISOString(),
      })
      .eq("id", bannerId)
      .select(BANNER_FIELDS)
      .single();
    throwQueryError("Unable to save banner", error);

    const oldPaths = imageFile || imageUrl
      ? [...new Set([existing.desktop_image_path, existing.mobile_image_path])]
          .filter((value) => value && !isExternalImageUrl(value))
      : [];
    const warning = await removeBannerImages(client, oldPaths);
    return { banner: mapBanner(client, data), warning };
  } catch (error) {
    const cleanupError = await removeBannerImages(client, uploadedPaths);
    if (cleanupError) {
      throw new Error(`${error.message} Image cleanup failed: ${cleanupError}`, {
        cause: error,
      });
    }
    throw error;
  }
}

async function setAdminBannerEnabled(client, bannerId, isActive) {
  assertClient(client);
  const { data, error } = await client
    .from("banners")
    .update({
      is_active: Boolean(isActive),
      updated_at: new Date().toISOString(),
    })
    .eq("id", bannerId)
    .select(BANNER_FIELDS)
    .single();
  throwQueryError("Unable to update banner status", error);
  if (!data) throw new Error("Banner not found.");
  return mapBanner(client, data);
}

async function reorderAdminBanners(client, bannerIds) {
  assertClient(client);
  if (!Array.isArray(bannerIds) || bannerIds.some((id) => !id)) {
    throw new Error("Choose a valid banner order.");
  }
  const { error } = await client.rpc("admin_reorder_banners", {
    banner_ids: bannerIds,
  });
  throwQueryError("Unable to reorder banners", error);
}

async function deleteAdminBanner(client, banner) {
  assertClient(client);
  const { data, error } = await client
    .from("banners")
    .delete()
    .eq("id", banner.id)
    .select("id")
    .single();
  throwQueryError("Unable to delete banner", error);
  if (!data) throw new Error("Banner not found.");
  const cleanupError = await removeBannerImages(client, [
    banner.desktop_image_path,
    banner.mobile_image_path,
  ].filter((value) => value && !isExternalImageUrl(value)));
  return cleanupError
    ? `Banner deleted, but its stored images could not be removed: ${cleanupError}`
    : null;
}

export {
  BANNER_IMAGE_BUCKET,
  BANNER_IMAGE_TYPES,
  MAX_BANNER_IMAGE_SIZE,
  createAdminBanner,
  deleteAdminBanner,
  filterAdminBanners,
  isBannerVisibleAt,
  listAdminBanners,
  normalizeDestinationUrl,
  reorderAdminBanners,
  setAdminBannerEnabled,
  updateAdminBanner,
  validateBannerImage,
  validateBannerInput,
};
