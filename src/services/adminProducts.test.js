import assert from "node:assert/strict";
import test from "node:test";
import {
  createAdminProduct,
  deleteAdminProduct,
  listAdminProducts,
  MAX_PRODUCT_IMAGES,
  MAX_PRODUCT_IMAGE_SIZE,
  PRODUCT_IMAGE_TYPES,
  setAdminProductPublished,
  updateAdminProduct,
  validateProductImages,
  validateProductInput,
} from "./adminProducts.js";

function createQueryBuilder(table, calls, result) {
  const query = { table, filters: [], orders: [], range: null, payload: null };
  const builder = {
    select(fields, options) {
      query.fields = fields;
      query.options = options;
      return this;
    },
    ilike(column, value) {
      query.filters.push([column, "ilike", value]);
      return this;
    },
    eq(column, value) {
      query.filters.push([column, "eq", value]);
      return this;
    },
    is(column, value) {
      query.filters.push([column, "is", value]);
      return this;
    },
    in(column, value) {
      query.filters.push([column, "in", value]);
      return this;
    },
    order(column, options) {
      query.orders.push([column, options]);
      return this;
    },
    range(start, end) {
      query.range = [start, end];
      return this;
    },
    update(payload) {
      query.payload = payload;
      return this;
    },
    then(resolve, reject) {
      calls.push(query);
      return Promise.resolve(result(query)).then(resolve, reject);
    },
    single() {
      calls.push(query);
      return Promise.resolve(result(query));
    },
  };
  return builder;
}

function createReadClient(products, total = products.length) {
  const calls = [];
  return {
    calls,
    client: {
      from(table) {
        return createQueryBuilder(table, calls, (query) => {
          if (table === "catalog_items") {
            return { data: products, count: total, error: null };
          }
          return { data: [], count: null, error: null };
        });
      },
    },
  };
}

function createWriteClient(existingImages = []) {
  const calls = [];
  const storageCalls = [];
  const client = {
    from(table) {
      const query = {
        table,
        operation: "select",
        filters: [],
        orders: [],
        payload: null,
      };
      const execute = () => {
        calls.push({ ...query });
        if (table === "catalog_items" && query.operation === "select") {
          return {
            data: [{ sort_order: 4 }],
            error: null,
          };
        }
        if (table === "catalog_items" && query.operation === "insert") {
          return { data: { id: query.payload.id }, error: null };
        }
        if (table === "catalog_items" && query.operation === "update") {
          return {
            data: { id: query.filters.find(([key]) => key === "id")?.[2] },
            error: null,
          };
        }
        if (table === "catalog_items" && query.operation === "delete") {
          return {
            data: { id: query.filters.find(([key]) => key === "id")?.[2] },
            error: null,
          };
        }
        if (table === "product_images" && query.operation === "select") {
          return { data: existingImages, error: null };
        }
        if (table === "product_images" && query.operation === "insert") {
          return {
            data: query.payload.map((image, index) => ({
              ...image,
              id: `new-image-${index}`,
            })),
            error: null,
          };
        }
        return { data: null, error: null };
      };
      const builder = {
        select() {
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
          query.filters.push([column, "eq", value]);
          return this;
        },
        in(column, value) {
          query.filters.push([column, "in", value]);
          return this;
        },
        order(column, options) {
          query.orders.push([column, options]);
          return this;
        },
        limit(value) {
          query.limit = value;
          return this;
        },
        then(resolve, reject) {
          return Promise.resolve(execute()).then(resolve, reject);
        },
        single() {
          return Promise.resolve(execute());
        },
        maybeSingle() {
          return Promise.resolve(execute());
        },
      };
      return builder;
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
        };
      },
    },
  };
  return { client, calls, storageCalls };
}

const validProduct = {
  name: "  Cambodia Deal  ",
  description: "  A real product description.  ",
  price_usd: "12.50",
  category_slug: "",
  featured: false,
  is_published: false,
};

test("product validation trims required fields and rejects invalid prices", () => {
  const product = validateProductInput(validProduct);
  assert.equal(product.name, "Cambodia Deal");
  assert.equal(product.description, "A real product description.");
  assert.equal(product.price_usd, 12.5);
  assert.equal(product.category_slug, null);

  assert.throws(
    () => validateProductInput({ ...validProduct, price_usd: "" }),
    /valid product price/,
  );
  assert.throws(
    () => validateProductInput({ ...validProduct, price_usd: "-1" }),
    /valid product price/,
  );
  assert.throws(
    () =>
      validateProductInput({
        ...validProduct,
        original_price_usd: "10",
      }),
    /greater than or equal/,
  );
});

