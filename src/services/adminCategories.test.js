import assert from "node:assert/strict";
import test from "node:test";
import {
  createAdminCategory,
  deleteAdminCategory,
  filterAdminCategories,
  listAdminCategories,
  MAX_CATEGORY_IMAGE_SIZE,
  CATEGORY_IMAGE_TYPES,
  reorderAdminCategories,
  setAdminCategoryEnabled,
  updateAdminCategory,
  validateCategoryImage,
  validateCategoryInput,
} from "./adminCategories.js";

function createSupabaseMock(initialCategories = [], productCount = 0) {
  const categories = initialCategories.map((category) => ({ ...category }));
  const queries = [];
  const storageCalls = [];
  const rpcCalls = [];

  function execute(query) {
    queries.push({ ...query, filters: [...query.filters] });
    if (query.table === "catalog_items") {
      return { data: null, count: productCount, error: null };
    }
    if (query.operation === "insert") {
      const inserted = { ...query.payload };
      categories.push(inserted);
      return { data: inserted, error: null };
    }
    const id = query.filters.find(([column]) => column === "id")?.[1];
    const slug = query.filters.find(([column]) => column === "slug")?.[1];
    if (query.operation === "update") {
      const existing = categories.find((category) => category.id === id);
      if (!existing) return { data: null, error: null };
      Object.assign(existing, query.payload);
      return { data: { ...existing }, error: null };
    }
    if (query.operation === "delete") {
      const index = categories.findIndex((category) => category.id === id);
      if (index < 0) return { data: null, error: null };
      const [deleted] = categories.splice(index, 1);
      return { data: { id: deleted.id }, error: null };
    }
    if (slug) {
      const existing = categories.find((category) => category.slug === slug);
      return { data: existing ? { id: existing.id } : null, error: null };
    }
    if (id) {
      const existing = categories.find((category) => category.id === id);
      return { data: existing ? { ...existing } : null, error: null };
    }
    const sorted = [...categories].sort(
      (left, right) => (right.sort_order ?? 0) - (left.sort_order ?? 0),
    );
    if (query.limit) {
      return {
        data: sorted.slice(0, query.limit).map(({ sort_order }) => ({ sort_order })),
        error: null,
      };
    }
    return {
      data: categories.map((category) => ({ ...category })),
      error: null,
    };
  }

  return {
    categories,
    queries,
    storageCalls,
    rpcCalls,
    client: {
      from(table) {
        const query = {
          table,
          operation: "select",
          filters: [],
          payload: null,
          limit: null,
        };
        const builder = {
          select(fields, options) {
            query.fields = fields;
            query.options = options;
            return this;
          },
          insert(payload) {
            query.operation = "insert";
            query.payload = payload;
            return this;
          },
          update(payload) {
            query.operation = "update";
            query.payload = payload;
            return this;
          },
          delete() {
            query.operation = "delete";
            return this;
          },
          eq(column, value) {
            query.filters.push([column, value]);
            return this;
          },
          order(column, options) {
            query.order = [column, options];
            return this;
          },
          limit(value) {
            query.limit = value;
            return this;
          },
          then(resolve, reject) {
            return Promise.resolve(execute(query)).then(resolve, reject);
          },
          single() {
            return Promise.resolve(execute(query));
          },
          maybeSingle() {
            return Promise.resolve(execute(query));
          },
        };
        return builder;
      },
      rpc(name, payload) {
        rpcCalls.push({ name, payload });
        return Promise.resolve({ error: null });
      },
      storage: {
        from(bucket) {
          return {
            upload(path, file, options) {
              storageCalls.push({ operation: "upload", bucket, path, file, options });
              return Promise.resolve({ error: null });
            },
            remove(paths) {
              storageCalls.push({ operation: "remove", bucket, paths });
              return Promise.resolve({ error: null });
            },
            getPublicUrl(path) {
              return {
                data: {
                  publicUrl: `https://storage.example/storage/v1/object/public/${bucket}/${path}`,
                },
              };
            },
          };
        },
      },
    },
  };
}

const existingCategory = {
  id: "category-1",
  name: "Electronics",
  name_km: "អេឡិចត្រូនិក",
  slug: "electronics",
  sort_order: 0,
  is_active: true,
  image_url: null,
  image_path: "category-1/old.jpg",
};

test("category validation requires both names and validates image limits", () => {
  assert.deepEqual(
    validateCategoryInput({
      name: "  Home & Living ",
      name_km: " ផ្ទះ និងការរស់នៅ ",
      is_active: true,
    }),
    {
      name: "Home & Living",
      name_km: "ផ្ទះ និងការរស់នៅ",
      is_active: true,
    },
  );
  assert.throws(
    () => validateCategoryInput({ name: "Fashion", name_km: " " }),
    /name in Khmer/,
  );
  assert.throws(
    () => validateCategoryInput({ name: "តែ", name_km: "តែ" }),
    /English category name/,
  );
  assert.equal(CATEGORY_IMAGE_TYPES.has("image/webp"), true);
  assert.equal(MAX_CATEGORY_IMAGE_SIZE, 5 * 1024 * 1024);
  assert.throws(
    () => validateCategoryImage({ name: "icon.gif", type: "image/gif", size: 2 }),
    /JPEG, PNG, WebP, or AVIF/,
  );
  assert.throws(
    () =>
      validateCategoryImage({
        name: "large.png",
        type: "image/png",
        size: MAX_CATEGORY_IMAGE_SIZE + 1,
      }),
    /5 MB/,
  );
});

