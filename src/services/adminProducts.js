import { normalizePublicImageUrl } from "../utils/publicImageUrl.js";

const PRODUCT_IMAGE_BUCKET = "product-images";
const PRODUCT_IMAGE_URL_TTL_SECONDS = 60 * 60;
const MAX_PRODUCT_IMAGES = 8;
const MAX_PRODUCT_IMAGE_SIZE = 5 * 1024 * 1024;
const PRODUCT_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const PRODUCT_FIELDS = [
  "id",
  "sku",
  "name",
  "subtitle",
  "brand",
  "volume",
  "category_slug",
  "description",
  "key_ingredients",
  "image_url",
  "illustration_key",
  "price_usd",
  "original_price_usd",
  "discount_percent",
  "featured",
  "is_published",
  "sort_order",
  "created_at",
  "updated_at",
  "seller_name",
  "seller_contact",
].join(", ");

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

async function removeStoredProductImages(client, paths) {
  if (!paths.length) return null;
  try {
    const { error } = await client.storage
      .from(PRODUCT_IMAGE_BUCKET)
      .remove(paths);
    return error?.message ?? null;
  } catch (error) {
    return error instanceof Error ? error.message : "storage request failed.";
  }
}

function validateProductInput(product) {
  const name = product.name?.trim();
  const description = product.description?.trim();
  const rawPrice =
    product.price_usd == null ? "" : String(product.price_usd).trim();
  const price = Number(product.price_usd);
  if (!name) throw new Error("Product name is required.");
  if (!description) throw new Error("Product description is required.");
  if (!rawPrice || !Number.isFinite(price) || price < 0) {
    throw new Error("Enter a valid product price.");
  }
  if (
    product.original_price_usd != null &&
    (!Number.isFinite(Number(product.original_price_usd)) ||
      Number(product.original_price_usd) < price)
  ) {
    throw new Error("Original price must be greater than or equal to the price.");
  }
  if (
    product.discount_percent != null &&
    (!Number.isInteger(Number(product.discount_percent)) ||
      Number(product.discount_percent) < 0 ||
      Number(product.discount_percent) > 99)
  ) {
    throw new Error("Discount must be a whole number from 0 to 99.");
  }
  const imageUrl = normalizePublicImageUrl(
    product.image_url,
    "Product image URL",
  );
  return {
    sku: product.sku?.trim() || null,
    name,
    subtitle: product.subtitle?.trim() ?? "",
    brand: product.brand?.trim() || null,
    volume: product.volume?.trim() || null,
    category_slug: product.category_slug || null,
    description,
    key_ingredients: Array.isArray(product.key_ingredients)
      ? product.key_ingredients
      : [],
    image_url: imageUrl,
    illustration_key: product.illustration_key || null,
    price_usd: price,
    original_price_usd:
      product.original_price_usd == null
        ? null
        : Number(product.original_price_usd),
    discount_percent:
      product.discount_percent == null
        ? null
        : Number(product.discount_percent),
    featured: Boolean(product.featured),
    is_published: Boolean(product.is_published),
    seller_name: product.seller_name?.trim() ?? "",
    seller_contact: product.seller_contact?.trim() ?? "",
  };
}

function validateProductImages(files, existingCount = 0) {
  if (existingCount + files.length > MAX_PRODUCT_IMAGES) {
    throw new Error(`A product can have up to ${MAX_PRODUCT_IMAGES} images.`);
  }
  for (const file of files) {
    if (!PRODUCT_IMAGE_TYPES.has(file.type)) {
      throw new Error(`${file.name}: use JPEG, PNG, WebP, or AVIF images.`);
    }
    if (file.size > MAX_PRODUCT_IMAGE_SIZE) {
      throw new Error(`${file.name}: image size must be 5 MB or less.`);
    }
  }
}

function slugFileName(fileName) {
  const cleaned = fileName
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(-80);
  return cleaned || "image";
}

async function getSignedProductImages(client, imageRows) {
  return Promise.all(
    imageRows.map(async (image) => {
      const { data, error } = await client.storage
        .from(PRODUCT_IMAGE_BUCKET)
        .createSignedUrl(image.storage_path, PRODUCT_IMAGE_URL_TTL_SECONDS);
      throwQueryError(`Unable to load image ${image.storage_path}`, error);
      if (!data?.signedUrl) {
        throw new Error(
          `Unable to create a signed URL for ${image.storage_path}.`,
        );
      }
      return {
        id: image.id,
        product_id: image.product_id,
        storage_path: image.storage_path,
        alt_text: image.alt_text,
        sort_order: image.sort_order,
        url: data.signedUrl,
      };
    }),
  );
}

