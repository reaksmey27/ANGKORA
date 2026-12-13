import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CalendarDays,
  Copy,
  Eye,
  ImagePlus,
  Pencil,
  Plus,
  Power,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { adminSupabase } from "../../services/adminSupabase";
import { listAdminThemeTemplates, saveAdminThemeTemplate } from "../../services/adminThemeTemplates";
import {
  activateAdminEventNow,
  createAdminEvent,
  deleteAdminEvent,
  duplicateAdminEvent,
  filterAdminEvents,
  getEventStatus,
  listAdminEvents,
  listEventProducts,
  MAX_EVENT_IMAGE_SIZE,
  setAdminEventEnabled,
  updateAdminEvent,
  validateEventImage,
} from "../../services/adminEvents";
import {
  DEFAULT_EVENT_THEME,
  EVENT_TEMPLATES,
  EVENT_THEME_CHOICES,
  getEventTemplate,
  normalizeEventTheme,
} from "../../utils/eventThemes";

const THEME_FIELD_LABELS = {
  headerDesign: "Header design",
  homepageBanner: "Homepage banner",
  buttonStyle: "Buttons",
  productCardStyle: "Product cards",
  categoryCardStyle: "Category cards",
  iconStyle: "Icons",
  badgeStyle: "Promotional badges",
  decoration: "Decorations",
  homepageLayout: "Homepage layout",
  animationSpeed: "Animation speed",
};

const LABELS = {
  headerDesign: {
    classic: "Classic",
    centered: "Centered",
    festive: "Festive",
  },
  homepageBanner: {
    overlay: "Image overlay",
    compact: "Compact",
    framed: "Framed",
  },
  buttonStyle: { rounded: "Rounded", pill: "Pill", square: "Square" },
  productCardStyle: {
    classic: "Classic",
    outlined: "Outlined",
    elevated: "Elevated",
  },
  categoryCardStyle: {
    pills: "Pills",
    tiles: "Tiles",
    image: "Image tiles",
  },
  iconStyle: { outline: "Outline", filled: "Filled", festive: "Festive" },
  badgeStyle: { pill: "Pill", ribbon: "Ribbon", starburst: "Starburst" },
  decoration: {
    none: "None",
    "khmer-pattern": "Khmer traditional pattern",
    water: "Water splashes",
    snowflakes: "Snowflakes",
    christmas: "Christmas",
    fireworks: "Fireworks",
    hearts: "Hearts",
    sale: "Sale decorations",
    halloween: "Halloween",
  },
  homepageLayout: {
    standard: "Standard",
    wide: "Wide",
    compact: "Compact",
  },
  animationSpeed: { slow: "Slow", normal: "Normal", fast: "Fast" },
};

function toLocalDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function formatEventDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function createEventForm(event, initialTemplate = null) {
  const template = initialTemplate
    ? typeof initialTemplate === "string"
      ? getEventTemplate(initialTemplate)
      : initialTemplate
    : null;
  const start = new Date();
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return {
    template_key: event?.template_key ?? template?.key ?? "custom",
    name: event?.name ?? template?.name ?? "",
    name_km: event?.name_km ?? template?.nameKm ?? "",
    description: event?.description ?? template?.description ?? "",
    description_km: event?.description_km ?? template?.descriptionKm ?? "",
    starts_at: toLocalDateTime(event?.starts_at ?? (template ? start : null)),
    ends_at: toLocalDateTime(event?.ends_at ?? (template ? end : null)),
    is_active: event?.is_active ?? false,
    selected_product_ids: event?.selected_product_ids ?? [],
    theme_settings: normalizeEventTheme(event?.theme_settings ?? template?.theme),
  };
}

