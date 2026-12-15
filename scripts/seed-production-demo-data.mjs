import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env" });
dotenv.config({ path: ".env.local", override: true });

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const input = JSON.parse(
  await readFile(path.join(root, "supabase/seed/demo-marketplace-data.json"), "utf8"),
);
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const secretKey =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !secretKey) {
  throw new Error(
    "Set SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SECRET_KEY in .env.local. SUPABASE_SERVICE_ROLE_KEY is also accepted for legacy projects. Never use a secret key in a VITE_ variable.",
  );
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const timestamp = new Date().toISOString();

function fail(label, error) {
  if (error) throw new Error(`${label}: ${error.message}`);
}

async function upload(bucket, storagePath, filePath) {
  const bytes = await readFile(path.join(root, filePath));
  const { error } = await supabase.storage.from(bucket).upload(storagePath, bytes, {
    contentType: "image/jpeg",
    cacheControl: "3600",
    upsert: true,
  });
  fail(`Unable to upload ${storagePath}`, error);
}

const products = input.products.map(({ image, ...product }) => ({
  ...product,
  image_url: image ? product.image_url ?? null : null,
  created_at: timestamp,
  updated_at: timestamp,
}));

for (const category of input.categories ?? []) {
  const { image, ...categoryRow } = category;
  const { data: existingCategory, error: existingCategoryError } = await supabase
    .from("catalog_categories")
    .select("image_path")
    .eq("id", category.id)
    .maybeSingle();
  fail(`Unable to check ${category.name} category image`, existingCategoryError);
  const imagePath = image ? `demo-seed/${category.id}/category.jpg` : null;
  if (image) await upload("category-images", imagePath, image);
  const { error } = await supabase.from("catalog_categories").upsert(
    {
      ...categoryRow,
      image_url: null,
      image_path: image ? imagePath : null,
      created_at: timestamp,
      updated_at: timestamp,
    },
    { onConflict: "id" },
  );
  fail(`Unable to insert ${category.name} category`, error);
  if (
    existingCategory?.image_path &&
    existingCategory.image_path !== imagePath &&
    existingCategory.image_path.startsWith(`demo-seed/${category.id}/`)
  ) {
    const { error: cleanupError } = await supabase.storage
      .from("category-images")
      .remove([existingCategory.image_path]);
    fail(`Unable to remove ${category.name} category image`, cleanupError);
  }
}

const { error: productError } = await supabase
  .from("catalog_items")
  .upsert(products, { onConflict: "id" });
fail("Unable to insert demo products", productError);

const seededCategoryIds = new Set(
  (input.categories ?? []).map((category) => category.id),
);
const { data: existingDemoCategories, error: categoryListError } = await supabase
  .from("catalog_categories")
  .select("id, slug, image_path")
  .like("id", "seed-demo-category-%");
fail("Unable to check old demo categories", categoryListError);
for (const category of existingDemoCategories ?? []) {
  if (seededCategoryIds.has(category.id)) continue;
  const { count, error: productCountError } = await supabase
    .from("catalog_items")
    .select("id", { count: "exact", head: true })
    .eq("category_slug", category.slug);
  fail(`Unable to check products in ${category.name ?? category.slug}`, productCountError);
  if (count > 0) continue;
  const { error: deleteCategoryError } = await supabase
    .from("catalog_categories")
    .delete()
    .eq("id", category.id);
  fail(`Unable to remove old demo category ${category.slug}`, deleteCategoryError);
  if (category.image_path?.startsWith(`demo-seed/${category.id}/`)) {
    const { error: cleanupError } = await supabase.storage
      .from("category-images")
      .remove([category.image_path]);
    fail(`Unable to remove old demo category image ${category.slug}`, cleanupError);
  }
}

for (const { id, name, image } of input.products) {
  if (!image) {
    const { data: existingImages, error: imageQueryError } = await supabase
      .from("product_images")
      .select("storage_path")
      .eq("product_id", id);
    fail(`Unable to check images for ${id}`, imageQueryError);
    const seededPaths = (existingImages ?? [])
      .map((row) => row.storage_path)
      .filter((storagePath) => storagePath.startsWith(`demo-seed/${id}/`));
    if (seededPaths.length) {
      const { error: unlinkError } = await supabase
        .from("product_images")
        .delete()
        .eq("product_id", id)
        .in("storage_path", seededPaths);
      fail(`Unable to unlink demo images for ${id}`, unlinkError);
      const { error: storageError } = await supabase
        .storage
        .from("product-images")
        .remove(seededPaths);
      fail(`Unable to remove demo images for ${id}`, storageError);
    }
    continue;
  }
  const storagePath = `demo-seed/${id}/product.jpg`;
  await upload("product-images", storagePath, image);
  const { error } = await supabase.from("product_images").upsert(
    {
      product_id: id,
      storage_path: storagePath,
      alt_text: name,
      sort_order: 0,
    },
    { onConflict: "storage_path" },
  );
  fail(`Unable to link image for ${id}`, error);
}

for (const [index, banner] of input.banners.entries()) {
  const desktopPath = `demo-seed/${banner.id}/desktop.jpg`;
  const mobilePath = `demo-seed/${banner.id}/mobile.jpg`;
  await upload("banner-images", desktopPath, banner.desktop_image);
  await upload("banner-images", mobilePath, banner.mobile_image);
  const { error } = await supabase.from("banners").upsert(
    {
      id: banner.id,
      title: banner.title,
      title_km: banner.title_km,
      description: banner.description,
      destination_url: banner.destination_url,
      desktop_image_path: desktopPath,
      mobile_image_path: mobilePath,
      is_active: false,
      sort_order: index + 1,
      starts_at: null,
      ends_at: null,
      created_at: timestamp,
      updated_at: timestamp,
    },
    { onConflict: "id" },
  );
  fail(`Unable to insert ${banner.title}`, error);
}

console.log(
  `Inserted ${input.categories?.length ?? 0} demo categories, ${input.products.length} unpublished demo products, and ${input.banners.length} inactive demo banners.`,
);