async function fetchImagesByProduct(client, productIds) {
  if (!productIds.length) return new Map();
  const { data, error } = await client
    .from("product_images")
    .select("id, product_id, storage_path, alt_text, sort_order")
    .in("product_id", productIds)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  throwQueryError("Unable to load product images", error);

  const signedImages = await getSignedProductImages(client, data ?? []);
  const imagesByProduct = new Map(productIds.map((id) => [id, []]));
  for (const image of signedImages) {
    imagesByProduct.get(image.product_id)?.push(image);
  }
  return imagesByProduct;
}

async function listAdminProducts(
  client,
  { search = "", category = "all", status = "all", sort = "newest", page = 1, pageSize = 12 } = {},
) {
  assertClient(client);
  const sortOptions = {
    newest: ["created_at", false],
    oldest: ["created_at", true],
    nameAsc: ["name", true],
    nameDesc: ["name", false],
    priceAsc: ["price_usd", true],
    priceDesc: ["price_usd", false],
  };
  const [sortColumn, ascending] = sortOptions[sort] ?? sortOptions.newest;
  const start = (page - 1) * pageSize;
  let query = client.from("catalog_items").select(PRODUCT_FIELDS, {
    count: "exact",
  });
  const trimmedSearch = search.trim();
  if (trimmedSearch) query = query.ilike("name", `%${trimmedSearch}%`);
  if (category === "uncategorized") {
    query = query.is("category_slug", null);
  } else if (category !== "all") {
    query = query.eq("category_slug", category);
  }
  if (status === "published") query = query.eq("is_published", true);
  if (status === "draft") query = query.eq("is_published", false);

  const { data, count, error } = await query
    .order(sortColumn, { ascending })
    .order("id", { ascending: true })
    .range(start, start + pageSize - 1);
  throwQueryError("Unable to load products", error);

  const products = data ?? [];
  const imagesByProduct = await fetchImagesByProduct(
    client,
    products.map((product) => product.id),
  );
  return {
    products: products.map((product) => ({
      ...product,
      price_usd: product.price_usd == null ? null : Number(product.price_usd),
      original_price_usd:
        product.original_price_usd == null
          ? null
          : Number(product.original_price_usd),
      images: imagesByProduct.get(product.id) ?? [],
    })),
    total: count ?? 0,
    page,
    pageSize,
  };
}

async function listProductCategories(client) {
  assertClient(client);
  const { data, error } = await client
    .from("catalog_categories")
    .select("id, name, slug, is_active, sort_order")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  throwQueryError("Unable to load product categories", error);
  return data ?? [];
}

async function uploadProductImages(client, productId, files, productName, startOrder = 0) {
  validateProductImages(files);
  if (files.length === 0) return [];

  const uploadedPaths = [];
  try {
    for (const file of files) {
      const path = `${productId}/${crypto.randomUUID()}-${slugFileName(file.name)}`;
      const { error } = await client.storage
        .from(PRODUCT_IMAGE_BUCKET)
        .upload(path, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });
      throwQueryError(`Unable to upload ${file.name}`, error);
      uploadedPaths.push(path);
    }

    const records = uploadedPaths.map((storage_path, index) => ({
      product_id: productId,
      storage_path,
      alt_text: productName,
      sort_order: startOrder + index,
    }));
    const { data, error } = await client
      .from("product_images")
      .insert(records)
      .select("id, product_id, storage_path, alt_text, sort_order");
    if (error) throw error;
    if (!data || data.length !== records.length) {
      throw new Error("Supabase did not confirm all product image records.");
    }
    return data;
  } catch (uploadError) {
    const cleanupError = await removeStoredProductImages(
      client,
      uploadedPaths,
    );
    if (cleanupError) {
      throw new Error(
        `${uploadError.message} Image cleanup also failed: ${cleanupError}`,
        { cause: uploadError },
      );
    }
    throw uploadError;
  }
}

async function removeProductImages(client, productId, imageIds) {
  if (!imageIds.length) return null;
  const { data: images, error: readError } = await client
    .from("product_images")
    .select("id, storage_path")
    .eq("product_id", productId)
    .in("id", imageIds);
  throwQueryError("Unable to verify images for removal", readError);
  if (!images?.length) return null;

  const { error: deleteError } = await client
    .from("product_images")
    .delete()
    .eq("product_id", productId)
    .in("id", images.map(({ id }) => id));
  throwQueryError("Unable to remove product image records", deleteError);

  const storageError = await removeStoredProductImages(
    client,
    images.map(({ storage_path }) => storage_path),
  );
  if (storageError) {
    return `Image records were removed, but storage cleanup failed: ${storageError}`;
  }
  return null;
}

