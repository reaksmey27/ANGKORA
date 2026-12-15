import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  KeyRound,
  Save,
  Search,
  Settings2,
  Store,
  UserRound,
  X,
} from "lucide-react";
import { adminSupabase } from "../../../services/adminSupabase";
import {
  MARKETPLACE_IMAGE_LIMIT,
  MARKETPLACE_IMAGE_TYPES,
  loadAdminMarketplaceSettings,
  saveAdminMarketplaceSettings,
  saveAdminProfile,
  searchMarketplaceProducts,
  updateAdminPassword,
} from "../../../services/adminMarketplaceSettings";
import { reorderAdminCategories } from "../../../services/adminCategories";
import { useAdminAuth } from "../hooks/AdminAuthContext";

function SettingsCard({ icon: Icon, title, description, children }) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <header className="mb-5 flex items-start gap-3">
        <span className="rounded-xl bg-emerald-50 p-2.5 text-[#059669]">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-display text-lg font-semibold text-stone-900">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-5 text-stone-500">{description}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  maxLength,
  required = false,
  disabled = false,
  autoComplete,
}) {
  return (
    <label className="block text-sm font-medium text-stone-700">
      {label}
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        required={required}
        disabled={disabled}
        autoComplete={autoComplete}
        className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-normal text-stone-800 outline-none focus:border-[#059669] focus:ring-2 focus:ring-emerald-100 disabled:bg-stone-100"
      />
    </label>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <label className="block text-sm font-medium text-stone-700">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-normal text-stone-800 outline-none focus:border-[#059669] focus:ring-2 focus:ring-emerald-100"
      >
        {options.map(({ value: optionValue, label: optionLabel }) => (
          <option value={optionValue} key={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

function ToggleField({ label, description, checked, onChange }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-xl border border-stone-200 px-4 py-3">
      <span>
        <span className="block text-sm font-medium text-stone-800">{label}</span>
        <span className="mt-0.5 block text-xs leading-5 text-stone-500">
          {description}
        </span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 shrink-0 accent-[#059669]"
      />
    </label>
  );
}

function ColorField({ label, value, onChange }) {
  return (
    <label className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-stone-200 px-3">
      <span className="text-sm font-medium text-stone-700">{label}</span>
      <span className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          aria-label={label}
          className="h-9 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        <span className="w-20 font-mono text-xs text-stone-500">{value}</span>
      </span>
    </label>
  );
}

function ImagePicker({ label, imageUrl, onSelect, onRemove, helpText }) {
  const accept = [...MARKETPLACE_IMAGE_TYPES.keys()].join(",");
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-stone-700">{label}</p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
          {imageUrl ? (
            <img src={imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus className="h-6 w-6 text-stone-400" />
          )}
        </div>
        <div className="space-y-2">
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-stone-300 px-3 text-sm font-medium text-stone-700 hover:bg-stone-50">
            <ImagePlus className="h-4 w-4" />
            {imageUrl ? "Replace image" : "Upload image"}
            <input
              type="file"
              accept={accept}
              onChange={onSelect}
              className="sr-only"
            />
          </label>
          {imageUrl && (
            <button
              type="button"
              onClick={onRemove}
              className="ml-3 text-xs font-medium text-red-700 hover:underline"
            >
              Remove image
            </button>
          )}
          <p className="max-w-sm text-xs leading-5 text-stone-500">
            {helpText} JPEG, PNG, WebP, or AVIF; maximum{" "}
            {MARKETPLACE_IMAGE_LIMIT / (1024 * 1024)} MB.
          </p>
        </div>
      </div>
    </div>
  );
}

function AdminSettingsPage() {
  const { admin, refreshAdminProfile } = useAdminAuth();
  const [settings, setSettings] = useState(null);
  const [categories, setCategories] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [productResults, setProductResults] = useState([]);
  const [productSearch, setProductSearch] = useState("");
  const [logoFile, setLogoFile] = useState(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [logoPreview, setLogoPreview] = useState("");
  const [avatarFile, setAvatarFile] = useState(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [adminName, setAdminName] = useState(admin?.display_name ?? "");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [loading, setLoading] = useState(true);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [categorySaving, setCategorySaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [productError, setProductError] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [categoryNotice, setCategoryNotice] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");

  useEffect(() => {
    let active = true;
    loadAdminMarketplaceSettings(adminSupabase)
      .then((data) => {
        if (!active) return;
        setSettings(data.settings);
        setCategories(data.categories);
        setFeaturedProducts(data.featuredProducts);
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || "Unable to load marketplace settings.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview("");
      return undefined;
    }
    const url = URL.createObjectURL(logoFile);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview("");
      return undefined;
    }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  useEffect(() => {
    if (!settings || !productSearch.trim()) {
      setProductResults([]);
      setProductError("");
      return undefined;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      searchMarketplaceProducts(adminSupabase, productSearch)
        .then((items) => {
          if (active) setProductResults(items);
        })
        .catch((searchError) => {
          if (active) setProductError(searchError.message || "Product search failed.");
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [productSearch, settings]);

  const selectedProductIds = useMemo(
    () =>
      settings?.featuredProductIds ??
      featuredProducts.filter((product) => product.featured).map((product) => product.id),
    [featuredProducts, settings],
  );
  const visibleProducts = useMemo(() => {
    const byId = new Map();
    for (const product of [...featuredProducts, ...productResults]) {
      byId.set(product.id, product);
    }
    return [...byId.values()];
  }, [featuredProducts, productResults]);

  const updateSettings = (patch) =>
    setSettings((current) => ({ ...current, ...patch }));
  const updateAppearance = (key, value) =>
    setSettings((current) => ({
      ...current,
      appearanceSettings: { ...current.appearanceSettings, [key]: value },
    }));
  const updateSection = (key, value) =>
    setSettings((current) => ({
      ...current,
      homepageSections: { ...current.homepageSections, [key]: value },
    }));

  const handleImageChange = (event, onSelect, setError) => {
    const file = event.currentTarget.files?.[0] ?? null;
    event.currentTarget.value = "";
    if (!file) return;
    const extension = MARKETPLACE_IMAGE_TYPES.get(file.type);
    if (!extension || file.size <= 0 || file.size > MARKETPLACE_IMAGE_LIMIT) {
      setError("Choose a supported image no larger than 5 MB.");
      return;
    }
    setError("");
    onSelect(file);
  };

  const handleSettingsSave = async (event) => {
    event.preventDefault();
    setSettingsSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await saveAdminMarketplaceSettings(
        adminSupabase,
        settings,
        { logoFile, removeLogo },
      );
      setSettings(result.settings);
      setLogoFile(null);
      setRemoveLogo(false);
      setNotice(
        result.warning
          ? `Settings saved. ${result.warning}`
          : "Marketplace settings saved.",
      );
    } catch (saveError) {
      setError(saveError.message || "Unable to save marketplace settings.");
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleCategoryMove = (index, delta) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= categories.length) return;
    setCategories((current) => {
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  };

  const handleCategorySave = async () => {
    setCategorySaving(true);
    setCategoryError("");
    setCategoryNotice("");
    try {
      await reorderAdminCategories(
        adminSupabase,
        categories.map((category) => category.id),
      );
      setCategoryNotice("Category order saved.");
    } catch (saveError) {
      setCategoryError(saveError.message || "Unable to save category order.");
    } finally {
      setCategorySaving(false);
    }
  };

  const handleProfileSave = async (event) => {
    event.preventDefault();
    setProfileSaving(true);
    setProfileError("");
    setProfileNotice("");
    try {
      const result = await saveAdminProfile(adminSupabase, admin, {
        displayName: adminName,
        avatarFile,
        removeAvatar,
      });
      await refreshAdminProfile();
      setAvatarFile(null);
      setRemoveAvatar(false);
      setProfileNotice(
        result.warning
          ? `Profile saved. ${result.warning}`
          : "Admin profile saved.",
      );
    } catch (saveError) {
      setProfileError(saveError.message || "Unable to save admin profile.");
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSave = async (event) => {
    event.preventDefault();
    setPasswordSaving(true);
    setPasswordError("");
    setPasswordNotice("");
    try {
      await updateAdminPassword(adminSupabase, password, passwordConfirm);
      setPassword("");
      setPasswordConfirm("");
      setPasswordNotice("Password updated. Your admin session remains active.");
    } catch (saveError) {
      setPasswordError(saveError.message || "Unable to update password.");
    } finally {
      setPasswordSaving(false);
    }
  };

  if (loading) {
    return (
      <div aria-label="Loading settings" className="space-y-4">
        <div className="h-40 animate-pulse rounded-2xl bg-stone-200" />
        <div className="h-72 animate-pulse rounded-2xl bg-stone-200" />
        <div className="h-56 animate-pulse rounded-2xl bg-stone-200" />
      </div>
    );
  }

  if (!settings) {
    return (
      <section className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
        {error || "Marketplace settings are unavailable."}
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="ml-3 font-semibold underline"
        >
          Reload
        </button>
      </section>
    );
  }

  const logoUrl = logoPreview || (removeLogo ? "" : settings.marketplaceLogoUrl);
  const currentAvatarUrl =
    avatarPreview ||
    (removeAvatar
      ? ""
      : admin?.avatar_path
        ? adminSupabase.storage
            .from("marketplace-assets")
            .getPublicUrl(admin.avatar_path).data?.publicUrl
        : "");

  const toggleFeaturedProduct = (productId) => {
    const selected = new Set(selectedProductIds);
    if (selected.has(productId)) selected.delete(productId);
    else selected.add(productId);
    updateSettings({ featuredProductIds: [...selected] });
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
          Store configuration
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-stone-900 sm:text-3xl">
          Marketplace Settings
        </h1>
        <p className="mt-2 text-sm leading-6 text-stone-500">
          Changes are saved to Supabase and applied to the marketplace on its next refresh.
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      <form onSubmit={handleSettingsSave} className="space-y-5">
        <SettingsCard
          icon={Store}
          title="General"
          description="Marketplace identity, contact details, and default storefront preferences."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <TextField
              label="Marketplace name"
              value={settings.marketplaceName}
              onChange={(value) => updateSettings({ marketplaceName: value })}
              maxLength={100}
              required
            />
            <ImagePicker
              label="Marketplace logo"
              imageUrl={logoUrl}
              onSelect={(event) =>
                handleImageChange(event, setLogoFile, setError)
              }
              onRemove={() => {
                setLogoFile(null);
                setRemoveLogo(true);
              }}
              helpText="Used in the marketplace header. "
            />
            <label className="block text-sm font-medium text-stone-700 lg:col-span-2">
              Marketplace description
              <textarea
                value={settings.marketplaceDescription}
                onChange={(event) =>
                  updateSettings({ marketplaceDescription: event.target.value })
                }
                maxLength={2000}
                rows={3}
                className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#059669] focus:ring-2 focus:ring-emerald-100"
              />
            </label>
            <TextField
              label="Contact email"
              value={settings.contactEmail}
              onChange={(value) => updateSettings({ contactEmail: value })}
              type="email"
              maxLength={254}
            />
            <TextField
              label="Contact phone"
              value={settings.contactPhone}
              onChange={(value) => updateSettings({ contactPhone: value })}
              type="tel"
              maxLength={40}
            />
            <TextField
              label="Telegram username"
              value={settings.contactTelegram}
              onChange={(value) => updateSettings({ contactTelegram: value })}
              placeholder="@CambodiaDeals"
              maxLength={32}
            />
            <SelectField
              label="Currency"
              value={settings.currency}
              onChange={(value) => updateSettings({ currency: value })}
              options={[
                { value: "USD", label: "US Dollar (USD)" },
                { value: "KHR", label: "Cambodian Riel (KHR)" },
              ]}
            />
            {settings.currency === "KHR" && (
              <TextField
                label="KHR per USD"
                value={settings.khrPerUsd ?? ""}
                onChange={(value) =>
                  updateSettings({
                    khrPerUsd: value === "" ? null : Number(value),
                  })
                }
                type="number"
                placeholder="Set your exchange rate"
              />
            )}
            {settings.currency === "KHR" && (
              <p className="text-xs leading-5 text-stone-500 lg:col-span-2">
                Product prices are stored in USD. The marketplace converts their
                display using this admin-entered rate; no live or fixed rate is assumed.
              </p>
            )}
            <SelectField
              label="Default language"
              value={settings.defaultLanguage}
              onChange={(value) =>
                updateSettings({ defaultLanguage: value })
              }
              options={[
                { value: "en", label: "English" },
                { value: "km", label: "Khmer" },
              ]}
            />
            <SelectField
              label="Default theme"
              value={settings.defaultTheme}
              onChange={(value) => updateSettings({ defaultTheme: value })}
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
            />
          </div>
        </SettingsCard>

        <SettingsCard
          icon={Settings2}
          title="Appearance"
          description="Set default colors and visual styles. An active scheduled event theme takes precedence."
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <ColorField
              label="Primary color"
              value={settings.primaryColor}
              onChange={(value) => updateSettings({ primaryColor: value })}
            />
            <ColorField
              label="Secondary color"
              value={settings.secondaryColor}
              onChange={(value) => updateSettings({ secondaryColor: value })}
            />
            <ColorField
              label="Background color"
              value={settings.backgroundColor}
              onChange={(value) => updateSettings({ backgroundColor: value })}
            />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Homepage layout"
              value={settings.appearanceSettings.homepageLayout}
              onChange={(value) => updateAppearance("homepageLayout", value)}
              options={[
                { value: "standard", label: "Standard" },
                { value: "wide", label: "Wide" },
                { value: "compact", label: "Compact" },
              ]}
            />
            <SelectField
              label="Button style"
              value={settings.appearanceSettings.buttonStyle}
              onChange={(value) => updateAppearance("buttonStyle", value)}
              options={[
                { value: "rounded", label: "Rounded" },
                { value: "pill", label: "Pill" },
                { value: "square", label: "Square" },
              ]}
            />
            <SelectField
              label="Product card style"
              value={settings.appearanceSettings.productCardStyle}
              onChange={(value) => updateAppearance("productCardStyle", value)}
              options={[
                { value: "standard", label: "Standard" },
                { value: "outlined", label: "Outlined" },
                { value: "elevated", label: "Elevated" },
              ]}
            />
            <SelectField
              label="Category card style"
              value={settings.appearanceSettings.categoryCardStyle}
              onChange={(value) =>
                updateAppearance("categoryCardStyle", value)
              }
              options={[
                { value: "standard", label: "Standard" },
                { value: "tiles", label: "Tiles" },
                { value: "image", label: "Image" },
              ]}
            />
          </div>
        </SettingsCard>

        <SettingsCard
          icon={Store}
          title="Homepage"
          description="Control homepage sections, featured products, banners, and category order."
        >
          <div className="space-y-3">
            <ToggleField
              label="Hero section"
              description="Show the homepage hero carousel."
              checked={settings.homepageSections.heroBanner}
              onChange={(value) => updateSection("heroBanner", value)}
            />
            <ToggleField
              label="Categories section"
              description="Show category shortcuts on the homepage."
              checked={settings.homepageSections.categories}
              onChange={(value) => updateSection("categories", value)}
            />
            <ToggleField
              label="Featured products section"
              description="Show the selected or catalog-featured products."
              checked={settings.homepageSections.featuredProducts}
              onChange={(value) => updateSection("featuredProducts", value)}
            />
            <ToggleField
              label="Homepage banners"
              description="Show enabled promotional and event banners in the hero carousel."
              checked={settings.showHomepageBanners}
              onChange={(value) =>
                updateSettings({ showHomepageBanners: value })
              }
            />
          </div>

          <div className="mt-6 border-t border-stone-200 pt-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-stone-800">
                  Featured products
                </h3>
                <p className="mt-1 text-xs leading-5 text-stone-500">
                  Choose published products to feature, or use each product’s Featured flag.
                </p>
              </div>
              {settings.featuredProductIds !== null && (
                <button
                  type="button"
                  onClick={() => updateSettings({ featuredProductIds: null })}
                  className="min-h-9 self-start rounded-lg border border-stone-300 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 sm:self-auto"
                >
                  Use product Featured flags
                </button>
              )}
            </div>
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
                placeholder="Search published products"
                aria-label="Search published products"
                className="min-h-11 w-full rounded-xl border border-stone-300 pl-10 pr-10 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-emerald-100"
              />
              {productSearch && (
                <button
                  type="button"
                  onClick={() => setProductSearch("")}
                  aria-label="Clear product search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            {productError && (
              <p role="alert" className="mt-2 text-xs text-red-700">
                {productError}
              </p>
            )}
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto rounded-xl border border-stone-200 p-2">
              {visibleProducts.length ? (
                visibleProducts.map((product) => (
                  <label
                    key={product.id}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 hover:bg-stone-50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedProductIds.includes(product.id)}
                      onChange={() => toggleFeaturedProduct(product.id)}
                      className="h-4 w-4 accent-[#059669]"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm text-stone-800">
                      {product.name}
                    </span>
                    {!product.is_published && (
                      <span className="text-xs text-amber-700">Draft</span>
                    )}
                  </label>
                ))
              ) : (
                <p className="p-4 text-center text-sm text-stone-500">
                  {productSearch
                    ? "No published products match this search."
                    : "No products are currently marked as featured."}
                </p>
              )}
            </div>
            <p className="mt-2 text-xs text-stone-500">
              {settings.featuredProductIds === null
                ? "Using product Featured flags."
                : `${selectedProductIds.length} selected product${selectedProductIds.length === 1 ? "" : "s"}.`}
            </p>
          </div>

          <div className="mt-6 border-t border-stone-200 pt-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-stone-800">
                  Category order
                </h3>
                <p className="mt-1 text-xs leading-5 text-stone-500">
                  This order is shared with the marketplace category lists.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCategorySave}
                disabled={categorySaving || !categories.length}
                className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-stone-300 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {categorySaving ? "Saving…" : "Save category order"}
              </button>
            </div>
            {categoryError && (
              <p role="alert" className="mt-3 text-sm text-red-700">
                {categoryError}
              </p>
            )}
            {categoryNotice && (
              <p role="status" className="mt-3 text-sm text-emerald-700">
                {categoryNotice}
              </p>
            )}
            {categories.length ? (
              <ol className="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200">
                {categories.map((category, index) => (
                  <li
                    key={category.id}
                    className="flex min-h-12 items-center gap-3 px-3"
                  >
                    <span className="w-6 text-xs tabular-nums text-stone-400">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-stone-800">
                      {category.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCategoryMove(index, -1)}
                      disabled={index === 0 || categorySaving}
                      aria-label={`Move ${category.name} up`}
                      className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCategoryMove(index, 1)}
                      disabled={index === categories.length - 1 || categorySaving}
                      aria-label={`Move ${category.name} down`}
                      className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-stone-300 p-4 text-sm text-stone-500">
                No categories have been created.
              </p>
            )}
          </div>
        </SettingsCard>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={settingsSaving}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#059669] px-5 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {settingsSaving ? "Saving settings…" : "Save marketplace settings"}
          </button>
        </div>
      </form>

      <SettingsCard
        icon={UserRound}
        title="Admin Profile"
        description="Manage your administrator display name, profile photo, and sign-in security."
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleProfileSave} className="space-y-4">
            {profileError && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
                {profileError}
              </p>
            )}
            {profileNotice && (
              <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
                {profileNotice}
              </p>
            )}
            <TextField
              label="Admin name"
              value={adminName}
              onChange={setAdminName}
              maxLength={120}
              required
            />
            <TextField
              label="Admin email"
              value={admin?.email ?? ""}
              onChange={() => {}}
              disabled
              type="email"
            />
            <ImagePicker
              label="Profile picture"
              imageUrl={currentAvatarUrl}
              onSelect={(event) =>
                handleImageChange(event, setAvatarFile, setProfileError)
              }
              onRemove={() => {
                setAvatarFile(null);
                setRemoveAvatar(true);
              }}
              helpText="Visible in the admin dashboard. "
            />
            <button
              type="submit"
              disabled={profileSaving}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-stone-300 px-4 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {profileSaving ? "Saving profile…" : "Save admin profile"}
            </button>
          </form>

          <form onSubmit={handlePasswordSave} className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-stone-800">
              <KeyRound className="h-4 w-4 text-[#059669]" />
              Change password
            </div>
            <p className="text-xs leading-5 text-stone-500">
              A new password must be at least 12 characters. Your current session
              remains active after the change.
            </p>
            {passwordError && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
                {passwordError}
              </p>
            )}
            {passwordNotice && (
              <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
                {passwordNotice}
              </p>
            )}
            <TextField
              label="New password"
              value={password}
              onChange={setPassword}
              type="password"
              autoComplete="new-password"
              required
            />
            <TextField
              label="Confirm new password"
              value={passwordConfirm}
              onChange={setPasswordConfirm}
              type="password"
              autoComplete="new-password"
              required
            />
            <button
              type="submit"
              disabled={passwordSaving}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-stone-300 px-4 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              {passwordSaving ? "Updating password…" : "Update password"}
            </button>
          </form>
        </div>
      </SettingsCard>
    </div>
  );
}

export { AdminSettingsPage };
