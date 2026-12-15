import { useEffect, useState } from "react";
import { ImagePlus, Pencil, Star, Trash2, X } from "lucide-react";
import {
  MAX_PRODUCT_IMAGES,
  PRODUCT_IMAGE_TYPES,
  validateProductImages,
} from "../../../services/adminProducts";
import { ToolIllustration } from "../../../components/ToolIllustration";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function ProductFormDialog({ product, categories, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    sku: product?.sku ?? "",
    name: product?.name ?? "",
    subtitle: product?.subtitle ?? "",
    brand: product?.brand ?? "",
    volume: product?.volume ?? "",
    category_slug: product?.category_slug ?? "",
    description: product?.description ?? "",
    key_ingredients: (product?.key_ingredients ?? []).join(", "),
    price_usd: product?.price_usd == null ? "" : String(product.price_usd),
    original_price_usd:
      product?.original_price_usd == null
        ? ""
        : String(product.original_price_usd),
    discount_percent:
      product?.discount_percent == null
        ? ""
        : String(product.discount_percent),
    featured: Boolean(product?.featured),
    is_published: Boolean(product?.is_published),
    image_url: product?.image_url ?? "",
    illustration_key: product?.illustration_key ?? null,
    seller_name: product?.seller_name ?? "",
    seller_contact: product?.seller_contact ?? "",
  }));
  const [files, setFiles] = useState([]);
  const [removedImageIds, setRemovedImageIds] = useState(() => new Set());
  const [previews, setPreviews] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const existingImages = (product?.images ?? []).filter(
    (image) => !removedImageIds.has(image.id),
  );
  const legacyImage = Boolean(form.image_url.trim());
  const currentImageCount = existingImages.length + Number(Boolean(legacyImage));

  useEffect(() => {
    const nextPreviews = files.map((file) => ({
      file,
      url: URL.createObjectURL(file),
    }));
    setPreviews(nextPreviews);
    return () => {
      nextPreviews.forEach(({ url }) => URL.revokeObjectURL(url));
    };
  }, [files]);

  const setField = (field) => (event) => {
    const value =
      event.target.type === "checkbox"
        ? event.target.checked
        : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleFilesSelected = (event) => {
    const selectedFiles = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!selectedFiles.length) return;
    try {
      validateProductImages(
        [...files, ...selectedFiles],
        existingImages.length,
      );
      setFiles((current) => [...current, ...selectedFiles]);
      setForm((current) => ({ ...current, image_url: "" }));
      setError("");
    } catch (fileError) {
      setError(fileError.message);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setError("");
    if (form.is_published && form.category_slug) {
      const selectedCategory = categories.find(
        (category) => category.slug === form.category_slug,
      );
      const keepingExistingPublishedCategory =
        product?.is_published &&
        product.category_slug === form.category_slug;
      if (!selectedCategory?.is_active && !keepingExistingPublishedCategory) {
        setError("Choose an active category before publishing this product.");
        return;
      }
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        price_usd: form.price_usd,
        original_price_usd:
          form.original_price_usd === "" ? null : form.original_price_usd,
        discount_percent:
          form.discount_percent === "" ? null : form.discount_percent,
        key_ingredients: form.key_ingredients
          .split(",")
          .map((ingredient) => ingredient.trim())
          .filter(Boolean),
        image_url: form.image_url.trim() || null,
      };
      await onSave({
        product,
        payload,
        files,
        removedImageIds: [...removedImageIds],
      });
    } catch (saveError) {
      setError(saveError.message || "Unable to save product.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-form-title"
        className="max-h-[95vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4 sm:px-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
              Product management
            </p>
            <h2
              id="product-form-title"
              className="mt-1 font-display text-xl font-bold"
            >
              {product ? "Edit product" : "Add product"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close product form"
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
              Product name *
              <input
                autoFocus
                required
                maxLength={160}
                value={form.name}
                onChange={setField("name")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              SKU
              <input
                maxLength={80}
                value={form.sku}
                onChange={setField("sku")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Brand
              <input
                maxLength={100}
                value={form.brand}
                onChange={setField("brand")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Subtitle
              <input
                maxLength={180}
                value={form.subtitle}
                onChange={setField("subtitle")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Price (USD) *
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={form.price_usd}
                onChange={setField("price_usd")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Original price (USD)
              <input
                type="number"
                min={form.price_usd || "0"}
                step="0.01"
                value={form.original_price_usd}
                onChange={setField("original_price_usd")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Category
              <select
                value={form.category_slug}
                onChange={setField("category_slug")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              >
                <option value="">Uncategorized</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </select>
              {categories.length === 0 && (
                <span className="mt-1 block text-xs font-normal text-stone-500">
                  No categories exist yet; this product will remain uncategorized.
                </span>
              )}
            </label>
            <label className="text-sm font-medium text-stone-700">
              Volume / size
              <input
                maxLength={80}
                value={form.volume}
                onChange={setField("volume")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Discount percent
              <input
                type="number"
                min="0"
                max="99"
                step="1"
                value={form.discount_percent}
                onChange={setField("discount_percent")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Status
              <select
                value={form.is_published ? "published" : "draft"}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    is_published: event.target.value === "published",
                  }))
                }
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </label>
          </div>

          <label className="block text-sm font-medium text-stone-700">
            Description *
            <textarea
              required
              rows={4}
              maxLength={5000}
              value={form.description}
              onChange={setField("description")}
              className="mt-1.5 w-full resize-y rounded-xl border border-stone-300 px-3 py-2.5 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
            />
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Features / specifications
            <input
              value={form.key_ingredients}
              onChange={setField("key_ingredients")}
              placeholder="Separate features with commas"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-stone-700">
              Seller name
              <input
                maxLength={120}
                value={form.seller_name}
                onChange={setField("seller_name")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Seller contact
              <input
                maxLength={120}
                value={form.seller_contact}
                onChange={setField("seller_contact")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </label>
          </div>

          <label className="flex min-h-11 items-center gap-3 rounded-xl border border-stone-200 px-3 text-sm text-stone-700">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={setField("featured")}
              className="h-4 w-4 accent-[#059669]"
            />
            <Star className="h-4 w-4 text-amber-500" />
            Featured product
          </label>

          <section aria-label="Product images" className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-stone-800">
                  Product images
                </h3>
                <p className="mt-1 text-xs text-stone-500">
                  Up to {MAX_PRODUCT_IMAGES} images, 5 MB each. JPEG, PNG, WebP,
                  or AVIF.
                </p>
              </div>
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-stone-300 px-3 text-sm font-medium text-stone-700 hover:bg-stone-50">
                <ImagePlus className="h-4 w-4" />
                Add images
                <input
                  type="file"
                  accept={[...PRODUCT_IMAGE_TYPES].join(",")}
                  multiple
                  onChange={handleFilesSelected}
                  className="sr-only"
                />
              </label>
            </div>

            <label className="block text-sm font-medium text-stone-700">
              Image URL (optional)
              <input
                type="url"
                inputMode="url"
                maxLength={2048}
                value={form.image_url}
                onChange={(event) => {
                  setField("image_url")(event);
                  setFiles([]);
                }}
                placeholder="https://example.com/product-image.jpg"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
              <span className="mt-1 block text-xs font-normal text-stone-500">
                Use a public HTTP(S) image URL or upload image files.
              </span>
            </label>

            {legacyImage && (
              <div className="flex items-center gap-3 rounded-xl border border-stone-200 p-3">
                <img
                  src={form.image_url}
                  alt=""
                  className="h-16 w-16 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-stone-700">
                    Product image from URL
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((current) => ({ ...current, image_url: "" }))
                  }
                  aria-label="Remove existing cover image"
                  className="rounded-lg p-2 text-stone-500 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {existingImages.map((image) => (
                <div
                  key={image.id}
                  className="relative aspect-square overflow-hidden rounded-xl border border-stone-200"
                >
                  <img
                    src={image.url}
                    alt={image.alt_text || product.name}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setRemovedImageIds(
                        (current) => new Set([...current, image.id]),
                      )
                    }
                    aria-label={`Remove image ${image.alt_text || ""}`}
                    className="absolute right-2 top-2 rounded-lg bg-white/95 p-2 text-stone-700 shadow hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {previews.map(({ file, url }, index) => (
                <div
                  key={`${file.name}-${file.lastModified}-${index}`}
                  className="relative aspect-square overflow-hidden rounded-xl border border-stone-200"
                >
                  <img src={url} alt={file.name} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() =>
                      setFiles((current) =>
                        current.filter((_, fileIndex) => fileIndex !== index),
                      )
                    }
                    aria-label={`Remove selected image ${file.name}`}
                    className="absolute right-2 top-2 rounded-lg bg-white/95 p-2 text-stone-700 shadow hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {product?.image_url && !form.image_url.trim() && product.images?.length === 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      image_url: product.image_url,
                    }))
                  }
                  className="rounded-xl border border-dashed border-stone-300 p-4 text-xs text-stone-500"
                >
                  Undo removal of legacy image
                </button>
              )}
            </div>
            <p className="text-xs text-stone-500">
              {currentImageCount + files.length} of {MAX_PRODUCT_IMAGES} images
              selected
            </p>
          </section>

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
              {saving ? "Saving product…" : product ? "Save changes" : "Create product"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function ProductDetailsDialog({ product, categories, onEdit, onClose }) {
  const category = categories.find(
    (item) => item.slug === product.category_slug,
  );
  const imageUrls = [
    product.image_url,
    ...(product.images ?? []).map((image) => image.url),
  ].filter(Boolean);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-details-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
              Product details
            </p>
            <h2
              id="product-details-title"
              className="mt-1 font-display text-xl font-bold"
            >
              {product.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        {imageUrls.length > 0 ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {imageUrls.map((url, index) => (
              <img
                key={url}
                src={url}
                alt={`${product.name} image ${index + 1}`}
                className="aspect-square w-full rounded-xl border border-stone-200 object-cover"
              />
            ))}
          </div>
        ) : product.illustration_key ? (
          <div className="mt-5 aspect-[16/8] overflow-hidden rounded-xl border border-stone-200">
            <ToolIllustration kind={product.illustration_key} />
          </div>
        ) : null}
        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-stone-500">Status</dt>
            <dd className="mt-1 text-sm font-medium">
              {product.is_published ? "Published" : "Draft"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-stone-500">Category</dt>
            <dd className="mt-1 text-sm font-medium">
              {category?.name ?? "Uncategorized"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-stone-500">Price</dt>
            <dd className="mt-1 text-sm font-medium">
              {product.price_usd == null
                ? "Not set"
                : currencyFormatter.format(product.price_usd)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-stone-500">Featured</dt>
            <dd className="mt-1 text-sm font-medium">
              {product.featured ? "Yes" : "No"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-stone-500">Description</dt>
            <dd className="mt-1 whitespace-pre-wrap text-sm leading-6 text-stone-700">
              {product.description || "No description"}
            </dd>
          </div>
          {product.key_ingredients?.length > 0 && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-stone-500">Features / specifications</dt>
              <dd className="mt-1 text-sm text-stone-700">
                {product.key_ingredients.join(", ")}
              </dd>
            </div>
          )}
        </dl>
        <footer className="mt-6 flex justify-end gap-3 border-t border-stone-200 pt-4">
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
            Edit product
          </button>
        </footer>
      </section>
    </div>
  );
}

function ConfirmProductDeleteDialog({ product, onConfirm, onCancel, deleting }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-product-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h2 id="delete-product-title" className="font-display text-lg font-bold">
          Delete product?
        </h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          “{product.name}” and its image records will be permanently deleted.
          This cannot be undone.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="min-h-10 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="min-h-10 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
          >
            {deleting ? "Deleting…" : "Delete product"}
          </button>
        </div>
      </section>
    </div>
  );
}

export {
  ConfirmProductDeleteDialog,
  ProductDetailsDialog,
  ProductFormDialog,
};
