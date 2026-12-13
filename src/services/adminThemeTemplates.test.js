import assert from "node:assert/strict";
import test from "node:test";
import {
  getSelectedMarketplaceTheme,
  listAdminThemeTemplates,
  selectMarketplaceTheme,
} from "./adminThemeTemplates.js";

function createClient({ rows = [], selected = "default", rpcError = null } = {}) {
  const calls = [];
  const client = {
    from(table) {
      const query = { table };
      const builder = {
        select(columns) { query.columns = columns; return this; },
        order(column, options) { (query.order ??= []).push([column, options]); return this; },
        eq(column, value) { (query.filters ??= []).push([column, value]); return this; },
        then(resolve, reject) {
          calls.push(query);
          const data = table === "app_settings" ? { selected_theme_key: selected } : rows;
          return Promise.resolve({ data, error: null }).then(resolve, reject);
        },
        single() {
          calls.push(query);
          return Promise.resolve({ data: { selected_theme_key: selected }, error: null });
        },
      };
      return builder;
    },
    async rpc(name, args) {
      calls.push({ name, args });
      return { data: rpcError ? null : args.p_template_key, error: rpcError };
    },
  };
  return { client, calls };
}

test("theme library loads persisted template records and normalizes configs", async () => {
  const { client, calls } = createClient({ rows: [{
    template_key: "christmas",
    name: "Christmas",
    name_km: "បុណ្យណូអែល",
    description: "Snowfall",
    theme_settings: { primaryColor: "#b91c1c", decoration: "christmas" },
    is_system: true,
  }] });
  const rows = await listAdminThemeTemplates(client);
  assert.equal(rows[0].key, "christmas");
  assert.equal(rows[0].theme.primaryColor, "#B91C1C");
  assert.equal(rows[0].isSystem, true);
  assert.equal(calls[0].table, "event_theme_templates");
});

test("selected theme persists through the admin-only selection RPC", async () => {
  const { client, calls } = createClient({ selected: "khmer-new-year" });
  assert.equal(await getSelectedMarketplaceTheme(client), "khmer-new-year");
  assert.equal(await selectMarketplaceTheme(client, "christmas"), "christmas");
  assert.deepEqual(calls[1], {
    name: "admin_select_marketplace_theme",
    args: { p_template_key: "christmas" },
  });
});

test("theme selection reports database failures", async () => {
  const { client } = createClient({ rpcError: { message: "administrator access required" } });
  await assert.rejects(selectMarketplaceTheme(client, "christmas"), /administrator access required/);
});
