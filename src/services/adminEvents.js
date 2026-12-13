import {
  EVENT_TEMPLATES,
  normalizeEventTheme,
} from "../utils/eventThemes.js";

const EVENT_IMAGE_BUCKET = "event-images";
const MAX_EVENT_IMAGE_SIZE = 10 * 1024 * 1024;
const EVENT_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const EVENT_IMAGE_EXTENSIONS = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"],
]);
const EVENT_FIELDS =
  "id, template_key, name, name_km, description, description_km, banner_image_path, selected_product_ids, theme_settings, is_active, starts_at, ends_at, created_at, updated_at";
const EVENT_TEMPLATE_KEYS = new Set(EVENT_TEMPLATES.map(({ key }) => key));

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

function normalizeScheduleDate(value, label) {
  if (!value) throw new Error(`Choose an event ${label} date and time.`);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Enter a valid event ${label} date and time.`);
  }
  return date.toISOString();
}

function validateEventInput(input) {
  const name = input.name?.trim();
  const nameKm = input.name_km?.trim();
  const description = input.description?.trim() ?? "";
  const descriptionKm = input.description_km?.trim() ?? "";
  if (!name) throw new Error("Enter the event name in English.");
  if (!nameKm) throw new Error("Enter the event name in Khmer.");
  if (name.length > 120 || nameKm.length > 120) {
    throw new Error("Event names must be 120 characters or fewer.");
  }
  if (description.length > 1000 || descriptionKm.length > 1000) {
    throw new Error("Event descriptions must be 1000 characters or fewer.");
  }
  const startsAt = normalizeScheduleDate(input.starts_at, "start");
  const endsAt = normalizeScheduleDate(input.ends_at, "end");
  if (new Date(endsAt) <= new Date(startsAt)) {
    throw new Error("The event end time must be later than its start time.");
  }
  const selectedProductIds = Array.isArray(input.selected_product_ids)
    ? [...new Set(input.selected_product_ids.filter((id) => typeof id === "string" && id))]
    : [];
  if (selectedProductIds.length > 100) {
    throw new Error("Select no more than 100 featured products for an event.");
  }
  return {
    template_key: EVENT_TEMPLATE_KEYS.has(input.template_key)
      ? input.template_key
      : "custom",
    name,
    name_km: nameKm,
    description,
    description_km: descriptionKm,
    selected_product_ids: selectedProductIds,
    theme_settings: normalizeEventTheme(input.theme_settings),
    is_active: Boolean(input.is_active),
    starts_at: startsAt,
    ends_at: endsAt,
  };
}

function validateEventImage(file) {
  if (!file) return;
  if (!EVENT_IMAGE_TYPES.has(file.type)) {
    throw new Error("Use a JPEG, PNG, WebP, or AVIF event banner.");
  }
  if (file.size <= 0 || file.size > MAX_EVENT_IMAGE_SIZE) {
    throw new Error("Event banners must be larger than 0 and no larger than 10 MB.");
  }
}

function mapEvent(client, event) {
  return {
    ...event,
    bannerImageUrl: event.banner_image_path
      ? client.storage
          .from(EVENT_IMAGE_BUCKET)
          .getPublicUrl(event.banner_image_path).data?.publicUrl ?? null
      : null,
  };
}

function filterAdminEvents(events, search = "") {
  const query = search.trim().toLocaleLowerCase();
  if (!query) return events;
  return events.filter((event) =>
    [
      event.name,
      event.name_km,
      event.description,
      event.description_km,
      event.template_key,
    ]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query),
  );
}

function getEventStatus(event, now = new Date()) {
  const nowMs = new Date(now).getTime();
  if (new Date(event.ends_at).getTime() <= nowMs) return "Expired";
  if (!event.is_active) return "Disabled";
  if (new Date(event.starts_at).getTime() > nowMs) return "Scheduled";
  return "Live";
}

async function expireAdminEvents(client) {
  const { error } = await client.rpc("expire_scheduled_events");
  throwQueryError("Unable to expire scheduled events", error);
}

async function listAdminEvents(client) {
  assertClient(client);
  await expireAdminEvents(client);
  const { data, error } = await client
    .from("events")
    .select(EVENT_FIELDS)
    .order("starts_at", { ascending: false });
  throwQueryError("Unable to load events", error);
  return (data ?? []).map((event) => mapEvent(client, event));
}

async function listEventProducts(client) {
  assertClient(client);
  const { data, error } = await client
    .from("catalog_items")
    .select("id, name")
    .eq("is_published", true)
    .order("name", { ascending: true });
  throwQueryError("Unable to load published products", error);
  return data ?? [];
}

async function ensureNoEventConflict(client, startsAt, endsAt, excludeId = null) {
  let query = client
    .from("events")
    .select("id, name, starts_at, ends_at")
    .eq("is_active", true)
    .lt("starts_at", endsAt)
    .gt("ends_at", startsAt);
  if (excludeId) query = query.neq("id", excludeId);
  const { data, error } = await query;
  throwQueryError("Unable to check the event schedule", error);
  const conflict = data?.[0];
  if (conflict) {
    throw new Error(
      `This event overlaps with “${conflict.name}”. Deactivate it or change the schedule to avoid conflicting active events.`,
    );
  }
}

async function uploadEventImage(client, eventId, file) {
  const extension = EVENT_IMAGE_EXTENSIONS.get(file.type);
  const path = `${eventId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await client.storage
    .from(EVENT_IMAGE_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });
  throwQueryError("Unable to upload event banner", error);
  return path;
}

