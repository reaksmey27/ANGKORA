import assert from "node:assert/strict";
import test from "node:test";
import {
  BANNER_IMAGE_TYPES,
  createAdminBanner,
  deleteAdminBanner,
  filterAdminBanners,
  isBannerVisibleAt,
  listAdminBanners,
  MAX_BANNER_IMAGE_SIZE,
  normalizeDestinationUrl,
  reorderAdminBanners,
  setAdminBannerEnabled,
  updateAdminBanner,
  validateBannerImage,
  validateBannerInput,
} from "./adminBanners.js";

function createSupabaseMock(initialBanners = []) {
  const banners = initialBanners.map((banner) => ({ ...banner }));
  const queries = [];
  const storageCalls = [];
  const rpcCalls = [];

  function execute(query) {
    queries.push({ ...query, filters: [...query.filters] });
    if (query.operation === "insert") {
      const inserted = { ...query.payload };
      banners.push(inserted);
      return { data: inserted, error: null };
    }
    const id = query.filters.find(([column]) => column === "id")?.[1];
    if (query.operation === "update") {
      const existing = banners.find((banner) => banner.id === id);
      if (!existing) return { data: null, error: null };
      Object.assign(existing, query.payload);
      return { data: { ...existing }, error: null };
    }
    if (query.operation === "delete") {
      const index = banners.findIndex((banner) => banner.id === id);
      if (index < 0) return { data: null, error: null };
      const [deleted] = banners.splice(index, 1);
      return { data: { id: deleted.id }, error: null };
    }
    if (id) {
      const existing = banners.find((banner) => banner.id === id);
      return { data: existing ? { ...existing } : null, error: null };
    }
    const sorted = [...banners].sort(
      (left, right) => (right.sort_order ?? 0) - (left.sort_order ?? 0),
    );
    if (query.limit) {
      return {
        data: sorted.slice(0, query.limit).map(({ sort_order }) => ({ sort_order })),
        error: null,
      };
    }
    return { data: banners.map((banner) => ({ ...banner })), error: null };
  }

  return {
    banners,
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

const existingBanner = {
  id: "00000000-0000-4000-8000-000000000001",
  title: "Summer offers",
  title_km: "ការផ្តល់ជូនរដូវក្តៅ",
  description: "Save today",
  destination_url: "/products",
  desktop_image_path: "banner-1/desktop-old.jpg",
  mobile_image_path: "banner-1/mobile-old.jpg",
  is_active: true,
  sort_order: 0,
  starts_at: null,
  ends_at: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const validInput = {
  title: "  Summer offers ",
  title_km: " ការផ្តល់ជូនរដូវក្តៅ ",
  description: " Save today ",
  destination_url: "/products",
  is_active: true,
  starts_at: null,
  ends_at: null,
};

test("banner input validates bilingual titles, destinations, and schedules", () => {
  assert.deepEqual(validateBannerInput(validInput), {
    title: "Summer offers",
    title_km: "ការផ្តល់ជូនរដូវក្តៅ",
    description: "Save today",
    destination_url: "/products",
    is_active: true,
    starts_at: null,
    ends_at: null,
  });
  assert.equal(
    normalizeDestinationUrl("https://example.com/campaign"),
    "https://example.com/campaign",
  );
  assert.equal(normalizeDestinationUrl(""), null);
  assert.throws(() => normalizeDestinationUrl("javascript:alert(1)"), /HTTP or HTTPS/);
  assert.throws(() => normalizeDestinationUrl("//example.com"), /safe site path/);
  assert.throws(
    () =>
      validateBannerInput({
        ...validInput,
        starts_at: "2026-12-10T10:00:00.000Z",
        ends_at: "2026-12-10T09:00:00.000Z",
      }),
    /later than the start/,
  );
  assert.throws(
    () => validateBannerInput({ ...validInput, title_km: "" }),
    /title in Khmer/,
  );
});

test("banner visibility respects enabled state and inclusive schedule bounds", () => {
  const now = new Date("2026-12-13T08:00:00.000Z");
  assert.equal(isBannerVisibleAt({ is_active: true }, now), true);
  assert.equal(
    isBannerVisibleAt(
      {
        is_active: true,
        starts_at: "2026-12-13T08:00:00.000Z",
        ends_at: "2026-12-13T09:00:00.000Z",
      },
      now,
    ),
    true,
  );
  assert.equal(
    isBannerVisibleAt(
      { is_active: true, starts_at: "2026-12-13T08:01:00.000Z" },
      now,
    ),
    false,
  );
  assert.equal(
    isBannerVisibleAt(
      { is_active: true, ends_at: "2026-12-13T08:00:00.000Z" },
      now,
    ),
    false,
  );
  assert.equal(isBannerVisibleAt({ is_active: false }, now), false);
});

test("banner image validation requires supported image types and bounded files", () => {
  assert.equal(BANNER_IMAGE_TYPES.has("image/avif"), true);
  assert.equal(MAX_BANNER_IMAGE_SIZE, 10 * 1024 * 1024);
  assert.throws(() => validateBannerImage(null, "Desktop", true), /Choose a Desktop/);
  assert.throws(
    () => validateBannerImage({ type: "image/gif", size: 12 }, "Mobile"),
    /JPEG, PNG, WebP, or AVIF/,
  );
  assert.throws(
    () =>
      validateBannerImage(
        { type: "image/png", size: MAX_BANNER_IMAGE_SIZE + 1 },
        "Desktop",
      ),
    /10 MB/,
  );
});

test("banner search covers English title, Khmer title, and destination", () => {
  const rows = [
    existingBanner,
    {
      ...existingBanner,
      id: "banner-2",
      title: "New collection",
      title_km: "ការប្រមូលថ្មី",
      destination_url: "https://example.com/new",
    },
  ];
  assert.deepEqual(filterAdminBanners(rows, "រដូវក្តៅ"), [rows[0]]);
  assert.deepEqual(filterAdminBanners(rows, "NEW"), [rows[1]]);
  assert.deepEqual(filterAdminBanners(rows, "example.com"), [rows[1]]);
});

test("banner listing maps stored desktop and mobile images to public URLs", async () => {
  const mock = createSupabaseMock([existingBanner]);
  const banners = await listAdminBanners(mock.client);
  assert.equal(banners.length, 1);
  assert.match(banners[0].desktopImageUrl, /desktop-old\.jpg$/);
  assert.match(banners[0].mobileImageUrl, /mobile-old\.jpg$/);
});

test("banner creation uploads both images and persists banner fields", async () => {
  const mock = createSupabaseMock([existingBanner]);
  const created = await createAdminBanner(
    mock.client,
    validInput,
    { name: "desktop.jpg", type: "image/jpeg", size: 100 },
    { name: "mobile.webp", type: "image/webp", size: 200 },
  );

  assert.equal(created.title, "Summer offers");
  assert.equal(created.sort_order, 1);
  assert.match(created.desktop_image_path, /desktop-/);
  assert.match(created.mobile_image_path, /mobile-/);
  assert.equal(mock.storageCalls.length, 2);
  assert.ok(mock.storageCalls.every((call) => call.bucket === "banner-images"));
});

test("banner update replaces only selected images and preserves the stable order", async () => {
  const mock = createSupabaseMock([existingBanner]);
  const result = await updateAdminBanner(
    mock.client,
    existingBanner.id,
    { ...validInput, title: "New title" },
    { name: "updated.jpg", type: "image/jpeg", size: 100 },
  );

  assert.equal(result.banner.title, "New title");
  assert.equal(result.banner.sort_order, 0);
  assert.notEqual(result.banner.desktop_image_path, existingBanner.desktop_image_path);
  assert.equal(result.banner.mobile_image_path, existingBanner.mobile_image_path);
  assert.deepEqual(mock.storageCalls[1].paths, [existingBanner.desktop_image_path]);
  assert.equal(result.warning, null);
});

test("banner status, reorder, and deletion use Supabase operations", async () => {
  const mock = createSupabaseMock([existingBanner]);
  await setAdminBannerEnabled(mock.client, existingBanner.id, false);
  await reorderAdminBanners(mock.client, [existingBanner.id]);
  const warning = await deleteAdminBanner(mock.client, existingBanner);

  assert.equal(mock.banners.length, 0);
  assert.equal(warning, null);
  assert.deepEqual(mock.rpcCalls, [
    {
      name: "admin_reorder_banners",
      payload: { banner_ids: [existingBanner.id] },
    },
  ]);
  assert.deepEqual(mock.storageCalls.at(-1).paths, [
    existingBanner.desktop_image_path,
    existingBanner.mobile_image_path,
  ]);
});
