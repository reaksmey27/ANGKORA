import { useState } from "react";
import { ImagePlus, Search, X } from "lucide-react";
import {
  DEFAULT_EVENT_THEME,
  EVENT_TEMPLATES,
  EVENT_THEME_CHOICES,
  getEventTemplate,
  normalizeEventTheme,
} from "../../../utils/eventThemes";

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
              className="mt-1.5 min-h-10 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15 disabled:opacity-60"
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
          <input type="checkbox" checked={theme.animationEnabled} disabled={disabled} onChange={(event) => updateTheme("animationEnabled", event.target.checked)} className="h-4 w-4 accent-[#059669]" />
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
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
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
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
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
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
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
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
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
                  className="mt-1.5 w-full rounded-xl border border-stone-300 p-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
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
                  className="mt-1.5 w-full rounded-xl border border-stone-300 p-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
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
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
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
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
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
                  className="h-4 w-4 accent-[#059669]"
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
                      className="min-h-10 w-full rounded-xl border border-stone-300 pl-9 pr-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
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
                          className="h-4 w-4 accent-[#059669]"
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
                <button type="button" disabled={saving} onClick={() => onSaveTemplate(form)} className="mr-auto min-h-11 rounded-xl border border-[#059669]/30 px-4 text-sm font-semibold text-[#059669] hover:bg-[#059669]/5 disabled:opacity-50">Save as new template</button>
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
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#059669] px-5 text-sm font-semibold text-white hover:bg-[#047857] disabled:cursor-wait disabled:opacity-60"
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

export {
  EventFormDialog,
  EventStatus,
  EventThemePreview,
  formatEventDate,
};
