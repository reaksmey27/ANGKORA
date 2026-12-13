import { normalizeEventTheme } from "../utils/eventThemes.js";

function assertClient(client) {
  if (!client) throw new Error("Supabase is not configured.");
}

function mapTemplate(row) {
  return {
    key: row.template_key,
    name: row.name,
    nameKm: row.name_km ?? "",
    description: row.description ?? "",
    descriptionKm: row.description_km ?? "",
    theme: normalizeEventTheme(row.theme_settings),
    isSystem: row.is_system === true,
  };
}

async function listAdminThemeTemplates(client) {
  assertClient(client);
  const { data, error } = await client.from("event_theme_templates")
    .select("template_key, name, name_km, description, description_km, theme_settings, is_system")
    .order("is_system", { ascending: false }).order("name");
  if (error) throw new Error(`Unable to load event theme templates: ${error.message}`);
  return (data ?? []).map(mapTemplate);
}

async function saveAdminThemeTemplate(client, template, { asNew = false } = {}) {
  assertClient(client);
  const key = asNew || !template.key
    ? `custom-${crypto.randomUUID()}`
    : template.key;
  const payload = {
    template_key: key,
    name: String(template.name ?? "").trim().slice(0, 120),
    name_km: String(template.nameKm ?? "").trim().slice(0, 120),
    description: String(template.description ?? "").trim().slice(0, 1000),
    description_km: String(template.descriptionKm ?? "").trim().slice(0, 1000),
    theme_settings: normalizeEventTheme(template.theme),
    is_system: false,
    updated_at: new Date().toISOString(),
  };
  if (!payload.name) throw new Error("Enter a template name before saving.");
  const { data, error } = await client.from("event_theme_templates")
    .upsert(payload, { onConflict: "template_key" })
    .select("template_key, name, name_km, description, description_km, theme_settings, is_system")
    .single();
  if (error) throw new Error(`Unable to save event theme template: ${error.message}`);
  return mapTemplate(data);
}

async function getSelectedMarketplaceTheme(client) {
  assertClient(client);
  const { data, error } = await client.from("app_settings")
    .select("selected_theme_key").eq("id", true).single();
  if (error) throw new Error(`Unable to load selected marketplace theme: ${error.message}`);
  return data.selected_theme_key ?? "default";
}

async function selectMarketplaceTheme(client, templateKey) {
  assertClient(client);
  const { data, error } = await client.rpc("admin_select_marketplace_theme", {
    p_template_key: templateKey,
  });
  if (error) throw new Error(`Unable to apply marketplace theme: ${error.message}`);
  return data;
}

export {
  getSelectedMarketplaceTheme,
  listAdminThemeTemplates,
  saveAdminThemeTemplate,
  selectMarketplaceTheme,
};
