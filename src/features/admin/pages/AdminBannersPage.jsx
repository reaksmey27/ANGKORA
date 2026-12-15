import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  ImagePlus,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { adminSupabase } from "../../../services/adminSupabase";
import {
  BANNER_IMAGE_TYPES,
  createAdminBanner,
  deleteAdminBanner,
  filterAdminBanners,
  isBannerVisibleAt,
  listAdminBanners,
  MAX_BANNER_IMAGE_SIZE,
  reorderAdminBanners,
  setAdminBannerEnabled,
  updateAdminBanner,
  validateBannerImage,
} from "../../../services/adminBanners";

function toLocalDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function getBannerStatus(banner) {
  if (!banner.is_active) return "Disabled";
  const now = Date.now();
  if (banner.starts_at && new Date(banner.starts_at).getTime() > now) {
    return "Scheduled";
  }
  if (banner.ends_at && new Date(banner.ends_at).getTime() <= now) {
    return "Expired";
  }
  return isBannerVisibleAt(banner) ? "Live" : "Unavailable";
}

function BannerImagePreview({ url, alt = "", className = "" }) {
  return (
    <div
      className={`flex items-center justify-center overflow-hidden bg-stone-100 ${className}`}
    >
      {url ? (
        <img src={url} alt={alt} className="h-full w-full object-cover" />
      ) : (
        <ImagePlus className="h-7 w-7 text-stone-400" />
      )}
    </div>
  );
}