async function createAdminProduct(client, input, files = []) {
  assertClient(client);
  const product = validateProductInput(input);
  validateProductImages(files);
  const { data: orderRows, error: orderError } = await client
    .from("catalog_items")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1);
  throwQueryError("Unable to determine product ordering", orderError);
  const sortOrder = (orderRows?.[0]?.sort_order ?? -1) + 1;
  const productId = crypto.randomUUID();
  const shouldPublish = product.is_published;
  const insertData = {
    ...product,
    id: productId,
    is_published: false,
    image_url: files.length ? null : product.image_url,
    sort_order: sortOrder,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  const { error: insertError } = await client
    .from("catalog_items")
    .insert(insertData)
    .select("id")
    .single();
  throwQueryError("Unable to create product", insertError);

  let uploadedPaths = [];
  try {
    const imageRows = await uploadProductImages(
      client,
      productId,
      files,
      product.name,
    );
    uploadedPaths = imageRows.map(({ storage_path }) => storage_path);
    if (shouldPublish) {
      const { error: publishError } = await client
        .from("catalog_items")
        .update({ is_published: true, updated_at: new Date().toISOString() })
        .eq("id", productId)
        .select("id")
        .single();
      throwQueryError("Unable to publish product", publishError);
    }
    return productId;
  } catch (error) {
    const { error: rollbackError } = await client
      .from("catalog_items")
      .delete()
      .eq("id", productId)
      .select("id")
      .single();
    if (rollbackError) {
      throw new Error(
        `${error.message} Product rollback failed: ${rollbackError.message}`,
        { cause: error },
      );
    }
    const cleanupError = await removeStoredProductImages(
      client,
      uploadedPaths,
    );
    if (cleanupError) {
      throw new Error(
        `${error.message} Image cleanup failed: ${cleanupError}`,
        { cause: error },
      );
    }
    throw error;
  }
}

async function updateAdminProduct(
  client,
  productId,
  input,
  files = [],
  removedImageIds = [],
) {
  assertClient(client);
  const product = validateProductInput(input);
  const existingResult = await client
    .from("product_images")
    .select("id, sort_order")
    .eq("product_id", productId)
    .order("sort_order", { ascending: false });
  throwQueryError("Unable to determine image ordering", existingResult.error);
  const removedIds = new Set(removedImageIds);
  const remainingImageCount = (existingResult.data ?? []).filter(
    ({ id }) => !removedIds.has(id),
  ).length;
  validateProductImages(files, remainingImageCount);
  const startOrder = (existingResult.data?.[0]?.sort_order ?? -1) + 1;
  const newImages = await uploadProductImages(
    client,
    productId,
    files,
    product.name,
    startOrder,
  );

  const { error: updateError } = await client
    .from("catalog_items")
    .update({
      ...product,
      image_url: files.length ? null : product.image_url,
      updated_at: new Date().toISOString(),
    })
    .eq("id", productId)
    .select("id")
    .single();
  if (updateError) {
    const cleanupWarning = await removeProductImages(
      client,
      productId,
      newImages.map(({ id }) => id),
    );
    throw new Error(
      cleanupWarning
        ? `Unable to save product: ${updateError.message}. ${cleanupWarning}`
        : `Unable to save product: ${updateError.message}`,
      { cause: updateError },
    );
  }

  const imageWarning = await removeProductImages(
    client,
    productId,
    removedImageIds,
  );
  return { warning: imageWarning };
}

async function setAdminProductPublished(client, productId, isPublished) {
  assertClient(client);
  const { data, error } = await client
    .from("catalog_items")
    .update({
      is_published: isPublished,
      updated_at: new Date().toISOString(),
    })
    .eq("id", productId)
    .select("id")
    .single();
  throwQueryError(
    isPublished ? "Unable to publish product" : "Unable to unpublish product",
    error,
  );
  if (!data) throw new Error("Product not found.");
}

async function deleteAdminProduct(client, productId) {
  assertClient(client);
  const { data: images, error: readError } = await client
    .from("product_images")
    .select("storage_path")
    .eq("product_id", productId);
  throwQueryError("Unable to load product images before deletion", readError);

  const { data: deletedProduct, error: deleteError } = await client
    .from("catalog_items")
    .delete()
    .eq("id", productId)
    .select("id")
    .maybeSingle();
  throwQueryError("Unable to delete product", deleteError);
  if (!deletedProduct) throw new Error("Product not found.");

  const paths = (images ?? []).map(({ storage_path }) => storage_path);
  const cleanupError = await removeStoredProductImages(client, paths);
  if (cleanupError) {
    return `Product deleted, but image cleanup failed: ${cleanupError}`;
  }
  return null;
}

export {
  createAdminProduct,
  deleteAdminProduct,
  listAdminProducts,
  listProductCategories,
  MAX_PRODUCT_IMAGES,
  MAX_PRODUCT_IMAGE_SIZE,
  PRODUCT_IMAGE_BUCKET,
  PRODUCT_IMAGE_TYPES,
  setAdminProductPublished,
  updateAdminProduct,
  validateProductImages,
  validateProductInput,
};