test("category search matches English, Khmer, and URL slugs", () => {
  const rows = [
    existingCategory,
    {
      ...existingCategory,
      id: "other",
      name: "Food & Drinks",
      name_km: "អាហារ និងភេសជ្ជៈ",
      slug: "food-drinks",
    },
  ];
  assert.deepEqual(filterAdminCategories(rows, "អេឡិចត្រូនិក"), [rows[0]]);
  assert.deepEqual(filterAdminCategories(rows, "FOOD"), [rows[1]]);
  assert.deepEqual(filterAdminCategories(rows, "electronics"), [rows[0]]);
  assert.equal(filterAdminCategories(rows, "").length, 2);
});

test("category list loads rows in order and resolves stored image paths", async () => {
  const mock = createSupabaseMock([existingCategory]);
  const categories = await listAdminCategories(mock.client);
  assert.equal(categories.length, 1);
  assert.equal(categories[0].imageUrl, `https://storage.example/storage/v1/object/public/category-images/${existingCategory.image_path}`);
  assert.equal(mock.queries[0].table, "catalog_categories");
});

test("category creation persists bilingual values and uploads its image", async () => {
  const mock = createSupabaseMock([existingCategory]);
  const file = { name: "category.png", type: "image/png", size: 1200 };
  const created = await createAdminCategory(
    mock.client,
    { name: "Electronics", name_km: "អេឡិចត្រូនិក", is_active: true },
    file,
  );

  assert.equal(created.name, "Electronics");
  assert.equal(created.slug, "electronics-2");
  assert.equal(created.sort_order, 1);
  assert.match(created.image_path, new RegExp(`^${created.id}/`));
  assert.equal(mock.storageCalls[0].operation, "upload");
  assert.equal(mock.storageCalls[0].bucket, "category-images");
  assert.equal(
    mock.storageCalls[0].options.contentType,
    "image/png",
  );
});

test("category edits preserve the stable slug and replace the old image", async () => {
  const mock = createSupabaseMock([existingCategory]);
  const result = await updateAdminCategory(
    mock.client,
    existingCategory.id,
    { name: "Consumer Tech", name_km: "បច្ចេកវិទ្យា", is_active: false },
    { name: "new.webp", type: "image/webp", size: 100 },
  );

  assert.equal(result.category.name, "Consumer Tech");
  assert.equal(result.category.slug, "electronics");
  assert.equal(result.category.name_km, "បច្ចេកវិទ្យា");
  assert.equal(result.category.is_active, false);
  assert.equal(result.category.image_path, mock.storageCalls[0].path);
  assert.deepEqual(mock.storageCalls[1].paths, [existingCategory.image_path]);
  assert.equal(result.warning, null);
});

test("category edits can remove an existing image", async () => {
  const mock = createSupabaseMock([existingCategory]);
  const result = await updateAdminCategory(
    mock.client,
    existingCategory.id,
    { name: existingCategory.name, name_km: existingCategory.name_km, is_active: true },
    null,
    true,
  );
  assert.equal(result.category.image_path, null);
  assert.deepEqual(mock.storageCalls[0].paths, [existingCategory.image_path]);
});

test("category enable/disable and reorder persist through Supabase", async () => {
  const mock = createSupabaseMock([existingCategory]);
  await setAdminCategoryEnabled(mock.client, existingCategory.id, false);
  await setAdminCategoryEnabled(mock.client, existingCategory.id, true);
  await reorderAdminCategories(mock.client, ["category-1", "category-2"]);

  assert.equal(mock.categories[0].is_active, true);
  assert.deepEqual(mock.rpcCalls, [
    {
      name: "admin_reorder_catalog_categories",
      payload: { category_ids: ["category-1", "category-2"] },
    },
  ]);
});

test("category deletion is blocked when products still use it", async () => {
  const mock = createSupabaseMock([existingCategory], 2);
  await assert.rejects(
    deleteAdminCategory(mock.client, existingCategory),
    /2 products use it/,
  );
  assert.equal(
    mock.queries.some(
      (query) =>
        query.table === "catalog_categories" && query.operation === "delete",
    ),
    false,
  );
});

test("category deletion removes an unused category and its image", async () => {
  const mock = createSupabaseMock([existingCategory], 0);
  const warning = await deleteAdminCategory(mock.client, existingCategory);
  assert.equal(warning, null);
  assert.equal(mock.categories.length, 0);
  assert.deepEqual(mock.storageCalls[0].paths, [existingCategory.image_path]);
});