function BannerFormDialog({ banner, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    title: banner?.title ?? "",
    title_km: banner?.title_km ?? "",
    description: banner?.description ?? "",
    destination_url: banner?.destination_url ?? "",
    starts_at: toLocalDateTime(banner?.starts_at),
    ends_at: toLocalDateTime(banner?.ends_at),
    is_active: banner?.is_active ?? true,
  }));
  const [desktopFile, setDesktopFile] = useState(null);
  const [mobileFile, setMobileFile] = useState(null);
  const [previews, setPreviews] = useState({ desktop: "", mobile: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const desktop = desktopFile ? URL.createObjectURL(desktopFile) : "";
    const mobile = mobileFile ? URL.createObjectURL(mobileFile) : "";
    setPreviews({ desktop, mobile });
    return () => {
      if (desktop) URL.revokeObjectURL(desktop);
      if (mobile) URL.revokeObjectURL(mobile);
    };
  }, [desktopFile, mobileFile]);

  const handleImageChange = (kind) => (event) => {
    const selected = event.currentTarget.files?.[0] ?? null;
    event.currentTarget.value = "";
    if (!selected) return;
    try {
      validateBannerImage(selected, kind);
      (kind === "Desktop" ? setDesktopFile : setMobileFile)(selected);
      setError("");
    } catch (fileError) {
      (kind === "Desktop" ? setDesktopFile : setMobileFile)(null);
      setError(fileError.message);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    try {
      validateBannerImage(desktopFile, "Desktop", !banner);
      validateBannerImage(mobileFile, "Mobile", !banner);
      setSaving(true);
      await onSave({ form, desktopFile, mobileFile });
    } catch (saveError) {
      setError(saveError.message || "Unable to save banner.");
      setSaving(false);
    }
  };

  const acceptedTypes = [...BANNER_IMAGE_TYPES].join(",");
  const desktopImage = previews.desktop || banner?.desktopImageUrl || "";
  const mobileImage = previews.mobile || banner?.mobileImageUrl || "";
  const imageSizeLimit = MAX_BANNER_IMAGE_SIZE / (1024 * 1024);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="banner-form-title"
        className="max-h-[95vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4 sm:px-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
              Homepage banner
            </p>
            <h2
              id="banner-form-title"
              className="mt-1 font-display text-xl font-bold"
            >
              {banner ? "Edit banner" : "Add banner"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close banner form"
            className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-7">
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              {error}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-stone-700">
              Banner title (English) *
              <input
                required
                maxLength={120}
                disabled={saving}
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                placeholder="e.g. Cambodia Deals"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Banner title (Khmer) *
              <input
                required
                maxLength={120}
                disabled={saving}
                lang="km"
                value={form.title_km}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    title_km: event.target.value,
                  }))
                }
                placeholder="ចំណងជើងបដាជាភាសាខ្មែរ"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </label>
          </div>

          <label className="block text-sm font-medium text-stone-700">
            Banner description
            <textarea
              maxLength={500}
              disabled={saving}
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              rows={3}
              placeholder="A short message shown on the homepage banner"
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
            />
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Destination URL (optional)
            <input
              type="text"
              maxLength={2048}
              disabled={saving}
              value={form.destination_url}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  destination_url: event.target.value,
                }))
              }
              placeholder="https://example.com or /products"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
            />
          </label>

          <section aria-label="Banner images" className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-stone-800">
                Banner images
              </h3>
              <p className="mt-1 text-xs text-stone-500">
                Use a wide desktop image and a portrait mobile image. JPEG,
                PNG, WebP, or AVIF, up to {imageSizeLimit} MB each.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                {
                  kind: "Desktop",
                  file: desktopFile,
                  image: desktopImage,
                  onChange: handleImageChange("Desktop"),
                  className: "aspect-[16/7]",
                  setFile: setDesktopFile,
                },
                {
                  kind: "Mobile",
                  file: mobileFile,
                  image: mobileImage,
                  onChange: handleImageChange("Mobile"),
                  className: "mx-auto aspect-[9/16] max-h-64 w-36",
                  setFile: setMobileFile,
                },
              ].map((image) => (
                <div
                  key={image.kind}
                  className="space-y-2 rounded-xl border border-stone-200 p-3"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-stone-600">
                    {image.kind} image *
                  </p>
                  <BannerImagePreview
                    url={image.image}
                    className={`${image.className} rounded-lg border border-stone-100`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-stone-300 px-3 text-xs font-medium text-stone-700 hover:bg-stone-50">
                      <ImagePlus className="h-4 w-4" />
                      {image.image ? "Replace image" : "Choose image"}
                      <input
                        type="file"
                        accept={acceptedTypes}
                        onChange={image.onChange}
                        disabled={saving}
                        className="sr-only"
                      />
                    </label>
                    {image.file && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => image.setFile(null)}
                        className="text-xs font-medium text-red-700 hover:underline"
                      >
                        Remove selection
                      </button>
                    )}
                  </div>
                  {image.file && (
                    <p className="truncate text-xs text-stone-500">
                      {image.file.name}
                    </p>
                  )}
                  {!banner && !image.file && (
                    <p className="text-xs text-amber-700">
                      Select a {image.kind.toLowerCase()} image to create this
                      banner.
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section aria-label="Banner schedule" className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-stone-800">
                Schedule visibility
              </h3>
              <p className="mt-1 text-xs text-stone-500">
                Leave either date blank for an open-ended schedule. Times use
                your local timezone.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-stone-700">
                Starts at (optional)
                <input
                  type="datetime-local"
                  disabled={saving}
                  value={form.starts_at}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      starts_at: event.target.value,
                    }))
                  }
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                />
              </label>
              <label className="text-sm font-medium text-stone-700">
                Ends at (optional)
                <input
                  type="datetime-local"
                  disabled={saving}
                  value={form.ends_at}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      ends_at: event.target.value,
                    }))
                  }
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                />
              </label>
            </div>
          </section>

          <label className="flex min-h-12 items-center justify-between gap-4 rounded-xl border border-stone-200 px-4">
            <span>
              <span className="block text-sm font-medium text-stone-800">
                Enable banner
              </span>
              <span className="text-xs text-stone-500">
                Scheduled banners display only during their active window.
              </span>
            </span>
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  is_active: event.target.checked,
                }))
              }
              disabled={saving}
              className="h-4 w-4 accent-[#059669]"
            />
          </label>

          <footer className="flex flex-wrap justify-end gap-3 border-t border-stone-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-11 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 rounded-xl bg-[#059669] px-5 text-sm font-semibold text-white hover:bg-[#047857] disabled:cursor-wait disabled:opacity-60"
            >
              {saving ? "Saving…" : banner ? "Save changes" : "Create banner"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function BannerPreviewDialog({ banner, onClose, onEdit }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="banner-preview-title"
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 p-5 sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
              Banner preview
            </p>
            <h2
              id="banner-preview-title"
              className="mt-1 font-display text-xl font-bold"
            >
              {banner.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close banner preview"
            className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="grid gap-5 px-5 sm:grid-cols-[1fr_auto] sm:px-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-stone-500">Desktop view</p>
            <BannerImagePreview
              url={banner.desktopImageUrl}
              alt={banner.title}
              className="aspect-[16/7] rounded-xl border border-stone-200"
            />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-stone-500">Mobile view</p>
            <BannerImagePreview
              url={banner.mobileImageUrl}
              alt={banner.title}
              className="mx-auto aspect-[9/16] max-h-72 w-40 rounded-xl border border-stone-200"
            />
          </div>
        </div>
        <div className="space-y-2 px-5 py-4 sm:px-6">
          <p lang="km" className="text-lg text-stone-800">
            {banner.title_km}
          </p>
          {banner.description && (
            <p className="text-sm text-stone-600">{banner.description}</p>
          )}
          {banner.destination_url && (
            <p className="break-all text-xs text-[#059669]">
              {banner.destination_url}
            </p>
          )}
        </div>
        <footer className="flex justify-end gap-3 border-t border-stone-200 p-5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
          >
            <Pencil className="h-4 w-4" />
            Edit banner
          </button>
        </footer>
      </section>
    </div>
  );
}

function DeleteBannerDialog({ banner, deleting, onClose, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-banner-title"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
      >
        <h2 id="delete-banner-title" className="font-display text-lg font-bold">
          Delete banner?
        </h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Delete <strong>{banner.title}</strong> and its desktop/mobile images?
          This cannot be undone.
        </p>
        <footer className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="min-h-10 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="min-h-10 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
          >
            {deleting ? "Deleting…" : "Delete banner"}
          </button>
        </footer>
      </section>
    </div>
  );
}

function DeleteSelectedBannersDialog({ count, deleting, onClose, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-selected-banners-title"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
      >
        <h2 id="delete-selected-banners-title" className="font-display text-lg font-bold">
          Delete {count} selected banners?
        </h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Their desktop and mobile images will also be removed. This cannot be undone.
        </p>
        <footer className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="min-h-10 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="min-h-10 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
          >
            {deleting ? "Deleting…" : `Delete ${count} banners`}
          </button>
        </footer>
      </section>
    </div>
  );
}

function BannerSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="h-52 animate-pulse rounded-2xl border border-stone-200 bg-white p-4"
        >
          <div className="h-28 rounded-xl bg-stone-200" />
          <div className="mt-4 h-4 w-2/3 rounded bg-stone-200" />
          <div className="mt-2 h-3 w-1/2 rounded bg-stone-200" />
        </div>
      ))}
    </div>
  );
}