async function removeEventImages(client, paths) {
  const uniquePaths = [...new Set(paths.filter(Boolean))];
  if (!uniquePaths.length) return null;
  try {
    const { error } = await client.storage
      .from(EVENT_IMAGE_BUCKET)
      .remove(uniquePaths);
    return error?.message ?? null;
  } catch (error) {
    return error instanceof Error ? error.message : "storage request failed.";
  }
}

async function removeUnusedEventImages(client, paths) {
  const unusedPaths = [];
  for (const path of new Set(paths.filter(Boolean))) {
    const { count, error } = await client
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("banner_image_path", path);
    if (error) {
      return `Unable to verify whether an event still uses its banner: ${error.message || "database request failed."}`;
    }
    if (count == null) {
      return "Unable to verify whether an event still uses its banner.";
    }
    if (count === 0) unusedPaths.push(path);
  }
  return removeEventImages(client, unusedPaths);
}

function throwEventWriteError(label, error) {
  if (error?.code === "23P01") {
    throw new Error(
      "This event conflicts with another active event. Change its dates or deactivate the other event.",
      { cause: error },
    );
  }
  throwQueryError(label, error);
}

async function createAdminEvent(client, input, imageFile = null) {
  assertClient(client);
  const event = validateEventInput(input);
  validateEventImage(imageFile);
  await expireAdminEvents(client);
  if (event.is_active) {
    await ensureNoEventConflict(
      client,
      event.starts_at,
      event.ends_at,
    );
  }

  const id = crypto.randomUUID();
  let uploadedPath = null;
  let createdEvent;
  try {
    if (imageFile) uploadedPath = await uploadEventImage(client, id, imageFile);
    const now = new Date().toISOString();
    const { data, error } = await client
      .from("events")
      .insert({
        ...event,
        id,
        banner_image_path: uploadedPath,
        created_at: now,
        updated_at: now,
      })
      .select(EVENT_FIELDS)
      .single();
    throwEventWriteError("Unable to create event", error);
    createdEvent = data;
  } catch (error) {
    const cleanupError = await removeEventImages(client, [uploadedPath]);
    if (cleanupError) {
      throw new Error(`${error.message} Image cleanup failed: ${cleanupError}`, {
        cause: error,
      });
    }
    throw error;
  }
  return mapEvent(client, createdEvent);
}

