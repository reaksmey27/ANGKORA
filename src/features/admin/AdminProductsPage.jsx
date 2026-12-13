import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { adminSupabase } from "../../services/adminSupabase";
import {
  createAdminProduct,
  deleteAdminProduct,
  listAdminProducts,
  listProductCategories,
  MAX_PRODUCT_IMAGES,
  PRODUCT_IMAGE_TYPES,
  setAdminProductPublished,
  updateAdminProduct,
  validateProductImages,
} from "../../services/adminProducts";

const PAGE_SIZE = 12;
const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function formatProductDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString();
}

function ProductImage({ product, className = "" }) {
  const imageUrl = product.images?.[0]?.url || product.image_url;
  return (
    <div
      className={`flex items-center justify-center overflow-hidden bg-stone-100 ${className}`}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : (
        <ImagePlus className="h-8 w-8 text-stone-400" />
      )}
    </div>
  );
}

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
    image_url: product?.image_url ?? null,
    illustration_key: product?.illustration_key ?? null,
    seller_name: product?.seller_name ?? "",
    seller_contact: product?.seller_contact ?? "",
  }));
  const [files, setFiles] = useState([]);
  const [removedImageIds, setRemovedImageIds] = useState(() => new Set());
  const [clearLegacyImage, setClearLegacyImage] = useState(false);
  const [previews, setPreviews] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const existingImages = (product?.images ?? []).filter(
    (image) => !removedImageIds.has(image.id),
  );
  const legacyImage =
    product?.image_url &&
    (product.images?.length ?? 0) === 0 &&
    !clearLegacyImage;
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
        currentImageCount,
      );
      setFiles((current) => [...current, ...selectedFiles]);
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
        image_url: clearLegacyImage ? null : form.image_url,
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
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#801428]">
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
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              SKU
              <input
                maxLength={80}
                value={form.sku}
                onChange={setField("sku")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Brand
              <input
                maxLength={100}
                value={form.brand}
                onChange={setField("brand")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Subtitle
              <input
                maxLength={180}
                value={form.subtitle}
                onChange={setField("subtitle")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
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
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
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
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Category
              <select
                value={form.category_slug}
                onChange={setField("category_slug")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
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
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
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
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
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
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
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
              className="mt-1.5 w-full resize-y rounded-xl border border-stone-300 px-3 py-2.5 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
            />
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Key ingredients / details
            <input
              value={form.key_ingredients}
              onChange={setField("key_ingredients")}
              placeholder="Separate items with commas"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-stone-700">
              Seller name
              <input
                maxLength={120}
                value={form.seller_name}
                onChange={setField("seller_name")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
              />
            </label>
            <label className="text-sm font-medium text-stone-700">
              Seller contact
              <input
                maxLength={120}
                value={form.seller_contact}
                onChange={setField("seller_contact")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
              />
            </label>
          </div>

          <label className="flex min-h-11 items-center gap-3 rounded-xl border border-stone-200 px-3 text-sm text-stone-700">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={setField("featured")}
              className="h-4 w-4 accent-[#801428]"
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

            {legacyImage && (
              <div className="flex items-center gap-3 rounded-xl border border-stone-200 p-3">
                <img
                  src={product.image_url}
                  alt=""
                  className="h-16 w-16 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-stone-700">
                    Existing cover image
                  </p>
                  <p className="text-xs text-stone-500">
                    This image uses the product’s legacy URL.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setClearLegacyImage(true)}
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
              {product?.image_url && !legacyImage && product.images?.length === 0 && (
                <button
                  type="button"
                  onClick={() => setClearLegacyImage(false)}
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
              className="min-h-11 rounded-xl bg-[#801428] px-5 text-sm font-semibold text-white hover:bg-[#6B1021] disabled:cursor-wait disabled:opacity-60"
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
  const imageUrls =
    product.images?.length > 0
      ? product.images.map((image) => image.url)
      : product.image_url
        ? [product.image_url]
        : [];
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
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#801428]">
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
        {imageUrls.length > 0 && (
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
        )}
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
              <dt className="text-xs text-stone-500">Key details</dt>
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
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#801428] px-4 text-sm font-semibold text-white hover:bg-[#6B1021]"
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

function ProductListSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          className="animate-pulse overflow-hidden rounded-2xl border border-stone-200 bg-white"
        >
          <div className="aspect-[4/3] bg-stone-200" />
          <div className="space-y-3 p-4">
            <div className="h-4 w-2/3 rounded bg-stone-200" />
            <div className="h-3 w-1/2 rounded bg-stone-200" />
          </div>
        </div>
      ))}
    </div>
  );
}

function AdminProductsPage() {
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingProductId, setSavingProductId] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      listAdminProducts(adminSupabase, {
        search,
        category,
        status,
        sort,
        page,
        pageSize: PAGE_SIZE,
      }),
      listProductCategories(adminSupabase),
    ])
      .then(([productResult, categoryResult]) => {
        if (!active) return;
        const nextPageCount = Math.max(
          1,
          Math.ceil(productResult.total / PAGE_SIZE),
        );
        if (page > nextPageCount) {
          setPage(nextPageCount);
          return;
        }
        setProducts(productResult.products);
        setTotal(productResult.total);
        setCategories(categoryResult);
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || "Unable to load products.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, category, status, sort, page, reloadKey]);

  const categoryNameBySlug = useMemo(
    () => new Map(categories.map((item) => [item.slug, item.name])),
    [categories],
  );
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const handleSaveProduct = async ({
    product,
    payload,
    files,
    removedImageIds,
  }) => {
    setError("");
    if (product) {
      const result = await updateAdminProduct(
        adminSupabase,
        product.id,
        payload,
        files,
        removedImageIds,
      );
      setNotice({
        type: result.warning ? "warning" : "success",
        message: result.warning
          ? `Product saved. ${result.warning}`
          : "Product updated successfully.",
      });
    } else {
      await createAdminProduct(adminSupabase, payload, files);
      setNotice({
        type: "success",
        message: payload.is_published
          ? "Product created and published."
          : "Product saved as a draft.",
      });
    }
    setDialog(null);
    setReloadKey((key) => key + 1);
  };

  const handleTogglePublished = async (product) => {
    if (
      !product.is_published &&
      product.category_slug &&
      !categories.find(
        (item) =>
          item.slug === product.category_slug && item.is_active,
      )
    ) {
      setError("Choose an active category before publishing this product.");
      return;
    }
    setSavingProductId(product.id);
    setError("");
    setNotice(null);
    try {
      await setAdminProductPublished(
        adminSupabase,
        product.id,
        !product.is_published,
      );
      setNotice({
        type: "success",
        message: product.is_published
          ? "Product unpublished."
          : "Product published.",
      });
      setReloadKey((key) => key + 1);
    } catch (statusError) {
      setError(statusError.message || "Unable to update product status.");
    } finally {
      setSavingProductId("");
    }
  };

  const handleDeleteProduct = async () => {
    if (!dialog?.product) return;
    setDeleting(true);
    setError("");
    setNotice(null);
    try {
      const cleanupWarning = await deleteAdminProduct(
        adminSupabase,
        dialog.product.id,
      );
      setDialog(null);
      setNotice({
        type: cleanupWarning ? "warning" : "success",
        message: cleanupWarning || "Product deleted successfully.",
      });
      setReloadKey((key) => key + 1);
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete product.");
      setDialog(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#801428]">
            Catalog management
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Products
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Create and manage products in the Cambodia Deals catalog.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={loading}
            className="min-h-11 rounded-xl border border-stone-300 bg-white px-4 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setDialog({ type: "form", product: null })}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#801428] px-4 text-sm font-semibold text-white hover:bg-[#6B1021]"
          >
            <Plus className="h-4 w-4" />
            Add product
          </button>
        </div>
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
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {error}
          {products.length > 0 && " Previously loaded results may be out of date."}
        </p>
      )}

      <section
        aria-label="Product filters"
        className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-4"
      >
        <label className="relative block sm:col-span-2 xl:col-span-1">
          <span className="sr-only">Search products</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Search product names"
            className="min-h-11 w-full rounded-xl border border-stone-300 pl-9 pr-3 text-sm outline-none focus:border-[#801428] focus:ring-2 focus:ring-[#801428]/15"
          />
        </label>
        <label className="block">
          <span className="sr-only">Filter by category</span>
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
            className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm outline-none focus:border-[#801428]"
          >
            <option value="all">All categories</option>
            <option value="uncategorized">Uncategorized</option>
            {categories.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name}
                {item.is_active ? "" : " (Inactive)"}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="sr-only">Filter by status</span>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm outline-none focus:border-[#801428]"
          >
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </label>
        <label className="block">
          <span className="sr-only">Sort products</span>
          <select
            value={sort}
            onChange={(event) => {
              setSort(event.target.value);
              setPage(1);
            }}
            className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm outline-none focus:border-[#801428]"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="nameAsc">Name A–Z</option>
            <option value="nameDesc">Name Z–A</option>
            <option value="priceAsc">Price low to high</option>
            <option value="priceDesc">Price high to low</option>
          </select>
        </label>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-stone-500">
        <p>{loading ? "Loading products…" : `${total.toLocaleString()} products`}</p>
        {!loading && total > 0 && (
          <p>
            Page {page} of {totalPages}
          </p>
        )}
      </div>

      {loading ? (
        <ProductListSkeleton />
      ) : error && products.length === 0 ? (
        <section
          role="status"
          className="rounded-2xl border border-stone-200 bg-white px-5 py-12 text-center text-sm text-stone-600"
        >
          Product data could not be loaded. Use Refresh after resolving the
          Supabase error.
        </section>
      ) : products.length > 0 ? (
        <section
          aria-label="Product list"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        >
          {products.map((product) => (
            <article
              key={product.id}
              className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm"
            >
              <ProductImage
                product={product}
                className="aspect-[4/3] w-full"
              />
              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-base font-semibold text-stone-900">
                      {product.name}
                    </h2>
                    <p className="mt-1 truncate text-xs text-stone-500">
                      {categoryNameBySlug.get(product.category_slug) ??
                        "Uncategorized"}
                      {product.brand ? ` · ${product.brand}` : ""}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                      product.is_published
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-stone-100 text-stone-600"
                    }`}
                  >
                    {product.is_published ? "Published" : "Draft"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-sm font-semibold text-[#801428]">
                    {product.price_usd == null
                      ? "Price not set"
                      : currencyFormatter.format(product.price_usd)}
                  </p>
                  <span className="text-xs text-stone-500">
                    {product.images?.length ||
                      Number(Boolean(product.image_url))}{" "}
                    image
                    {(product.images?.length ||
                      Number(Boolean(product.image_url))) === 1
                      ? ""
                      : "s"}
                    {product.featured && (
                      <Star
                        aria-label="Featured"
                        className="ml-1 inline h-3.5 w-3.5 fill-amber-400 text-amber-500"
                      />
                    )}
                  </span>
                </div>
                <p className="text-xs text-stone-400">
                  Updated {formatProductDate(product.updated_at)}
                </p>
                <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setDialog({ type: "details", product })}
                    aria-label={`View ${product.name} details`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => setDialog({ type: "form", product })}
                    aria-label={`Edit ${product.name}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTogglePublished(product)}
                    disabled={savingProductId === product.id}
                    className="min-h-9 rounded-lg border border-stone-200 px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                  >
                    {savingProductId === product.id
                      ? "Saving…"
                      : product.is_published
                        ? "Unpublish"
                        : "Publish"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDialog({ type: "delete", product })
                    }
                    aria-label={`Delete ${product.name}`}
                    className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 px-2.5 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-14 text-center">
          <ImagePlus className="mx-auto h-9 w-9 text-stone-400" />
          <h2 className="mt-3 font-display text-lg font-semibold text-stone-800">
            {search || category !== "all" || status !== "all"
              ? "No products match these filters"
              : "No products yet"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-stone-500">
            {search || category !== "all" || status !== "all"
              ? "Try changing the search or filters."
              : "Add a product to start building the Cambodia Deals catalog."}
          </p>
          {!search && category === "all" && status === "all" && (
            <button
              type="button"
              onClick={() => setDialog({ type: "form", product: null })}
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#801428] px-4 text-sm font-semibold text-white hover:bg-[#6B1021]"
            >
              <Plus className="h-4 w-4" />
              Add first product
            </button>
          )}
        </section>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="Product pages"
          className="flex items-center justify-center gap-3"
        >
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page <= 1 || loading}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 text-sm font-medium text-stone-700 disabled:opacity-50"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>
          <span className="text-sm text-stone-600">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() =>
              setPage((current) => Math.min(totalPages, current + 1))
            }
            disabled={page >= totalPages || loading}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 text-sm font-medium text-stone-700 disabled:opacity-50"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        </nav>
      )}

      {dialog?.type === "form" && (
        <ProductFormDialog
          key={dialog.product?.id ?? "new-product"}
          product={dialog.product}
          categories={categories}
          onClose={() => setDialog(null)}
          onSave={handleSaveProduct}
        />
      )}
      {dialog?.type === "details" && (
        <ProductDetailsDialog
          product={dialog.product}
          categories={categories}
          onClose={() => setDialog(null)}
          onEdit={() => setDialog({ type: "form", product: dialog.product })}
        />
      )}
      {dialog?.type === "delete" && (
        <ConfirmProductDeleteDialog
          product={dialog.product}
          onConfirm={() => void handleDeleteProduct()}
          onCancel={() => setDialog(null)}
          deleting={deleting}
        />
      )}
    </div>
  );
}

export { AdminProductsPage };
