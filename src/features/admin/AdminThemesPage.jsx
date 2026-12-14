import { useCallback, useEffect, useState } from "react";
import { Check, LoaderCircle, Palette } from "lucide-react";
import { adminSupabase } from "../../services/adminSupabase";
import {
  getSelectedMarketplaceTheme,
  listAdminThemeTemplates,
  selectMarketplaceTheme,
} from "../../services/adminThemeTemplates";

const THEME_ART = {
  default: { icon: "🏠", description: "Clean and modern", color: "#64748B" },
  christmas: { icon: "🎄", description: "Snowfall and Christmas decorations", color: "#16834A" },
  "khmer-new-year": { icon: "🇰🇭", description: "Traditional Khmer style", color: "#D99A2B" },
  "pchum-ben": { icon: "🪷", description: "Lotus and traditional decorations", color: "#A88B52" },
  "water-festival": { icon: "🛶", description: "Water and boat decorations", color: "#258FC8" },
  "valentines-day": { icon: "❤️", description: "Hearts and romantic colors", color: "#E65B87" },
  "new-year": { icon: "🎆", description: "Fireworks and celebration", color: "#8757CC" },
  "black-friday": { icon: "🖤", description: "Black and yellow sale style", color: "#D5AA00" },
  "womens-day": { icon: "💜", description: "Purple and rose celebration", color: "#A34BC2" },
  "independence-day": { icon: "🇰🇭", description: "Cambodian celebration colors", color: "#3458A4" },
  "back-to-school": { icon: "🎒", description: "Fresh school-year style", color: "#3879CE" },
  halloween: { icon: "🎃", description: "Halloween colors and decorations", color: "#C66B20" },
  "summer-sale": { icon: "☀️", description: "Bright summer sale style", color: "#18A2A4" },
};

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
        <div className="grid gap-4 sm:grid-cols-2" aria-label="Loading themes">
          {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-48 animate-pulse rounded-2xl border border-stone-200 bg-white" />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {themes.map((theme) => {
            const art = THEME_ART[theme.key] ?? { icon: "✨", description: theme.description || "Custom marketplace style", color: theme.theme.primaryColor };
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
                className={`group relative min-w-0 rounded-2xl border bg-white p-3.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-wait disabled:opacity-75 ${isSelected ? "border-2 border-emerald-600 shadow-sm" : "border-stone-200"}`}
              >
                <span className="flex h-24 items-center justify-center rounded-xl text-4xl" style={{ backgroundColor: art.color }} aria-hidden="true">{isSaving ? <LoaderCircle className="h-8 w-8 animate-spin text-white" /> : art.icon}</span>
                <span className="mt-3 flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-lg font-semibold text-stone-900">{theme.name}</span>
                    {theme.nameKm && <span lang="km" className="mt-0.5 block truncate text-xs text-stone-500">{theme.nameKm}</span>}
                  </span>
                  {isSelected && <span className="mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white" aria-label="Selected"><Check className="h-4 w-4" /></span>}
                </span>
                <span className="mt-2 block min-h-5 text-sm text-stone-600">{art.description || theme.description}</span>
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