async function updateAdminEvent(
  client,
  eventId,
  input,
  imageFile = null,
) {
  assertClient(client);
  const event = validateEventInput(input);
  validateEventImage(imageFile);
  await expireAdminEvents(client);
  const { data: existing, error: existingError } = await client
    .from("events")
    .select("id, banner_image_path")
    .eq("id", eventId)
    .maybeSingle();
  throwQueryError("Unable to load event", existingError);
  if (!existing) throw new Error("Event not found.");
  if (event.is_active) {
    await ensureNoEventConflict(
      client,
      event.starts_at,
      event.ends_at,
      eventId,
    );
  }

  let uploadedPath = null;
  let updatedData;
  try {
    if (imageFile) uploadedPath = await uploadEventImage(client, eventId, imageFile);
    const { data, error } = await client
      .from("events")
      .update({
        ...event,
        banner_image_path: uploadedPath ?? existing.banner_image_path,
        updated_at: new Date().toISOString(),
      })
      .eq("id", eventId)
      .select(EVENT_FIELDS)
      .single();
    throwEventWriteError("Unable to save event", error);
    updatedData = data;
  } catch (error) {
    const cleanupError = await removeEventImages(client, [uploadedPath]);
    if (cleanupError) {
      throw new Error(`${error.message} Image cleanup failed: ${cleanupError}`, {
        cause: error,
      });
    }
    throw error;
  }
  const warning = uploadedPath
    ? await removeUnusedEventImages(client, [existing.banner_image_path])
    : null;
  return { event: mapEvent(client, updatedData), warning };
}

async function setAdminEventEnabled(client, eventId, isActive) {
  assertClient(client);
  await expireAdminEvents(client);
  const { data: existing, error: existingError } = await client
    .from("events")
    .select("id, name, starts_at, ends_at")
    .eq("id", eventId)
    .maybeSingle();
  throwQueryError("Unable to load event", existingError);
  if (!existing) throw new Error("Event not found.");
  if (isActive) {
    await ensureNoEventConflict(
      client,
      existing.starts_at,
      existing.ends_at,
      eventId,
    );
  }
  const { data, error } = await client.rpc("admin_set_event_enabled", {
    p_event_id: eventId,
    p_is_active: Boolean(isActive),
  });
  throwEventWriteError("Unable to update event status", error);
  const eventRow = Array.isArray(data) ? data[0] : data;
  if (!eventRow) throw new Error("Event not found.");
  return mapEvent(client, eventRow);
}

async function activateAdminEventNow(client, eventId) {
  assertClient(client);
  await expireAdminEvents(client);
  const { data, error } = await client.rpc("admin_activate_event_now", {
    p_event_id: eventId,
  });
  throwEventWriteError("Unable to activate event now", error);
  const eventRow = Array.isArray(data) ? data[0] : data;
  if (!eventRow) throw new Error("Event not found.");
  return mapEvent(client, eventRow);
}

async function duplicateAdminEvent(client, event) {
  assertClient(client);
  const now = new Date().toISOString();
  const duplicate = {
    template_key: event.template_key,
    name: `${event.name} (copy)`.slice(0, 120),
    name_km: `${event.name_km} (ចម្លង)`.slice(0, 120),
    description: event.description ?? "",
    description_km: event.description_km ?? "",
    banner_image_path: event.banner_image_path ?? null,
    selected_product_ids: event.selected_product_ids ?? [],
    theme_settings: normalizeEventTheme(event.theme_settings),
    is_active: false,
    starts_at: event.starts_at,
    ends_at: event.ends_at,
    created_at: now,
    updated_at: now,
  };
  const { data, error } = await client
    .from("events")
    .insert(duplicate)
    .select(EVENT_FIELDS)
    .single();
  throwQueryError("Unable to duplicate event", error);
  return mapEvent(client, data);
}

async function deleteAdminEvent(client, event) {
  assertClient(client);
  const { data, error } = await client
    .from("events")
    .delete()
    .eq("id", event.id)
    .select("id")
    .single();
  throwQueryError("Unable to delete event", error);
  if (!data) throw new Error("Event not found.");
  const cleanupError = await removeUnusedEventImages(client, [
    event.banner_image_path,
  ]);
  return cleanupError
    ? `Event deleted, but its stored banner could not be removed: ${cleanupError}`
    : null;
}

export {
  EVENT_FIELDS,
  EVENT_IMAGE_BUCKET,
  EVENT_IMAGE_TYPES,
  MAX_EVENT_IMAGE_SIZE,
  activateAdminEventNow,
  createAdminEvent,
  deleteAdminEvent,
  duplicateAdminEvent,
  filterAdminEvents,
  getEventStatus,
  listAdminEvents,
  listEventProducts,
  setAdminEventEnabled,
  updateAdminEvent,
  validateEventImage,
  validateEventInput,
};
