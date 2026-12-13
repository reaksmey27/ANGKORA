import { slugifyCategory } from "../utils/adminRbac.js";

const CATEGORY_IMAGE_BUCKET = "category-images";
const MAX_CATEGORY_IMAGE_SIZE = 5 * 1024 * 1024;
const CATEGORY_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const CATEGORY_IMAGE_EXTENSIONS = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"],
]);
const CATEGORY_FIELDS =
  "id, name, name_km, slug, sort_order, is_active, image_url, image_path, created_at, updated_at";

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

function validateCategoryInput(input) {
  const name = input.name?.trim();
  const nameKm = input.name_km?.trim();
  if (!name) throw new Error("Enter the category name in English.");
  if (!nameKm) throw new Error("Enter the category name in Khmer.");
  if (name.length > 80 || nameKm.length > 80) {
    throw new Error("Category names must be 80 characters or fewer.");
  }
  const slug = slugifyCategory(name);
  if (!slug) {
    throw new Error("The English category name must contain letters or numbers.");
  }
  return {
    name,
    name_km: nameKm,
    is_active: Boolean(input.is_active),
  };
}

function validateCategoryImage(file) {
  if (!file) return;
  if (!CATEGORY_IMAGE_TYPES.has(file.type)) {
    throw new Error("Use a JPEG, PNG, WebP, or AVIF category image.");
  }
  if (file.size <= 0 || file.size > MAX_CATEGORY_IMAGE_SIZE) {
    throw new Error("Category images must be larger than 0 and no larger than 5 MB.");
  }
}

function filterAdminCategories(categories, search = "") {
  const query = search.trim().toLocaleLowerCase();
  if (!query) return categories;
  return categories.filter((category) =>
    [category.name, category.name_km, category.slug]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query),
  );
}

async function listAdminCategories(client) {
  assertClient(client);
  const { data, error } = await client
    .from("catalog_categories")
    .select(CATEGORY_FIELDS)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  throwQueryError("Unable to load categories", error);
  return (data ?? []).map((category) => ({
    ...category,
    imageUrl: category.image_path
      ? client.storage
          .from(CATEGORY_IMAGE_BUCKET)
          .getPublicUrl(category.image_path).data?.publicUrl ?? null
      : category.image_url ?? null,
  }));
}

async function getUniqueCategorySlug(client, name) {
  const baseSlug = slugifyCategory(name);
  for (let suffix = 1; suffix <= 1000; suffix += 1) {
    const slug = suffix === 1 ? baseSlug : `${baseSlug}-${suffix}`;
    const { data, error } = await client
      .from("catalog_categories")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    throwQueryError("Unable to check category name", error);
    if (!data) return slug;
  }
  throw new Error("Unable to create a unique category URL.");
}

