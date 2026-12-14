import { useCallback, useEffect, useState } from "react";
import { Check, LoaderCircle, Palette } from "lucide-react";
import { adminSupabase } from "../../../services/adminSupabase";
import {
  getSelectedMarketplaceTheme,
  listAdminThemeTemplates,
  selectMarketplaceTheme,
} from "../../../services/adminThemeTemplates";

const THEME_ART = {
  default: { icon: "🏠", description: "Clean and modern" },
  christmas: { icon: "🎄", description: "Snowfall, lights, and gifts" },
  "khmer-new-year": { icon: "🇰🇭", description: "Traditional Khmer patterns and water celebration" },
  "pchum-ben": { icon: "🪷", description: "Lotus details and a calm atmosphere" },
  "water-festival": { icon: "🛶", description: "River waves and boat-racing details" },
  "valentines-day": { icon: "❤️", description: "Romantic hearts and rose accents" },
  "new-year": { icon: "🎆", description: "Fireworks, stars, and celebration" },
  "black-friday": { icon: "🖤", description: "High-contrast sale styling" },
  "womens-day": { icon: "💜", description: "Purple and floral celebration" },
  "independence-day": { icon: "🇰🇭", description: "Cambodian celebration colors" },
  "back-to-school": { icon: "🎒", description: "Fresh school-year styling" },
  halloween: { icon: "🎃", description: "Playful Halloween accents" },
  "summer-sale": { icon: "☀️", description: "Bright summer and water details" },
};

function ThemePreview({ theme, art }) {
  const palette = theme.theme;
  return (
    <span
      className="block overflow-hidden rounded-xl border border-black/5 p-2.5"
      style={{ backgroundColor: palette.backgroundColor, color: palette.textColor }}
      aria-hidden="true"
    >
      <span className="flex h-5 items-center gap-1.5 px-0.5">
        <span className="grid h-4 w-4 place-items-center rounded-md text-[9px] text-white" style={{ backgroundColor: palette.primaryColor }}>C</span>
        <span className="h-1.5 w-16 rounded-full bg-current opacity-60" />
        <span className="ml-auto flex gap-1">
          <span className="h-2 w-2 rounded-full bg-current opacity-20" />
          <span className="h-2 w-2 rounded-full bg-current opacity-20" />
        </span>
      </span>
      <span
        className="relative mt-2 flex h-[3.65rem] items-center justify-between overflow-hidden rounded-lg px-3 text-white"
        style={{ background: `linear-gradient(115deg, ${palette.primaryColor}, ${palette.secondaryColor})` }}
      >
        <span className="relative z-10 max-w-[65%]">
          <span className="block text-[9px] font-semibold opacity-80">CAMBODIA DEALS</span>
          <span className="mt-0.5 block text-xs font-bold">Seasonal offers</span>
        </span>
        <span className="relative z-10 text-3xl drop-shadow-sm">{art.icon}</span>
        <span className="absolute -right-3 -top-5 h-16 w-16 rounded-full border border-white/20" />
        <span className="absolute -bottom-8 right-10 h-16 w-16 rounded-full border border-white/20" />
      </span>
      <span className="mt-2 flex items-center gap-1.5">
        <span className="h-5 w-12 rounded-full" style={{ backgroundColor: palette.primaryColor }} />
        <span className="h-5 w-10 rounded-full border border-current/10 bg-white/70" />
        <span className="ml-auto flex items-center gap-1 rounded-md px-1.5 py-1 text-[9px] font-bold text-white" style={{ backgroundColor: palette.primaryColor }}>
          {theme.key === "black-friday" ? "SALE" : "SHOP"}
        </span>
      </span>
    </span>
  );
}

function AdminThemesPage() {
  const [themes, setThemes] = useState([]);
  const [selectedKey, setSelectedKey] = useState("default");
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [error, setError] = useState("");

  const loadThemes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [rows, selected] = await Promise.all([
        listAdminThemeTemplates(adminSupabase),
        getSelectedMarketplaceTheme(adminSupabase),
      ]);
      setThemes(rows);
      setSelectedKey(selected);
    } catch (loadError) {
      setError(loadError.message || "Unable to load marketplace themes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadThemes(); }, [loadThemes]);

  const chooseTheme = async (theme) => {
    if (savingKey || theme.key === selectedKey) return;
    setSavingKey(theme.key);
    setError("");
    try {
      await selectMarketplaceTheme(adminSupabase, theme.key);
      setSelectedKey(theme.key);
    } catch (selectError) {
      setError(selectError.message || "Unable to apply this theme.");
    } finally {
      setSavingKey("");
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#059669]">Customer storefront</p>
        <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">Themes</h1>
        <p className="mt-2 text-sm leading-6 text-stone-600">Click a theme to instantly change the entire marketplace. Your choice is saved automatically.</p>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error} <button type="button" onClick={() => void loadThemes()} className="ml-2 font-semibold underline">Retry</button></p>}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading themes">
          {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-64 animate-pulse rounded-2xl border border-stone-200 bg-white" />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {themes.map((theme) => {
            const art = THEME_ART[theme.key] ?? { icon: "✨", description: theme.description || "Custom marketplace style" };
            const isSelected = selectedKey === theme.key;
            const isSaving = savingKey === theme.key;
            return (
              <button
                key={theme.key}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${theme.name}${isSelected ? ", currently selected" : ", select theme"}`}
                disabled={Boolean(savingKey)}
                onClick={() => void chooseTheme(theme)}
                className={`group relative min-w-0 rounded-2xl border bg-white p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-wait disabled:opacity-75 ${isSelected ? "border-2 border-emerald-600 shadow-md shadow-emerald-900/10" : "border-stone-200"}`}
              >
                <span className="relative block">
                  <ThemePreview theme={theme} art={art} />
                  {isSaving && <span className="absolute inset-0 grid place-items-center rounded-xl bg-white/75 text-emerald-700"><LoaderCircle className="h-7 w-7 animate-spin" /></span>}
                </span>
                <span className="mt-3 flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-lg font-semibold text-stone-900">{theme.name}</span>
                    {theme.nameKm && <span lang="km" className="mt-0.5 block truncate text-xs text-stone-500">{theme.nameKm}</span>}
                  </span>
                  {isSelected && <span className="mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white" aria-label="Selected"><Check className="h-4 w-4" /></span>}
                </span>
                <span className="mt-2 block min-h-10 text-sm leading-5 text-stone-600">{art.description || theme.description}</span>
                {isSaving && <span className="mt-2 block text-xs font-medium text-emerald-700">Applying theme…</span>}
              </button>
            );
          })}
        </div>
      )}

      {!loading && selectedKey && <p role="status" className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800"><Palette className="h-4 w-4" />Selected: {themes.find((theme) => theme.key === selectedKey)?.name ?? selectedKey}</p>}
    </div>
  );
}

export { AdminThemesPage };