function AdminBannersPage() {
  const [banners, setBanners] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingOrder, setSavingOrder] = useState(false);
  const [savingBannerId, setSavingBannerId] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkSaving, setBulkSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    listAdminBanners(adminSupabase)
      .then((result) => {
        if (active) setBanners(result);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load banners.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const filteredBanners = useMemo(
    () => filterAdminBanners(banners, search),
    [banners, search],
  );
  const selectedBanners = filteredBanners.filter((banner) =>
    selectedIds.has(banner.id),
  );
  const allBannersSelected =
    filteredBanners.length > 0 &&
    filteredBanners.every((banner) => selectedIds.has(banner.id));
  const someBannersSelected = filteredBanners.some((banner) =>
    selectedIds.has(banner.id),
  );

  useEffect(() => {
    setSelectedIds(new Set());
  }, [search]);

  const toggleBannerSelection = (bannerId, selected) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (selected) next.add(bannerId);
      else next.delete(bannerId);
      return next;
    });
  };

  const toggleFilteredSelection = (selected) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      filteredBanners.forEach(({ id }) => {
        if (selected) next.add(id);
        else next.delete(id);
      });
      return next;
    });
  };

  const handleSave = async ({ form, desktopFile, mobileFile }) => {
    setError("");
    setNotice(null);
    const payload = {
      ...form,
      starts_at: form.starts_at
        ? new Date(form.starts_at).toISOString()
        : null,
      ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
    };
    if (dialog.banner) {
      const result = await updateAdminBanner(
        adminSupabase,
        dialog.banner.id,
        payload,
        desktopFile,
        mobileFile,
      );
      setNotice({
        type: result.warning ? "warning" : "success",
        message: result.warning
          ? `Banner saved. ${result.warning}`
          : "Banner updated successfully.",
      });
    } else {
      await createAdminBanner(
        adminSupabase,
        payload,
        desktopFile,
        mobileFile,
      );
      setNotice({ type: "success", message: "Banner created successfully." });
    }
    setDialog(null);
    setReloadKey((key) => key + 1);
  };

  const handleToggleActive = async (banner) => {
    setSavingBannerId(banner.id);
    setError("");
    setNotice(null);
    try {
      await setAdminBannerEnabled(
        adminSupabase,
        banner.id,
        !banner.is_active,
      );
      setNotice({
        type: "success",
        message: banner.is_active ? "Banner disabled." : "Banner enabled.",
      });
      setReloadKey((key) => key + 1);
    } catch (statusError) {
      setError(statusError.message || "Unable to update banner status.");
    } finally {
      setSavingBannerId("");
    }
  };

  const handleBulkToggleActive = async (isActive) => {
    const matching = selectedBanners.filter(
      (banner) => banner.is_active !== isActive,
    );
    if (matching.length === 0) return;
    setBulkSaving(true);
    setError("");
    setNotice(null);
    const results = await Promise.allSettled(
      matching.map((banner) =>
        setAdminBannerEnabled(adminSupabase, banner.id, isActive),
      ),
    );
    const updatedCount = results.filter((result) => result.status === "fulfilled").length;
    const failedCount = results.length - updatedCount;
    setSelectedIds(new Set());
    setReloadKey((key) => key + 1);
    if (updatedCount > 0) {
      setNotice({
        type: "success",
        message: `${updatedCount} banner${updatedCount === 1 ? "" : "s"} ${isActive ? "enabled" : "disabled"}.`,
      });
    }
    if (failedCount) {
      setError(`${failedCount} selected banner${failedCount === 1 ? "" : "s"} could not be updated.`);
    }
    setBulkSaving(false);
  };

  const handleDeleteSelected = async () => {
    if (dialog?.type !== "bulk-delete") return;
    setDeleting(true);
    setError("");
    setNotice(null);
    const results = await Promise.allSettled(
      dialog.banners.map((banner) => deleteAdminBanner(adminSupabase, banner)),
    );
    const deletedCount = results.filter((result) => result.status === "fulfilled").length;
    const failedCount = results.length - deletedCount;
    const cleanupWarnings = results
      .filter((result) => result.status === "fulfilled" && result.value)
      .map((result) => result.value);
    setDialog(null);
    setSelectedIds(new Set());
    setReloadKey((key) => key + 1);
    if (deletedCount > 0) {
      setNotice({
        type: cleanupWarnings.length ? "warning" : "success",
        message: `${deletedCount} banner${deletedCount === 1 ? "" : "s"} deleted.${cleanupWarnings.length ? ` ${cleanupWarnings.join(" ")}` : ""}`,
      });
    }
    if (failedCount) {
      setError(`${failedCount} selected banner${failedCount === 1 ? "" : "s"} could not be deleted.`);
    }
    setDeleting(false);
  };

  const handleMoveBanner = async (index, direction) => {
    if (search.trim()) return;
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= banners.length) return;
    const nextBanners = [...banners];
    [nextBanners[index], nextBanners[nextIndex]] = [
      nextBanners[nextIndex],
      nextBanners[index],
    ];
    setSavingOrder(true);
    setError("");
    setNotice(null);
    try {
      await reorderAdminBanners(
        adminSupabase,
        nextBanners.map((banner) => banner.id),
      );
      setBanners(nextBanners);
      setNotice({ type: "success", message: "Banner order saved." });
    } catch (orderError) {
      setError(orderError.message || "Unable to reorder banners.");
    } finally {
      setSavingOrder(false);
    }
  };

  const handleDelete = async () => {
    if (!dialog?.banner) return;
    setDeleting(true);
    setError("");
    setNotice(null);
    try {
      const warning = await deleteAdminBanner(adminSupabase, dialog.banner);
      setDialog(null);
      setNotice({
        type: warning ? "warning" : "success",
        message: warning || "Banner deleted successfully.",
      });
      setReloadKey((key) => key + 1);
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete banner.");
      setDialog(null);
    } finally {
      setDeleting(false);
    }
  };

  const openEditDialog = (banner) => setDialog({ type: "edit", banner });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#059669]">
            Marketplace content
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Banners
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Manage scheduled homepage banners for desktop and mobile.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDialog({ type: "create", banner: null })}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
        >
          <Plus className="h-4 w-4" />
          Add banner
        </button>
      </header>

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
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="font-semibold underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      <section
        aria-label="Banner search"
        className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
      >
        <div className="relative w-full sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search banners in English, Khmer, or destination URL"
            placeholder="Search title or destination URL"
            className="min-h-11 w-full rounded-xl border border-stone-300 pl-10 pr-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
          />
        </div>
        <p className="text-sm text-stone-500">
          {filteredBanners.length}{" "}
          {filteredBanners.length === 1 ? "banner" : "banners"}
          {search.trim() && " found"}
        </p>
        {search.trim() && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="min-h-10 text-left text-sm font-medium text-[#059669] hover:underline sm:ml-auto"
          >
            Clear search
          </button>
        )}
      </section>

      {selectedBanners.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
          <span className="mr-auto text-sm font-semibold text-emerald-900">
            {selectedBanners.length} selected
          </span>
          {selectedBanners.some((banner) => !banner.is_active) && (
            <button
              type="button"
              onClick={() => void handleBulkToggleActive(true)}
              disabled={bulkSaving || deleting}
              className="min-h-10 rounded-xl bg-[#059669] px-3 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-50"
            >
              Enable selected
            </button>
          )}
          {selectedBanners.some((banner) => banner.is_active) && (
            <button
              type="button"
              onClick={() => void handleBulkToggleActive(false)}
              disabled={bulkSaving || deleting}
              className="min-h-10 rounded-xl border border-stone-300 bg-white px-3 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
            >
              Disable selected
            </button>
          )}
          <button
            type="button"
            onClick={() => setDialog({ type: "bulk-delete", banners: selectedBanners })}
            disabled={bulkSaving || deleting}
            className="min-h-10 rounded-xl border border-red-200 bg-white px-3 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            Delete selected
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            disabled={bulkSaving || deleting}
            className="min-h-10 rounded-xl px-3 text-sm font-medium text-stone-600 hover:bg-white disabled:opacity-50"
          >
            Clear
          </button>
        </div>
      )}

      {loading ? (
        <BannerSkeleton />
      ) : error && banners.length === 0 ? null : banners.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <ImagePlus className="mx-auto h-8 w-8 text-stone-400" />
          <h2 className="mt-3 font-semibold text-stone-800">No banners yet</h2>
          <p className="mt-1 text-sm text-stone-500">
            Add desktop and mobile artwork to promote a marketplace offer.
          </p>
          <button
            type="button"
            onClick={() => setDialog({ type: "create", banner: null })}
            className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
          >
            <Plus className="h-4 w-4" />
            Add first banner
          </button>
        </section>
      ) : filteredBanners.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="font-semibold text-stone-800">No banners found</p>
          <p className="mt-1 text-sm text-stone-500">
            Try a different title or destination URL.
          </p>
        </section>
      ) : (
        <section aria-label="Banner list">
          <label className="mb-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700">
            <input
              type="checkbox"
              checked={allBannersSelected}
              ref={(element) => {
                if (element) element.indeterminate = someBannersSelected && !allBannersSelected;
              }}
              onChange={(event) => toggleFilteredSelection(event.target.checked)}
              aria-label="Select all filtered banners"
              className="h-4 w-4 rounded border-stone-300 accent-[#059669]"
            />
            Select {search.trim() ? "filtered" : "all"} banners
          </label>
          {search.trim() && (
            <p className="mb-3 text-xs text-stone-500">
              Clear search to reorder banners.
            </p>
          )}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            <div className="hidden grid-cols-[32px_minmax(0,2fr)_minmax(150px,1fr)_110px_auto] items-center gap-4 border-b border-stone-200 bg-stone-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-stone-500 lg:grid">
              <span />
              <span>Banner</span>
              <span>Schedule</span>
              <span>Status</span>
              <span className="text-right">Actions</span>
            </div>
            {filteredBanners.map((banner) => {
              const index = banners.findIndex((item) => item.id === banner.id);
              const status = getBannerStatus(banner);
              const rowBusy =
                savingOrder || savingBannerId === banner.id || deleting;
              return (
                <article
                  key={banner.id}
                  className={`grid grid-cols-[24px_minmax(0,1fr)] items-center gap-x-3 gap-y-3 border-b p-3 last:border-0 sm:p-4 lg:grid-cols-[32px_minmax(0,2fr)_minmax(150px,1fr)_110px_auto] lg:gap-4 ${selectedIds.has(banner.id) ? "bg-emerald-50/50" : "bg-white"}`}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.has(banner.id)}
                    onChange={(event) =>
                      toggleBannerSelection(banner.id, event.target.checked)
                    }
                    aria-label={`Select ${banner.title}`}
                    className="h-4 w-4 justify-self-center rounded border-stone-300 accent-[#059669]"
                  />
                  <div className="col-start-2 flex min-w-0 items-center gap-3 lg:col-auto">
                    <BannerImagePreview
                      url={banner.desktopImageUrl}
                      alt=""
                      className="h-14 w-20 shrink-0 rounded-xl sm:h-16 sm:w-28"
                    />
                    <div className="min-w-0">
                        <h2 className="truncate font-semibold text-stone-900">
                          {banner.title}
                        </h2>
                        <p lang="km" className="mt-1 truncate text-sm text-stone-600">
                          {banner.title_km}
                        </p>
                        {banner.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-stone-500">
                            {banner.description}
                          </p>
                        )}
                    </div>
                  </div>

                  <div className="col-start-2 min-w-0 text-xs text-stone-500 lg:col-auto">
                    <p className="truncate">
                      {banner.starts_at
                        ? `Starts ${new Date(banner.starts_at).toLocaleString()}`
                        : "No start date"}
                      {" · "}
                      {banner.ends_at
                        ? `Ends ${new Date(banner.ends_at).toLocaleString()}`
                        : "No end date"}
                    </p>
                    {banner.destination_url && (
                      <p className="mt-1 truncate text-[#059669]">
                        {banner.destination_url}
                      </p>
                    )}
                  </div>

                  <span
                    className={`col-start-2 w-fit rounded-full px-2.5 py-1 text-[11px] font-medium lg:col-auto ${
                      status === "Live"
                        ? "bg-emerald-50 text-emerald-700"
                        : status === "Scheduled"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-stone-100 text-stone-600"
                    }`}
                  >
                    {status}
                  </span>

                  <div className="col-start-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2 lg:col-auto lg:justify-end lg:border-0 lg:pt-0">
                    <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveBanner(index, -1)}
                          disabled={rowBusy || Boolean(search.trim()) || index <= 0}
                          aria-label={`Move ${banner.title} up`}
                          className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveBanner(index, 1)}
                          disabled={
                            rowBusy ||
                            Boolean(search.trim()) ||
                            index >= banners.length - 1
                          }
                          aria-label={`Move ${banner.title} down`}
                          className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(banner)}
                          disabled={rowBusy}
                          aria-label={
                            banner.is_active
                              ? `Disable ${banner.title}`
                              : `Enable ${banner.title}`
                          }
                          className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 disabled:opacity-40"
                        >
                          <Power
                            className={`h-4 w-4 ${
                              banner.is_active ? "text-emerald-700" : ""
                            }`}
                          />
                        </button>
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDialog({ type: "preview", banner })}
                          aria-label={`Preview ${banner.title}`}
                          className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-[#059669]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditDialog(banner)}
                          aria-label={`Edit ${banner.title}`}
                          className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-[#059669]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDialog({ type: "delete", banner })}
                          aria-label={`Delete ${banner.title}`}
                          className="rounded-lg p-2 text-stone-500 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {dialog?.type === "create" && (
        <BannerFormDialog onClose={() => setDialog(null)} onSave={handleSave} />
      )}
      {dialog?.type === "edit" && (
        <BannerFormDialog
          banner={dialog.banner}
          onClose={() => setDialog(null)}
          onSave={handleSave}
        />
      )}
      {dialog?.type === "preview" && (
        <BannerPreviewDialog
          banner={dialog.banner}
          onClose={() => setDialog(null)}
          onEdit={() => openEditDialog(dialog.banner)}
        />
      )}
      {dialog?.type === "delete" && (
        <DeleteBannerDialog
          banner={dialog.banner}
          deleting={deleting}
          onClose={() => setDialog(null)}
          onConfirm={handleDelete}
        />
      )}
      {dialog?.type === "bulk-delete" && (
        <DeleteSelectedBannersDialog
          count={dialog.banners.length}
          deleting={deleting}
          onClose={() => setDialog(null)}
          onConfirm={() => void handleDeleteSelected()}
        />
      )}
    </div>
  );
}

export { AdminBannersPage };