async function uploadCategoryImage(client, categoryId, file) {
  const extension = CATEGORY_IMAGE_EXTENSIONS.get(file.type);
  const path = `${categoryId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await client.storage
    .from(CATEGORY_IMAGE_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });
  throwQueryError("Unable to upload category image", error);
  return path;
}

async function removeCategoryImage(client, imagePath) {
  if (!imagePath) return null;
  try {
    const { error } = await client.storage
      .from(CATEGORY_IMAGE_BUCKET)
      .remove([imagePath]);
    return error?.message ?? null;
  } catch (error) {
    return error instanceof Error ? error.message : "storage request failed.";
  }
}

async function createAdminCategory(client, input, file = null) {
  assertClient(client);
  const category = validateCategoryInput(input);
  validateCategoryImage(file);
  const slug = await getUniqueCategorySlug(client, category.name);
  const { data: orderRows, error: orderError } = await client
    .from("catalog_categories")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1);
  throwQueryError("Unable to determine category ordering", orderError);
  const id = crypto.randomUUID();
  const { data, error } = await client
    .from("catalog_categories")
    .insert({
      ...category,
      id,
      slug,
      sort_order: (orderRows?.[0]?.sort_order ?? -1) + 1,
      image_url: null,
      image_path: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select(CATEGORY_FIELDS)
    .single();
  throwQueryError("Unable to create category", error);

  if (!file) return data;

  let uploadedPath = null;
  try {
    uploadedPath = await uploadCategoryImage(client, id, file);
    const { data: updatedCategory, error: updateError } = await client
      .from("catalog_categories")
      .update({
        image_path: uploadedPath,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select(CATEGORY_FIELDS)
      .single();
    throwQueryError("Unable to save category image", updateError);
    return updatedCategory;
  } catch (error) {
    const { error: rollbackError } = await client
      .from("catalog_categories")
      .delete()
      .eq("id", id);
    const cleanupError = await removeCategoryImage(client, uploadedPath);
    const cleanupIssues = [
      rollbackError && `Category rollback failed: ${rollbackError.message}`,
      cleanupError && `Image cleanup failed: ${cleanupError}`,
    ].filter(Boolean);
    if (cleanupIssues.length) {
      throw new Error(`${error.message} ${cleanupIssues.join(" ")}`, {
        cause: error,
      });
    }
    throw error;
  }
}

async function updateAdminCategory(
  client,
  categoryId,
  input,
  file = null,
  removeImage = false,
) {
  assertClient(client);
  const category = validateCategoryInput(input);
  validateCategoryImage(file);
  const { data: existing, error: existingError } = await client
    .from("catalog_categories")
    .select("id, image_url, image_path")
    .eq("id", categoryId)
    .maybeSingle();
  throwQueryError("Unable to load category", existingError);
  if (!existing) throw new Error("Category not found.");

  let uploadedPath = null;
  if (file) uploadedPath = await uploadCategoryImage(client, categoryId, file);
  const nextImagePath = uploadedPath ?? (removeImage ? null : existing.image_path);
  const nextImageUrl =
    uploadedPath || removeImage ? null : existing.image_url ?? null;
  const { data, error } = await client
    .from("catalog_categories")
    .update({
      ...category,
      image_url: nextImageUrl,
      image_path: nextImagePath,
      updated_at: new Date().toISOString(),
    })
    .eq("id", categoryId)
    .select(CATEGORY_FIELDS)
    .single();

  if (error) {
    const cleanupError = await removeCategoryImage(client, uploadedPath);
    throw new Error(
      cleanupError
        ? `Unable to save category: ${error.message}. Image cleanup failed: ${cleanupError}`
        : `Unable to save category: ${error.message}`,
      { cause: error },
    );
  }

  const previousImagePath =
    existing.image_path && (uploadedPath || removeImage)
      ? existing.image_path
      : null;
  const warning = await removeCategoryImage(client, previousImagePath);
  return { category: data, warning };
}

async function setAdminCategoryEnabled(client, categoryId, isActive) {
  assertClient(client);
  const { data, error } = await client
    .from("catalog_categories")
    .update({
      is_active: Boolean(isActive),
      updated_at: new Date().toISOString(),
    })
    .eq("id", categoryId)
    .select(CATEGORY_FIELDS)
    .single();
  throwQueryError("Unable to update category status", error);
  if (!data) throw new Error("Category not found.");
  return data;
}

async function reorderAdminCategories(client, categoryIds) {
  assertClient(client);
  if (!Array.isArray(categoryIds) || categoryIds.some((id) => !id)) {
    throw new Error("Choose a valid category order.");
  }
  const { error } = await client.rpc("admin_reorder_catalog_categories", {
    category_ids: categoryIds,
  });
  throwQueryError("Unable to reorder categories", error);
}

async function deleteAdminCategory(client, category) {
  assertClient(client);
  const { count, error: productsError } = await client
    .from("catalog_items")
    .select("id", { count: "exact", head: true })
    .eq("category_slug", category.slug);
  throwQueryError("Unable to check products in this category", productsError);
  if (count == null) {
    throw new Error("Unable to verify whether this category contains products.");
  }
  if (count > 0) {
    throw new Error(
      `Cannot delete this category because ${count} product${count === 1 ? "" : "s"} use it. Reassign or remove those products first.`,
    );
  }

  const { data, error } = await client
    .from("catalog_categories")
    .delete()
    .eq("id", category.id)
    .select("id")
    .single();
  throwQueryError("Unable to delete category", error);
  if (!data) throw new Error("Category not found.");
  const warning = await removeCategoryImage(client, category.image_path);
  return warning
    ? `Category deleted, but its stored image could not be removed: ${warning}`
    : null;
}

export {
  CATEGORY_IMAGE_BUCKET,
  CATEGORY_IMAGE_TYPES,
  MAX_CATEGORY_IMAGE_SIZE,
  createAdminCategory,
  deleteAdminCategory,
  filterAdminCategories,
  listAdminCategories,
  reorderAdminCategories,
  setAdminCategoryEnabled,
  updateAdminCategory,
  validateCategoryImage,
  validateCategoryInput,
};
