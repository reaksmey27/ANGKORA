import assert from "node:assert/strict";
import test from "node:test";
import {
  activateAdminEventNow,
  createAdminEvent,
  EVENT_IMAGE_TYPES,
  filterAdminEvents,
  getEventStatus,
  MAX_EVENT_IMAGE_SIZE,
  validateEventImage,
  validateEventInput,
} from "./adminEvents.js";

const validInput = {
  template_key: "water-festival",
  name: " Water Festival ",
  name_km: " ព្រះរាជពិធីបុណ្យអុំទូក ",
  description: " Seasonal collection ",
  description_km: " ការជ្រើសរើសផលិតផលតាមរដូវកាល ",
  starts_at: "2030-11-01T10:00",
  ends_at: "2030-11-02T10:00",
  is_active: true,
  selected_product_ids: ["product-1", "product-1", "product-2"],
  theme_settings: {
    primaryColor: "#123456",
    decoration: "water",
  },
};

function createEventClient({ conflicts = [], rpcError = null } = {}) {
  const inserts = [];
  const rpcCalls = [];
  const client = {
    from(table) {
      const query = { table, operation: "select", filters: [], payload: null };
      const execute = () => {
        if (query.operation === "insert") {
          inserts.push(query.payload);
          return { data: query.payload, error: null };
        }
        if (query.filters.some(([column]) => column === "starts_at" && query.operation === "select")) {
          return { data: conflicts, error: null };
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
        eq(column, value) {
          query.filters.push([column, value]);
          return this;
        },
        lt(column, value) {
          query.filters.push([column, value]);
          return this;
        },
        gt(column, value) {
          query.filters.push([column, value]);
          return this;
        },
        neq(column, value) {
          query.filters.push([column, value]);
          return this;
        },
        then(resolve, reject) {
          return Promise.resolve(execute()).then(resolve, reject);
        },
        single() {
          return Promise.resolve(execute());
        },
      };
      return builder;
    },
    rpc(name, payload) {
      rpcCalls.push({ name, payload });
      if (name === "admin_activate_event_now" && !rpcError) {
        return Promise.resolve({
          data: {
            id: "event-1",
            name: "Water Festival",
            banner_image_path: null,
          },
          error: null,
        });
      }
      return Promise.resolve({ data: null, error: rpcError });
    },
    storage: {
      from() {
        return {
          getPublicUrl(path) {
            return { data: { publicUrl: `https://storage.example/${path}` } };
          },
          remove() {
            return Promise.resolve({ error: null });
          },
        };
      },
    },
  };
  return { client, inserts, rpcCalls };
}

test("event input trims bilingual copy, validates its schedule, and sanitizes theme settings", () => {
  const event = validateEventInput(validInput);
  assert.equal(event.name, "Water Festival");
  assert.equal(event.name_km, "ព្រះរាជពិធីបុណ្យអុំទូក");
  assert.deepEqual(event.selected_product_ids, ["product-1", "product-2"]);
  assert.equal(event.theme_settings.primaryColor, "#123456");
  assert.equal(event.theme_settings.decoration, "water");

  assert.throws(
    () => validateEventInput({ ...validInput, ends_at: validInput.starts_at }),
    /end time must be later/,
  );
  assert.throws(
    () => validateEventInput({ ...validInput, name_km: " " }),
    /name in Khmer/,
  );
});

test("event banners accept only supported image types and bounded sizes", () => {
  assert.deepEqual([...EVENT_IMAGE_TYPES], [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/avif",
  ]);
  assert.doesNotThrow(() =>
    validateEventImage({
      type: "image/webp",
      size: MAX_EVENT_IMAGE_SIZE,
    }),
  );
  assert.throws(
    () => validateEventImage({ type: "text/html", size: 12 }),
    /Use a JPEG/,
  );
  assert.throws(
    () =>
      validateEventImage({
        type: "image/jpeg",
        size: MAX_EVENT_IMAGE_SIZE + 1,
      }),
    /no larger than 10 MB/,
  );
});

test("event list search matches Khmer names and status respects schedule boundaries", () => {
  const events = [
    {
      name: "Water Festival",
      name_km: "បុណ្យអុំទូក",
      template_key: "water-festival",
      is_active: true,
      starts_at: "2030-11-01T00:00:00.000Z",
      ends_at: "2030-11-02T00:00:00.000Z",
    },
  ];
  assert.equal(filterAdminEvents(events, "បុណ្យ").length, 1);
  assert.equal(
    getEventStatus(events[0], new Date("2030-10-31T23:59:59.000Z")),
    "Scheduled",
  );
  assert.equal(
    getEventStatus(events[0], new Date("2030-11-01T00:00:00.000Z")),
    "Live",
  );
  assert.equal(
    getEventStatus(events[0], new Date("2030-11-02T00:00:00.000Z")),
    "Expired",
  );
});

test("event creation refuses overlapping active schedules before inserting", async () => {
  const { client, inserts } = createEventClient({
    conflicts: [{ id: "other-event", name: "Khmer New Year" }],
  });
  const startsAt = new Date(Date.now() + 60_000).toISOString();
  const endsAt = new Date(Date.now() + 120_000).toISOString();
  await assert.rejects(
    createAdminEvent(client, {
      ...validInput,
      starts_at: startsAt,
      ends_at: endsAt,
    }),
    /overlaps with/,
  );
  assert.equal(inserts.length, 0);
});

test("manual activation uses the database schedule procedure", async () => {
  const { client, rpcCalls } = createEventClient();
  const event = await activateAdminEventNow(client, "event-1");
  assert.equal(event.id, "event-1");
  assert.deepEqual(rpcCalls, [
    { name: "expire_scheduled_events", payload: undefined },
    {
      name: "admin_activate_event_now",
      payload: { p_event_id: "event-1" },
    },
  ]);
});