function EventStatus({ status }) {
  const classes =
    status === "Live"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : status === "Scheduled"
        ? "border-blue-200 bg-blue-50 text-blue-800"
        : status === "Expired"
          ? "border-stone-200 bg-stone-100 text-stone-600"
          : "border-amber-200 bg-amber-50 text-amber-800";
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${classes}`}>
      {status}
    </span>
  );
}

function EventThemePreview({ theme, name, description, imageUrl }) {
  const settings = normalizeEventTheme(theme);
  return (
    <section
      aria-label="Live event theme preview"
      data-event-theme-preview
      data-event-header={settings.headerDesign}
      data-event-banner={settings.homepageBanner}
      data-event-buttons={settings.buttonStyle}
      data-event-product-cards={settings.productCardStyle}
      data-event-category-cards={settings.categoryCardStyle}
      data-event-icons={settings.iconStyle}
      data-event-badges={settings.badgeStyle}
      data-event-decoration={settings.decoration}
      data-event-layout={settings.homepageLayout}
      className="event-theme-preview overflow-hidden rounded-2xl border border-stone-200 shadow-sm"
      style={{
        "--event-primary": settings.primaryColor,
        "--event-secondary": settings.secondaryColor,
        "--event-background": settings.backgroundColor,
        "--event-text": settings.textColor,
      }}
    >
      <div className="event-preview-header flex items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2">
          <span className="event-preview-mark inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/80">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] opacity-70">
              Cambodia Deals
            </p>
            <p className="text-sm font-bold">{name || "Your event"}</p>
          </div>
        </div>
        <button type="button" className="event-preview-action px-3 py-2 text-xs font-semibold">
          Shop now
        </button>
      </div>
      <div className="event-preview-banner relative flex min-h-32 items-end overflow-hidden p-4">
        {imageUrl && (
          <img
            src={imageUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="event-preview-banner-overlay absolute inset-0" />
        <div className="event-preview-banner-copy relative z-10">
          <p className="text-[10px] font-semibold uppercase tracking-wider">
            Event preview
          </p>
          <p className="mt-1 font-display text-lg font-bold">
            {name || "Event title"}
          </p>
          <p className="mt-1 line-clamp-2 text-xs opacity-85">
            {description || "Your event description will appear here."}
          </p>
        </div>
        {settings.decoration !== "none" && (
          <span className="event-preview-decoration" aria-hidden="true" />
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 p-4">
        <div className="event-preview-card rounded-xl border p-3">
          <div className="mb-2 h-12 rounded-lg bg-white/75" />
          <p className="text-xs font-semibold">Featured product</p>
          <span className="event-preview-badge mt-2 inline-flex px-2 py-1 text-[9px] font-bold">
            EVENT PICK
          </span>
        </div>
        <div className="event-preview-card rounded-xl border p-3">
          <div className="mb-2 flex gap-1">
            <span className="event-preview-category h-6 w-6 rounded-full" />
            <span className="event-preview-category h-6 w-6 rounded-full" />
            <span className="event-preview-category h-6 w-6 rounded-full" />
          </div>
          <p className="text-xs font-semibold">Category styling</p>
          <p className="mt-1 text-[10px] opacity-70">Theme colors &amp; layout</p>
        </div>
      </div>
    </section>
  );
}

function ThemeSettingsEditor({ theme, onChange, disabled }) {
  const updateTheme = (key, value) =>
    onChange((current) => ({ ...current, [key]: value }));
  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">
              Marketplace theme
            </h3>
            <p className="mt-1 text-xs leading-5 text-stone-500">
              Changes preview immediately and are applied while this event is active.
            </p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(() => ({ ...DEFAULT_EVENT_THEME }))}
            className="min-h-9 rounded-lg border border-stone-300 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            Restore default theme
          </button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["primaryColor", "Primary color"],
            ["secondaryColor", "Secondary color"],
            ["backgroundColor", "Background"],
            ["textColor", "Text color"],
          ].map(([key, label]) => (
            <label key={key} className="text-xs font-medium text-stone-700">
              {label}
              <span className="mt-1.5 flex h-11 items-center gap-2 rounded-xl border border-stone-300 px-2.5">
                <input
                  type="color"
                  aria-label={label}
                  disabled={disabled}
                  value={theme[key]}
                  onChange={(event) => updateTheme(key, event.target.value.toUpperCase())}
                  className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0 disabled:cursor-not-allowed"
                />
                <span className="font-mono text-[11px] uppercase">{theme[key]}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {Object.entries(EVENT_THEME_CHOICES).map(([key, values]) => (
          <label key={key} className="text-xs font-medium text-stone-700">
            {THEME_FIELD_LABELS[key]}
            <select
              value={theme[key]}
              disabled={disabled}
              onChange={(event) => updateTheme(key, event.target.value)}
              className="mt-1.5 min-h-10 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15 disabled:opacity-60"
            >
              {values.map((value) => (
                <option key={value} value={value}>
                  {LABELS[key][value]}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
        <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
          <input type="checkbox" checked={theme.animationEnabled} disabled={disabled} onChange={(event) => updateTheme("animationEnabled", event.target.checked)} className="h-4 w-4 accent-[#801428]" />
          Enable lightweight theme animations
        </label>
        <label className="text-xs font-medium text-stone-700">
          Speed
          <select value={theme.animationSpeed} disabled={disabled || !theme.animationEnabled} onChange={(event) => updateTheme("animationSpeed", event.target.value)} className="ml-2 min-h-9 rounded-lg border border-stone-300 bg-white px-2 text-xs">
            {EVENT_THEME_CHOICES.animationSpeed.map((speed) => <option key={speed} value={speed}>{LABELS.animationSpeed[speed]}</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}

function EventFormDialog({ event, initialTemplate = null, templates = EVENT_TEMPLATES, products, onClose, onSave, onSaveTemplate }) {
  const [form, setForm] = useState(() => createEventForm(event, initialTemplate));
  const [imageFile, setImageFile] = useState(null);
  const [productSearch, setProductSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [imagePreview, setImagePreview] = useState("");
  const existingImageUrl = event?.bannerImageUrl ?? "";
  const filteredProducts = useMemo(() => {
    const query = productSearch.trim().toLocaleLowerCase();
    return query
      ? products.filter((product) =>
          product.name.toLocaleLowerCase().includes(query),
        )
      : products;
  }, [products, productSearch]);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview("");
      return undefined;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const updateField = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const updateTheme = (updater) =>
    setForm((current) => ({
      ...current,
      theme_settings: normalizeEventTheme(
        typeof updater === "function" ? updater(current.theme_settings) : updater,
      ),
    }));
  const handleTemplateChange = (templateKey) => {
    const template = templates.find((item) => item.key === templateKey) ?? getEventTemplate(templateKey);
    setForm((current) => ({
      ...current,
      template_key: templateKey,
      name: templateKey === "custom" ? current.name : template.name,
      name_km: templateKey === "custom" ? current.name_km : template.nameKm,
      description:
        templateKey === "custom" ? current.description : template.description,
      description_km:
        templateKey === "custom"
          ? current.description_km
          : template.descriptionKm,
      theme_settings: normalizeEventTheme(template.theme),
    }));
  };
  const handleImageChange = (file) => {
    setError("");
    try {
      validateEventImage(file);
      setImageFile(file);
    } catch (validationError) {
      setError(validationError.message);
    }
  };
  const handleSubmit = async (eventObject) => {
    eventObject.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave({ form, imageFile });
    } catch (saveError) {
      setError(saveError.message || "Unable to save event.");
    } finally {
      setSaving(false);
    }
  };
  const bannerPreview = imagePreview || existingImageUrl;
  const liveTemplateName =
    form.name || EVENT_TEMPLATES.find((item) => item.key === form.template_key)?.name;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2 sm:p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-form-title"
        className="max-h-[96vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-stone-200 bg-white/95 p-4 backdrop-blur sm:p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#801428]">
              Events &amp; themes
            </p>
            <h2 id="event-form-title" className="mt-1 font-display text-xl font-bold">
              {event ? "Edit event" : initialTemplate ? `Create event from ${typeof initialTemplate === "string" ? getEventTemplate(initialTemplate).name : initialTemplate.name}` : "Create event"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close event editor"
            className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
          <div className="min-w-0 space-y-6">
            <section className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-stone-700 sm:col-span-2">
                Event template
                <select
                  value={form.template_key}
                  onChange={(eventObject) => handleTemplateChange(eventObject.target.value)}
                  disabled={saving}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
                >
                  {templates.map((template) => (
                    <option key={template.key} value={template.key}>
                      {template.name} · {template.nameKm}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-stone-700">
                Event name (English)
                <input
                  required
                  maxLength={120}
                  value={form.name}
                  disabled={saving}
                  onChange={(eventObject) => updateField("name", eventObject.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
                />
              </label>
              <label className="text-sm font-medium text-stone-700">
                Event name (Khmer)
                <input
                  required
                  maxLength={120}
                  lang="km"
                  value={form.name_km}
                  disabled={saving}
                  onChange={(eventObject) => updateField("name_km", eventObject.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
                />
              </label>
              <label className="text-sm font-medium text-stone-700">
                Description (English)
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={form.description}
                  disabled={saving}
                  onChange={(eventObject) => updateField("description", eventObject.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-stone-300 p-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
                />
              </label>
              <label className="text-sm font-medium text-stone-700">
                Description (Khmer)
                <textarea
                  rows={3}
                  maxLength={1000}
                  lang="km"
                  value={form.description_km}
                  disabled={saving}
                  onChange={(eventObject) => updateField("description_km", eventObject.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-stone-300 p-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
                />
              </label>
            </section>

            <section className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-stone-900">Event schedule</h3>
                <p className="mt-1 text-xs text-stone-500">
                  Times use your local timezone. The event theme appears automatically during this window.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-stone-700">
                  Starts at
                  <input
                    type="datetime-local"
                    required
                    value={form.starts_at}
                    disabled={saving}
                    onChange={(eventObject) => updateField("starts_at", eventObject.target.value)}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
                  />
                </label>
                <label className="text-sm font-medium text-stone-700">
                  Ends at
                  <input
                    type="datetime-local"
                    required
                    value={form.ends_at}
                    disabled={saving}
                    onChange={(eventObject) => updateField("ends_at", eventObject.target.value)}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
                  />
                </label>
              </div>
              <label className="flex min-h-12 items-center justify-between gap-4 rounded-xl border border-stone-200 px-4">
                <span>
                  <span className="block text-sm font-medium text-stone-800">
                    Activate or schedule event
                  </span>
                  <span className="text-xs text-stone-500">
                    It becomes visible at the start time and expires automatically.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={form.is_active}
                  disabled={saving}
                  onChange={(eventObject) => updateField("is_active", eventObject.target.checked)}
                  className="h-4 w-4 accent-[#801428]"
                />
              </label>
              <p className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-900">
                Only one enabled event can be scheduled at a time. The database also prevents overlapping active schedules.
              </p>
            </section>

            <section className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-stone-900">Event banner</h3>
                <p className="mt-1 text-xs text-stone-500">
                  Optional JPEG, PNG, WebP, or AVIF image. Maximum {Math.round(MAX_EVENT_IMAGE_SIZE / (1024 * 1024))} MB.
                </p>
              </div>
              <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 px-4 text-sm font-semibold text-stone-700 hover:bg-stone-50">
                <ImagePlus className="h-4 w-4" />
                {imageFile ? "Choose a different banner" : "Upload event banner"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  disabled={saving}
                  onChange={(eventObject) =>
                    handleImageChange(eventObject.target.files?.[0] ?? null)
                  }
                  className="sr-only"
                />
              </label>
              {bannerPreview && (
                <div className="relative overflow-hidden rounded-xl border border-stone-200">
                  <img
                    src={bannerPreview}
                    alt="Event banner preview"
                    className="h-40 w-full object-cover"
                  />
                  {imageFile && (
                    <button
                      type="button"
                      onClick={() => setImageFile(null)}
                      disabled={saving}
                      className="absolute right-2 top-2 rounded-lg bg-white/90 p-2 text-stone-700 shadow"
                      aria-label="Remove selected event banner"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-stone-900">Featured products</h3>
                <p className="mt-1 text-xs text-stone-500">
                  Select published products to feature for this event. Leave empty to use the marketplace’s usual featured products.
                </p>
              </div>
              {products.length > 0 ? (
                <>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                    <input
                      type="search"
                      value={productSearch}
                      onChange={(eventObject) => setProductSearch(eventObject.target.value)}
                      placeholder="Search published products"
                      disabled={saving}
                      className="min-h-10 w-full rounded-xl border border-stone-300 pl-9 pr-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
                    />
                  </div>
                  <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-stone-200 p-2">
                    {filteredProducts.map((product) => (
                      <label
                        key={product.id}
                        className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-stone-50"
                      >
                        <input
                          type="checkbox"
                          checked={form.selected_product_ids.includes(product.id)}
                          disabled={
                            saving ||
                            (!form.selected_product_ids.includes(product.id) &&
                              form.selected_product_ids.length >= 100)
                          }
                          onChange={(eventObject) =>
                            updateField(
                              "selected_product_ids",
                              eventObject.target.checked
                                ? [...form.selected_product_ids, product.id]
                                : form.selected_product_ids.filter(
                                    (id) => id !== product.id,
                                  ),
                            )
                          }
                          className="h-4 w-4 accent-[#801428]"
                        />
                        <span className="truncate text-sm text-stone-700">
                          {product.name}
                        </span>
                      </label>
                    ))}
                    {filteredProducts.length === 0 && (
                      <p className="p-3 text-center text-xs text-stone-500">
                        No matching published products.
                      </p>
                    )}
                  </div>
                  <p className="text-xs text-stone-500">
                    {form.selected_product_ids.length} selected
                  </p>
                </>
              ) : (
                <p className="rounded-xl bg-stone-50 p-3 text-sm text-stone-600">
                  No published products are available to feature.
                </p>
              )}
            </section>

            <ThemeSettingsEditor
              theme={form.theme_settings}
              onChange={updateTheme}
              disabled={saving}
            />
          </div>

          <aside className="min-w-0 space-y-3 lg:sticky lg:top-24 lg:self-start">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">Live preview</h3>
              <p className="mt-1 text-xs text-stone-500">
                Preview updates as you edit the event theme.
              </p>
            </div>
            <EventThemePreview
              theme={form.theme_settings}
              name={liveTemplateName}
              description={form.description}
              imageUrl={bannerPreview}
            />
            {error && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {error}
              </p>
            )}
            <footer className="flex flex-wrap justify-end gap-3 border-t border-stone-200 pt-4">
              {onSaveTemplate && (
                <button type="button" disabled={saving} onClick={() => onSaveTemplate(form)} className="mr-auto min-h-11 rounded-xl border border-[#801428]/30 px-4 text-sm font-semibold text-[#801428] hover:bg-[#801428]/5 disabled:opacity-50">Save as new template</button>
              )}
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="min-h-11 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#801428] px-5 text-sm font-semibold text-white hover:bg-[#6B1021] disabled:cursor-wait disabled:opacity-60"
              >
                {saving ? "Saving…" : event ? "Save changes" : "Create event"}
              </button>
            </footer>
          </aside>
        </form>
      </section>
    </div>
  );
}

function EventPreviewDialog({ event, onClose, onEdit }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-preview-title"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
      >
        <header className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#801428]">
              Event preview · {event.template_key}
            </p>
            <h2 id="event-preview-title" className="mt-1 font-display text-xl font-bold">
              {event.name}
            </h2>
            <p lang="km" className="mt-1 text-sm text-stone-600">{event.name_km}</p>
          </div>
          <button type="button" aria-label="Close preview" onClick={onClose} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100">
            <X className="h-5 w-5" />
          </button>
        </header>
        <EventThemePreview
          theme={event.theme_settings}
          name={event.name}
          description={event.description}
          imageUrl={event.bannerImageUrl}
        />
        <p className="mt-4 text-xs leading-5 text-stone-500">
          {formatEventDate(event.starts_at)} – {formatEventDate(event.ends_at)}
        </p>
        <footer className="mt-5 flex justify-end gap-3 border-t border-stone-200 pt-4">
          <button type="button" onClick={onClose} className="min-h-10 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700">
            Close
          </button>
          <button type="button" onClick={onEdit} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#801428] px-4 text-sm font-semibold text-white">
            <Pencil className="h-4 w-4" />
            Edit event
          </button>
        </footer>
      </section>
    </div>
  );
}

function DeleteEventDialog({ event, deleting, onClose, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-event-title"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
      >
        <h2 id="delete-event-title" className="font-display text-lg font-bold">Delete event?</h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Delete <strong>{event.name}</strong>? This removes its schedule and selected products. Shared banner images are kept while another event uses them.
        </p>
        <footer className="mt-6 flex justify-end gap-3">
          <button type="button" disabled={deleting} onClick={onClose} className="min-h-10 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 disabled:opacity-50">
            Cancel
          </button>
          <button type="button" disabled={deleting} onClick={onConfirm} className="min-h-10 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-50">
            {deleting ? "Deleting…" : "Delete event"}
          </button>
        </footer>
      </section>
    </div>
  );
}

function EventSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="h-56 animate-pulse rounded-2xl border border-stone-200 bg-white p-4">
          <div className="h-28 rounded-xl bg-stone-200" />
          <div className="mt-4 h-4 w-2/3 rounded bg-stone-200" />
          <div className="mt-2 h-3 w-1/2 rounded bg-stone-200" />
        </div>
      ))}
    </div>
  );
}

function AdminEventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [events, setEvents] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [busyEventId, setBusyEventId] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [activatingTemplate, setActivatingTemplate] = useState("");
  const [templates, setTemplates] = useState(EVENT_TEMPLATES.filter((template) => template.key !== "custom"));

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([listAdminEvents(adminSupabase), listEventProducts(adminSupabase), listAdminThemeTemplates(adminSupabase)])
      .then(([eventRows, productRows, templateRows]) => {
        if (active) {
          setEvents(eventRows);
          setProducts(productRows);
          if (templateRows.length) setTemplates(templateRows);
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load events.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    const templateKey = searchParams.get("chooseTemplate");
    if (!templateKey) return;
    const template = templates.find((item) => item.key === templateKey);
    if (!template) return;
    setPreviewTemplate(null);
    setDialog({ type: "create", event: null, templateKey: template });
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, templates]);

  const filteredEvents = useMemo(() => {
    const searched = filterAdminEvents(events, search);
    if (statusFilter === "all") return searched;
    return searched.filter(
      (event) => getEventStatus(event).toLowerCase() === statusFilter,
    );
  }, [events, search, statusFilter]);

  const handleSave = async ({ form, imageFile }) => {
    setError("");
    setNotice(null);
    if (dialog?.event) {
      const result = await updateAdminEvent(
        adminSupabase,
        dialog.event.id,
        form,
        imageFile,
      );
      setNotice({
        type: result.warning ? "warning" : "success",
        message: result.warning
          ? `Event saved. ${result.warning}`
          : "Event updated successfully.",
      });
    } else {
      await createAdminEvent(adminSupabase, form, imageFile);
      setNotice({ type: "success", message: "Event created successfully." });
    }
    setDialog(null);
    setReloadKey((key) => key + 1);
  };

  const handleSaveTemplate = async (form) => {
    try {
      const saved = await saveAdminThemeTemplate(adminSupabase, {
        name: form.name,
        nameKm: form.name_km,
        description: form.description,
        descriptionKm: form.description_km,
        theme: form.theme_settings,
      }, { asNew: true });
      setTemplates((current) => [...current.filter((item) => item.key !== saved.key), saved].sort((a, b) => a.name.localeCompare(b.name)));
      setNotice({ type: "success", message: `${saved.name} saved as a reusable theme template.` });
    } catch (saveError) {
      setError(saveError.message || "Unable to save theme template.");
    }
  };

  const duplicateTemplate = async (template) => {
    try {
      const saved = await saveAdminThemeTemplate(adminSupabase, template, { asNew: true });
      setTemplates((current) => [...current, saved].sort((a, b) => a.name.localeCompare(b.name)));
      setNotice({ type: "success", message: `${saved.name} duplicated as a reusable template.` });
    } catch (saveError) {
      setError(saveError.message || "Unable to duplicate theme template.");
    }
  };

  const activateTemplate = async (template) => {
    if (!window.confirm(`Activate ${template.name} theme on the customer marketplace for the next 24 hours?`)) return;
    setActivatingTemplate(template.key);
    setError("");
    setNotice(null);
    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + 24 * 60 * 60 * 1000);
    try {
      await createAdminEvent(adminSupabase, {
        template_key: template.key,
        name: template.name,
        name_km: template.nameKm,
        description: template.description,
        description_km: template.descriptionKm,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        is_active: true,
        selected_product_ids: [],
        theme_settings: template.theme,
      });
      setNotice({ type: "success", message: `${template.name} theme is live until ${formatEventDate(endsAt)}.` });
      setPreviewTemplate(null);
      setReloadKey((key) => key + 1);
    } catch (activationError) {
      setError(activationError.message || "Unable to activate this theme.");
    } finally {
      setActivatingTemplate("");
    }
  };

  const handleToggleActive = async (event) => {
    setBusyEventId(event.id);
    setError("");
    setNotice(null);
    try {
      await setAdminEventEnabled(adminSupabase, event.id, !event.is_active);
      setNotice({
        type: "success",
        message: event.is_active
          ? "Event deactivated. The default marketplace theme will be used when no other event is active."
          : "Event enabled. It will activate automatically during its scheduled window.",
      });
      setReloadKey((key) => key + 1);
    } catch (statusError) {
      setError(statusError.message || "Unable to update event status.");
    } finally {
      setBusyEventId("");
    }
  };

  const handleActivateNow = async (event) => {
    setBusyEventId(event.id);
    setError("");
    setNotice(null);
    try {
      await activateAdminEventNow(adminSupabase, event.id);
      setNotice({
        type: "success",
        message: "Event activated immediately using the server schedule.",
      });
      setReloadKey((key) => key + 1);
    } catch (activationError) {
      setError(activationError.message || "Unable to activate event now.");
    } finally {
      setBusyEventId("");
    }
  };

  const handleDuplicate = async (event) => {
    setBusyEventId(event.id);
    setError("");
    setNotice(null);
    try {
      await duplicateAdminEvent(adminSupabase, event);
      setNotice({
        type: "success",
        message: "Event duplicated as a disabled draft.",
      });
      setReloadKey((key) => key + 1);
    } catch (duplicateError) {
      setError(duplicateError.message || "Unable to duplicate event.");
    } finally {
      setBusyEventId("");
    }
  };

  const handleDelete = async () => {
    if (!dialog?.event) return;
    setDeleting(true);
    setError("");
    setNotice(null);
    try {
      const warning = await deleteAdminEvent(adminSupabase, dialog.event);
      setDialog(null);
      setNotice({
        type: warning ? "warning" : "success",
        message: warning || "Event deleted successfully.",
      });
      setReloadKey((key) => key + 1);
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete event.");
      setDialog(null);
    } finally {
      setDeleting(false);
    }
  };

  const openEdit = (event) => setDialog({ type: "edit", event });
  const chooseTemplate = (template) => {
    setError("");
    setPreviewTemplate(null);
    setDialog({ type: "create", event: null, templateKey: template });
    setSearchParams({ chooseTemplate: template.key });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#801428]">
            Marketplace content
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Events &amp; Themes
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
            Schedule Cambodian festivals and promotions with one reusable theme system, live preview, and automatically timed activation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDialog({ type: "create", event: null })}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#801428] px-4 text-sm font-semibold text-white hover:bg-[#6B1021]"
        >
          <Plus className="h-4 w-4" />
          Create event
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-medium text-stone-500">Saved events</p>
          <p className="mt-1 text-2xl font-bold text-stone-900">{events.length}</p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-medium text-stone-500">Live now</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {events.filter((event) => getEventStatus(event) === "Live").length}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-medium text-stone-500">Scheduled</p>
          <p className="mt-1 text-2xl font-bold text-blue-700">
            {events.filter((event) => getEventStatus(event) === "Scheduled").length}
          </p>
        </div>
      </div>

      <section aria-labelledby="theme-library-title" className="space-y-4">
        <div>
          <h2 id="theme-library-title" className="font-display text-xl font-bold text-stone-900">Event theme library</h2>
          <p className="mt-1 text-sm text-stone-600">Preview a ready-made customer storefront theme, customize it as a scheduled event, or activate it now for 24 hours.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {templates.map((template) => (
            <article key={template.key} className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
              <div className="h-3" style={{ background: `linear-gradient(90deg, ${template.theme.primaryColor}, ${template.theme.secondaryColor})` }} />
              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-stone-900">{template.name}</h3>
                    <p lang="km" className="mt-0.5 text-xs text-stone-500">{template.nameKm}</p>
                  </div>
                  <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-semibold text-stone-600">Ready</span>
                </div>
                <p className="min-h-10 text-xs leading-5 text-stone-600">{template.description}</p>
                <div className="flex items-center gap-2" aria-label="Theme colors">
                  {[template.theme.primaryColor, template.theme.secondaryColor, template.theme.backgroundColor].map((color) => <span key={color} title={color} className="h-5 w-5 rounded-full border border-black/10" style={{ backgroundColor: color }} />)}
                  <span className="ml-1 text-[11px] text-stone-500">{template.theme.decoration} · {template.theme.buttonStyle}</span>
                </div>
                <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                  <button type="button" onClick={() => setPreviewTemplate(template)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-300 px-3 text-xs font-semibold text-stone-700"><Eye className="h-3.5 w-3.5" />Preview</button>
                  <button type="button" onClick={() => chooseTemplate(template)} aria-label={`Choose ${template.name} theme`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-300 px-3 text-xs font-semibold text-stone-700"><Pencil className="h-3.5 w-3.5" />Choose &amp; customize</button>
                  <button type="button" onClick={() => void duplicateTemplate(template)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-300 px-3 text-xs font-semibold text-stone-700"><Copy className="h-3.5 w-3.5" />Duplicate</button>
                  <button type="button" disabled={Boolean(activatingTemplate)} onClick={() => void activateTemplate(template)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#801428] px-3 text-xs font-semibold text-white disabled:opacity-50"><Power className="h-3.5 w-3.5" />{activatingTemplate === template.key ? "Activating…" : "Activate"}</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {notice && (
        <p
          role="status"
          className={`rounded-xl border p-3 text-sm ${
            notice.type === "warning"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {notice.message}
        </p>
      )}
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <span>{error}</span>
          <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="font-semibold underline underline-offset-2">
            Retry
          </button>
        </div>
      )}

      <section aria-label="Filter events" className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search events"
            placeholder="Search events in English or Khmer"
            className="min-h-11 w-full rounded-xl border border-stone-300 pl-10 pr-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter event status"
          className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-700 outline-none focus:border-[#801428]"
        >
          <option value="all">All statuses</option>
          <option value="live">Live</option>
          <option value="scheduled">Scheduled</option>
          <option value="disabled">Disabled</option>
          <option value="expired">Expired</option>
        </select>
        <p className="text-sm text-stone-500 sm:ml-auto">
          {filteredEvents.length} {filteredEvents.length === 1 ? "event" : "events"}
          {search.trim() && " found"}
        </p>
      </section>

      {loading ? (
        <EventSkeleton />
      ) : events.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <CalendarDays className="mx-auto h-9 w-9 text-stone-400" />
          <h2 className="mt-3 font-display text-lg font-bold text-stone-900">No events yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-stone-600">
            Create an event from a Cambodian holiday or promotion template. Its scheduled theme will be applied to the marketplace automatically.
          </p>
          <button
            type="button"
            onClick={() => setDialog({ type: "create", event: null })}
            className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#801428] px-4 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Create your first event
          </button>
        </section>
      ) : filteredEvents.length === 0 ? (
        <p className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          No events match these filters.
        </p>
      ) : (
        <section aria-label="Events list" className="grid gap-4 lg:grid-cols-2">
          {filteredEvents.map((event) => {
            const status = getEventStatus(event);
            const busy = busyEventId === event.id;
            return (
              <article key={event.id} className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
                <div className="relative h-36 bg-gradient-to-br from-stone-100 to-stone-200">
                  {event.bannerImageUrl ? (
                    <img src={event.bannerImageUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-stone-400">
                      <Sparkles className="h-8 w-8" />
                    </div>
                  )}
                  <div className="absolute left-3 top-3">
                    <EventStatus status={status} />
                  </div>
                  <span className="absolute right-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
                    {getEventTemplate(event.template_key).name}
                  </span>
                </div>
                <div className="space-y-4 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-display text-lg font-bold text-stone-900">{event.name}</h2>
                      <p lang="km" className="mt-0.5 text-sm text-stone-600">{event.name_km}</p>
                      {event.description && (
                        <p className="mt-2 line-clamp-2 text-sm leading-5 text-stone-600">{event.description}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button type="button" aria-label={`Preview ${event.name}`} onClick={() => setDialog({ type: "preview", event })} className="rounded-lg border border-stone-200 p-2 text-stone-600 hover:bg-stone-50">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button type="button" aria-label={`Edit ${event.name}`} onClick={() => openEdit(event)} className="rounded-lg border border-stone-200 p-2 text-stone-600 hover:bg-stone-50">
                        <Pencil className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-xl bg-stone-50 px-3 py-2.5 text-xs text-stone-600">
                    <p className="flex items-center gap-2">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                      <span>{formatEventDate(event.starts_at)} – {formatEventDate(event.ends_at)}</span>
                    </p>
                    <p>{event.selected_product_ids?.length ?? 0} selected featured products</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={busy} onClick={() => status === "Expired" ? openEdit(event) : void handleToggleActive(event)} className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold disabled:opacity-50 ${event.is_active ? "border border-amber-300 text-amber-800 hover:bg-amber-50" : status === "Expired" ? "border border-stone-300 text-stone-700 hover:bg-stone-50" : "bg-emerald-700 text-white hover:bg-emerald-800"}`}>
                        <Power className="h-3.5 w-3.5" />
                        {busy ? "Saving…" : event.is_active ? "Deactivate" : status === "Expired" ? "Edit schedule" : "Activate"}
                      </button>
                      {status === "Scheduled" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleActivateNow(event)}
                          className="min-h-9 rounded-lg border border-[#801428]/30 px-3 text-xs font-semibold text-[#801428] hover:bg-[#801428]/5 disabled:opacity-50"
                        >
                          Activate now
                        </button>
                      )}
                      <button type="button" disabled={busy} onClick={() => void handleDuplicate(event)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-300 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50">
                        <Copy className="h-3.5 w-3.5" />
                        Duplicate
                      </button>
                    </div>
                    <button type="button" aria-label={`Delete ${event.name}`} onClick={() => setDialog({ type: "delete", event })} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-red-700 hover:bg-red-50">
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {dialog?.type === "create" && (
          <EventFormDialog
          initialTemplate={dialog.templateKey}
          templates={templates}
          products={products}
          onClose={() => setDialog(null)}
          onSave={handleSave}
          onSaveTemplate={handleSaveTemplate}
        />
      )}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6">
          <section role="dialog" aria-modal="true" aria-labelledby="library-preview-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <header className="mb-4 flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-[#801428]">Theme template preview</p><h2 id="library-preview-title" className="mt-1 font-display text-xl font-bold">{previewTemplate.name}</h2></div><button type="button" aria-label="Close preview" onClick={() => setPreviewTemplate(null)} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"><X className="h-5 w-5" /></button></header>
            <EventThemePreview theme={previewTemplate.theme} name={previewTemplate.name} description={previewTemplate.description} />
            <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => chooseTemplate(previewTemplate)} className="min-h-10 rounded-xl border border-stone-300 px-4 text-sm font-semibold">Choose this template</button><button type="button" disabled={Boolean(activatingTemplate)} onClick={() => void activateTemplate(previewTemplate)} className="min-h-10 rounded-xl bg-[#801428] px-4 text-sm font-semibold text-white">Activate theme</button></div>
          </section>
        </div>
      )}
      {dialog?.type === "edit" && (
        <EventFormDialog
          event={dialog.event}
          templates={templates}
          products={products}
          onClose={() => setDialog(null)}
          onSave={handleSave}
        />
      )}
      {dialog?.type === "preview" && (
        <EventPreviewDialog
          event={dialog.event}
          onClose={() => setDialog(null)}
          onEdit={() => openEdit(dialog.event)}
        />
      )}
      {dialog?.type === "delete" && (
        <DeleteEventDialog
          event={dialog.event}
          deleting={deleting}
          onClose={() => setDialog(null)}
          onConfirm={() => void handleDelete()}
        />
      )}
    </div>
  );
}

export { AdminEventsPage, EventFormDialog };