test("product image validation enforces types, size, and the total limit", () => {
  const validImage = {
    name: "photo.webp",
    type: "image/webp",
    size: MAX_PRODUCT_IMAGE_SIZE,
  };
  assert.doesNotThrow(() => validateProductImages([validImage], 2));
  assert.throws(
    () =>
      validateProductImages(
        Array.from({ length: MAX_PRODUCT_IMAGES }, () => validImage),
        1,
      ),
    /up to 8 images/,
  );
  assert.throws(
    () =>
      validateProductImages(
        [{ ...validImage, type: "application/octet-stream" }],
        0,
      ),
    /use JPEG, PNG, WebP, or AVIF/,
  );
  assert.throws(
    () =>
      validateProductImages(
        [{ ...validImage, size: MAX_PRODUCT_IMAGE_SIZE + 1 }],
        0,
      ),
    /5 MB or less/,
  );
  assert.equal(PRODUCT_IMAGE_TYPES.has("image/jpeg"), true);
});

test("product listing applies search, category, status, sorting, and pagination", async () => {
  const product = {
    id: "p1",
    name: "Sample",
    price_usd: "9.50",
    original_price_usd: null,
    category_slug: "beauty",
  };
  const { calls, client } = createReadClient([product], 31);
  const result = await listAdminProducts(client, {
    search: "  sample ",
    category: "beauty",
    status: "draft",
    sort: "priceDesc",
    page: 3,
    pageSize: 10,
  });

  const productQuery = calls.find(({ table }) => table === "catalog_items");
  assert.deepEqual(productQuery.filters, [
    ["name", "ilike", "%sample%"],
    ["category_slug", "eq", "beauty"],
    ["is_published", "eq", false],
  ]);
  assert.deepEqual(productQuery.orders[0], ["price_usd", { ascending: false }]);
  assert.deepEqual(productQuery.range, [20, 29]);
  assert.equal(result.total, 31);
  assert.equal(result.products[0].price_usd, 9.5);
});

test("uncategorized product filter uses a null category predicate", async () => {
  const { calls, client } = createReadClient([]);
  await listAdminProducts(client, { category: "uncategorized" });
  const productQuery = calls.find(({ table }) => table === "catalog_items");
  assert.deepEqual(productQuery.filters, [["category_slug", "is", null]]);
});

test("publish and unpublish call Supabase with the requested status", async () => {
  const calls = [];
  const client = {
    from(table) {
      return createQueryBuilder(table, calls, (query) => ({
        data: { id: query.filters[0]?.[2] },
        error: null,
      }));
    },
  };

  await setAdminProductPublished(client, "product-1", true);
  await setAdminProductPublished(client, "product-1", false);
  assert.deepEqual(
    calls.map(({ payload }) => payload.is_published),
    [true, false],
  );
});

test("create, edit, publish, unpublish, and delete use Supabase operations", async () => {
  const existingImages = [{
    id: "image-1",
    product_id: "product-1",
    storage_path: "product-1/photo.webp",
    alt_text: "Product",
    sort_order: 0,
  }];
  const { client, calls, storageCalls } = createWriteClient(existingImages);
  const createdId = await createAdminProduct(client, {
    ...validProduct,
    is_published: false,
  });
  assert.equal(typeof createdId, "string");
  assert.equal(
    calls.find(
      ({ table, operation }) =>
        table === "catalog_items" && operation === "insert",
    ).payload.is_published,
    false,
  );

  const uploadedProductId = await createAdminProduct(
    client,
    { ...validProduct, is_published: true },
    [{ name: "photo.webp", type: "image/webp", size: 1024 }],
  );
  assert.equal(typeof uploadedProductId, "string");
  assert.equal(
    storageCalls.some(
      ({ operation, bucket }) =>
        operation === "upload" && bucket === "product-images",
    ),
    true,
  );
  assert.equal(
    calls.some(
      ({ table, operation, payload }) =>
        table === "catalog_items" &&
        operation === "update" &&
        payload.is_published === true,
    ),
    true,
  );

  const updateResult = await updateAdminProduct(
    client,
    "product-1",
    { ...validProduct, name: "Updated product", image_url: null },
    [],
    ["image-1"],
  );
  assert.equal(updateResult.warning, null);
  assert.equal(
    calls.find(
      ({ table, operation, payload }) =>
        table === "catalog_items" &&
        operation === "update" &&
        payload.name === "Updated product",
    ).payload.name,
    "Updated product",
  );
  assert.equal(
    storageCalls.some(({ operation }) => operation === "remove"),
    true,
  );

  await setAdminProductPublished(client, "product-1", true);
  await setAdminProductPublished(client, "product-1", false);
  const deletionWarning = await deleteAdminProduct(client, "product-1");
  assert.equal(deletionWarning, null);
  assert.equal(
    calls.some(({ table, operation }) => table === "catalog_items" && operation === "delete"),
    true,
  );
});
