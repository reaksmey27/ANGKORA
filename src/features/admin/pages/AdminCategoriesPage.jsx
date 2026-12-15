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
  createAdminCategory,
  deleteAdminCategory,
  filterAdminCategories,
  listAdminCategories,
  MAX_CATEGORY_IMAGE_SIZE,
  CATEGORY_IMAGE_TYPES,
  reorderAdminCategories,
  setAdminCategoryEnabled,
  updateAdminCategory,
  validateCategoryImage,
} from "../../../services/adminCategories";

function CategoryImage({ category, className = "" }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden bg-stone-100 ${className}`}
    >
      {category.imageUrl ? (
        <img
          src={category.imageUrl}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : (
        <ImagePlus className="h-6 w-6 text-stone-400" />
      )}
    </div>
  );
}

function CategoryFormDialog({ category, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    name: category?.name ?? "",
    name_km: category?.name_km ?? "",
    is_active: category?.is_active ?? true,
  }));
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [removeImage, setRemoveImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    try {
      validateCategoryImage(file);
      setSaving(true);
      await onSave({ form, file, removeImage });
    } catch (saveError) {
      setError(saveError.message || "Unable to save category.");
      setSaving(false);
    }
  };

  const handleFile = (event) => {
    const selected = event.currentTarget.files?.[0] ?? null;
    event.currentTarget.value = "";
    if (!selected) return;
    try {
      validateCategoryImage(selected);
      setFile(selected);
      setRemoveImage(false);
      setError("");
    } catch (fileError) {
      setFile(null);
      setRemoveImage(false);
      setError(fileError.message);
    }
  };

  const imageUrl = previewUrl || (removeImage ? "" : category?.imageUrl);
  const acceptedTypes = [...CATEGORY_IMAGE_TYPES].join(",");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-form-title"
        className="max-h-[95vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4 sm:px-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
              Category management
            </p>
            <h2
              id="category-form-title"
              className="mt-1 font-display text-xl font-bold"
            >
              {category ? "Edit category" : "Add category"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close category form"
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

          <label className="block text-sm font-medium text-stone-700">
            English category name *
            <input
              required
              maxLength={80}
              disabled={saving}
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="e.g. Electronics"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
            />
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Khmer category name *
            <input
              required
              maxLength={80}
              disabled={saving}
              lang="km"
              value={form.name_km}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  name_km: event.target.value,
                }))
              }
              placeholder="ឈ្មោះប្រភេទជាភាសាខ្មែរ"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
            />
          </label>

          <section aria-label="Category image" className="space-y-3">
            <p className="text-sm font-medium text-stone-700">
              Category image
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <CategoryImage
                category={{ imageUrl }}
                className="h-24 w-24 rounded-2xl border border-stone-200"
              />
              <div className="space-y-2">
                <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-stone-300 px-3 text-sm font-medium text-stone-700 hover:bg-stone-50">
                  <ImagePlus className="h-4 w-4" />
                  {imageUrl ? "Replace image" : "Upload image"}
                  <input
                    type="file"
                    accept={acceptedTypes}
                    onChange={handleFile}
                    disabled={saving}
                    className="sr-only"
                  />
                </label>
                {imageUrl && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setFile(null);
                      setRemoveImage(true);
                    }}
                    className="block text-xs font-medium text-red-700 hover:underline disabled:opacity-50"
                  >
                    Remove image
                  </button>
                )}
                <p className="max-w-xs text-xs text-stone-500">
                  JPEG, PNG, WebP, or AVIF. Maximum{" "}
                  {MAX_CATEGORY_IMAGE_SIZE / (1024 * 1024)} MB.
                  {file ? ` Selected: ${file.name}` : ""}
                </p>
              </div>
            </div>
          </section>

          {category && (
            <label className="flex min-h-12 items-center justify-between gap-4 rounded-xl border border-stone-200 px-4">
              <span>
                <span className="block text-sm font-medium text-stone-800">
                  Enable category
                </span>
                <span className="text-xs text-stone-500">
                  Disabled categories are hidden from the marketplace.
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
          )}

          {category && (
            <p className="text-xs text-stone-500">
              Category URL: <span className="font-mono">{category.slug}</span>
              . It stays stable so existing product assignments are preserved.
            </p>
          )}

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
              {saving ? "Saving…" : category ? "Save changes" : "Create category"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function CategoryPreviewDialog({ category, onEdit, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-preview-title"
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
              Marketplace preview
            </p>
            <h2
              id="category-preview-title"
              className="mt-1 font-display text-xl font-bold"
            >
              {category.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close category preview"
            className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <CategoryImage
          category={category}
          className="mx-5 aspect-[16/9] rounded-xl border border-stone-200"
        />
        <div className="space-y-3 px-5 py-4">
          <p lang="km" className="text-lg text-stone-800">
            {category.name_km}
          </p>
          <p className="text-xs text-stone-500">
            {category.is_active ? "Enabled" : "Disabled"} · {category.slug}
          </p>
        </div>
        <footer className="flex justify-end gap-3 border-t border-stone-200 p-5">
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
            Edit category
          </button>
        </footer>
      </section>
    </div>
  );
}

function DeleteCategoryDialog({ category, deleting, onClose, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-category-title"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
      >
        <h2 id="delete-category-title" className="font-display text-lg font-bold">
          Delete category?
        </h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Delete <strong>{category.name}</strong>? Categories with assigned
          products cannot be deleted. Reassign or remove those products first.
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
            {deleting ? "Deleting…" : "Delete category"}
          </button>
        </footer>
      </section>
    </div>
  );
}

function CategorySkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          className="flex animate-pulse items-center gap-3 border-b border-stone-100 p-3 last:border-0 sm:p-4"
        >
          <div className="h-14 w-14 shrink-0 rounded-xl bg-stone-200" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-2/3 rounded bg-stone-200" />
            <div className="h-3 w-1/3 rounded bg-stone-200" />
          </div>
          <div className="hidden h-8 w-24 rounded-lg bg-stone-200 sm:block" />
        </div>
      ))}
    </div>
  );
}

function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingOrder, setSavingOrder] = useState(false);
  const [savingCategoryId, setSavingCategoryId] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    listAdminCategories(adminSupabase)
      .then((result) => {
        if (active) setCategories(result);
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || "Unable to load categories.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const filteredCategories = useMemo(() => {
    return filterAdminCategories(categories, search);
  }, [categories, search]);

  const handleSave = async ({ form, file, removeImage }) => {
    setError("");
    setNotice(null);
    if (dialog.category) {
      const result = await updateAdminCategory(
        adminSupabase,
        dialog.category.id,
        form,
        file,
        removeImage,
      );
      setNotice({
        type: result.warning ? "warning" : "success",
        message: result.warning
          ? `Category saved. ${result.warning}`
          : "Category updated successfully.",
      });
    } else {
      await createAdminCategory(adminSupabase, form, file);
      setNotice({ type: "success", message: "Category created successfully." });
    }
    setDialog(null);
    setReloadKey((key) => key + 1);
  };

  const handleToggleActive = async (category) => {
    setSavingCategoryId(category.id);
    setError("");
    setNotice(null);
    try {
      await setAdminCategoryEnabled(
        adminSupabase,
        category.id,
        !category.is_active,
      );
      setNotice({
        type: "success",
        message: category.is_active
          ? "Category disabled."
          : "Category enabled.",
      });
      setReloadKey((key) => key + 1);
    } catch (statusError) {
      setError(statusError.message || "Unable to update category status.");
    } finally {
      setSavingCategoryId("");
    }
  };

  const handleMoveCategory = async (index, direction) => {
    if (search.trim()) return;
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= categories.length) return;
    const nextCategories = [...categories];
    [nextCategories[index], nextCategories[nextIndex]] = [
      nextCategories[nextIndex],
      nextCategories[index],
    ];
    setSavingOrder(true);
    setError("");
    setNotice(null);
    try {
      await reorderAdminCategories(
        adminSupabase,
        nextCategories.map((category) => category.id),
      );
      setCategories(nextCategories);
      setNotice({ type: "success", message: "Category order saved." });
    } catch (orderError) {
      setError(orderError.message || "Unable to reorder categories.");
    } finally {
      setSavingOrder(false);
    }
  };

  const handleDelete = async () => {
    if (!dialog?.category) return;
    setDeleting(true);
    setError("");
    setNotice(null);
    try {
      const warning = await deleteAdminCategory(
        adminSupabase,
        dialog.category,
      );
      setDialog(null);
      setNotice({
        type: warning ? "warning" : "success",
        message: warning || "Category deleted successfully.",
      });
      setReloadKey((key) => key + 1);
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete category.");
      setDialog(null);
    } finally {
      setDeleting(false);
    }
  };

  const openEditDialog = (category) => setDialog({ type: "edit", category });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#059669]">
            Catalog management
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Categories
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Manage marketplace categories in English and Khmer.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDialog({ type: "create", category: null })}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
        >
          <Plus className="h-4 w-4" />
          Add category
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
        aria-label="Category search"
        className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
      >
        <div className="relative w-full sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search categories in English or Khmer"
            placeholder="Search English, Khmer, or URL"
            className="min-h-11 w-full rounded-xl border border-stone-300 pl-10 pr-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
          />
        </div>
        <p className="text-sm text-stone-500">
          {filteredCategories.length}{" "}
          {filteredCategories.length === 1 ? "category" : "categories"}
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

      {loading ? (
        <CategorySkeleton />
      ) : error && categories.length === 0 ? null : categories.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <ImagePlus className="mx-auto h-8 w-8 text-stone-400" />
          <h2 className="mt-3 font-semibold text-stone-800">
            No categories yet
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Create a category to organize products in the marketplace.
          </p>
          <button
            type="button"
            onClick={() => setDialog({ type: "create", category: null })}
            className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
          >
            <Plus className="h-4 w-4" />
            Add first category
          </button>
        </section>
      ) : filteredCategories.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="font-semibold text-stone-800">No categories found</p>
          <p className="mt-1 text-sm text-stone-500">
            Try a different English or Khmer search.
          </p>
        </section>
      ) : (
        <section aria-label="Category list">
          {search.trim() && (
            <p className="mb-3 text-xs text-stone-500">
              Clear search to reorder categories.
            </p>
          )}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            <div className="hidden grid-cols-[minmax(0,2fr)_minmax(140px,1fr)_110px_auto] items-center gap-4 border-b border-stone-200 bg-stone-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-stone-500 lg:grid">
              <span>Category</span>
              <span>URL slug</span>
              <span>Status</span>
              <span className="text-right">Actions</span>
            </div>
            {filteredCategories.map((category) => {
              const index = categories.findIndex(
                (item) => item.id === category.id,
              );
              const rowBusy =
                savingOrder || savingCategoryId === category.id || deleting;
              return (
                <article
                  key={category.id}
                  className="grid grid-cols-2 items-center gap-x-4 gap-y-3 border-b border-stone-100 p-3 last:border-0 sm:p-4 lg:grid-cols-[minmax(0,2fr)_minmax(140px,1fr)_110px_auto] lg:gap-4"
                >
                  <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
                    <CategoryImage
                      category={category}
                      className="h-14 w-14 shrink-0 rounded-xl border border-stone-200"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-display text-sm font-semibold text-stone-900 sm:text-base">
                        {category.name}
                      </h2>
                      <p lang="km" className="mt-1 truncate text-sm text-stone-600">
                        {category.name_km}
                      </p>
                    </div>
                  </div>
                  <p className="min-w-0 truncate font-mono text-xs text-stone-500 lg:text-sm">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-stone-400 lg:hidden">
                      URL slug
                    </span>
                    <span className="block truncate">{category.slug}</span>
                  </p>
                  <span
                    className={`w-fit rounded-full px-2.5 py-1 text-[11px] font-medium ${
                      category.is_active
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-stone-100 text-stone-600"
                    }`}
                  >
                    {category.is_active ? "Enabled" : "Disabled"}
                  </span>
                  <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2 lg:col-span-1 lg:justify-end lg:border-0 lg:pt-0">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveCategory(index, -1)}
                        disabled={rowBusy || Boolean(search.trim()) || index <= 0}
                        aria-label={`Move ${category.name} up`}
                        className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveCategory(index, 1)}
                        disabled={
                          rowBusy ||
                          Boolean(search.trim()) ||
                          index >= categories.length - 1
                        }
                        aria-label={`Move ${category.name} down`}
                        className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(category)}
                        disabled={rowBusy}
                        aria-label={
                          category.is_active
                            ? `Disable ${category.name}`
                            : `Enable ${category.name}`
                        }
                        className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 disabled:opacity-40"
                      >
                        <Power
                          className={`h-4 w-4 ${
                            category.is_active ? "text-emerald-700" : ""
                          }`}
                        />
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDialog({ type: "preview", category })}
                        aria-label={`Preview ${category.name}`}
                        className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-[#059669]"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditDialog(category)}
                        aria-label={`Edit ${category.name}`}
                        className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-[#059669]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDialog({ type: "delete", category })}
                        aria-label={`Delete ${category.name}`}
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
        <CategoryFormDialog
          onClose={() => setDialog(null)}
          onSave={handleSave}
        />
      )}
      {dialog?.type === "edit" && (
        <CategoryFormDialog
          category={dialog.category}
          onClose={() => setDialog(null)}
          onSave={handleSave}
        />
      )}
      {dialog?.type === "preview" && (
        <CategoryPreviewDialog
          category={dialog.category}
          onClose={() => setDialog(null)}
          onEdit={() => openEditDialog(dialog.category)}
        />
      )}
      {dialog?.type === "delete" && (
        <DeleteCategoryDialog
          category={dialog.category}
          deleting={deleting}
          onClose={() => setDialog(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}

export { AdminCategoriesPage };
