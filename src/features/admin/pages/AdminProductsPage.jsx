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
} from "lucide-react";
import { adminSupabase } from "../../../services/adminSupabase";
import { ToolIllustration } from "../../../components/ToolIllustration";
import {
  ConfirmProductDeleteDialog,
  ProductDetailsDialog,
  ProductFormDialog,
} from "../components/AdminProductDialogs";
import {
  createAdminProduct,
  deleteAdminProduct,
  listAdminProducts,
  listProductCategories,
  setAdminProductPublished,
  updateAdminProduct,
} from "../../../services/adminProducts";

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
  const imageUrl = product.image_url || product.images?.[0]?.url;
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
      ) : product.illustration_key ? (
        <ToolIllustration kind={product.illustration_key} />
      ) : (
        <ImagePlus className="h-8 w-8 text-stone-400" />
      )}
    </div>
  );
}

function ProductListSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          className="flex animate-pulse items-center gap-3 border-b border-stone-100 p-3 last:border-0 sm:gap-4 sm:p-4"
        >
          <div className="h-14 w-14 shrink-0 rounded-xl bg-stone-200" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-2/3 rounded bg-stone-200" />
            <div className="h-3 w-1/3 rounded bg-stone-200" />
          </div>
          <div className="hidden h-4 w-20 rounded bg-stone-200 sm:block" />
          <div className="hidden h-8 w-24 rounded-lg bg-stone-200 sm:block" />
        </div>
      ))}
    </div>
  );
}

function ConfirmBulkProductDeleteDialog({ count, onConfirm, onCancel, deleting }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-selected-products-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h2 id="delete-selected-products-title" className="font-display text-lg font-bold">
          Delete {count} selected products?
        </h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Their image records will also be removed. This cannot be undone.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="min-h-10 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="min-h-10 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
          >
            {deleting ? "Deleting…" : `Delete ${count} products`}
          </button>
        </div>
      </section>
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
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkSaving, setBulkSaving] = useState(false);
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
    setSelectedIds(new Set());
  }, [search, category, status, sort, page]);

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
  const selectedProducts = products.filter((product) =>
    selectedIds.has(product.id),
  );
  const allProductsSelected =
    products.length > 0 && products.every((product) => selectedIds.has(product.id));
  const someProductsSelected = products.some((product) =>
    selectedIds.has(product.id),
  );

  const toggleProductSelection = (productId, selected) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (selected) next.add(productId);
      else next.delete(productId);
      return next;
    });
  };

  const togglePageSelection = (selected) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      products.forEach(({ id }) => {
        if (selected) next.add(id);
        else next.delete(id);
      });
      return next;
    });
  };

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

  const handleBulkPublish = async (isPublished) => {
    const matching = selectedProducts.filter(
      (product) => product.is_published !== isPublished,
    );
    const eligible = matching.filter((product) =>
      !isPublished ||
      !product.category_slug ||
      categories.some(
        (item) => item.slug === product.category_slug && item.is_active,
      ),
    );
    const blockedCount = matching.length - eligible.length;

    if (eligible.length === 0) {
      setError(
        blockedCount
          ? "Choose an active category for selected products before publishing."
          : "The selected products already have this status.",
      );
      return;
    }

    setBulkSaving(true);
    setError("");
    setNotice(null);
    const results = await Promise.allSettled(
      eligible.map((product) =>
        setAdminProductPublished(adminSupabase, product.id, isPublished),
      ),
    );
    const updatedCount = results.filter((result) => result.status === "fulfilled").length;
    const failedCount = results.length - updatedCount;
    setSelectedIds(new Set());
    setReloadKey((key) => key + 1);
    if (updatedCount > 0) {
      setNotice({
        type: "success",
        message: `${updatedCount} product${updatedCount === 1 ? "" : "s"} ${isPublished ? "published" : "unpublished"}.`,
      });
    }
    if (failedCount || blockedCount) {
      setError(
        `${failedCount ? `${failedCount} could not be updated. ` : ""}${blockedCount ? `${blockedCount} need an active category before publishing.` : ""}`,
      );
    }
    setBulkSaving(false);
  };

  const handleDeleteSelected = async () => {
    if (dialog?.type !== "bulk-delete") return;
    setDeleting(true);
    setError("");
    setNotice(null);
    const results = await Promise.allSettled(
      dialog.productIds.map((productId) =>
        deleteAdminProduct(adminSupabase, productId),
      ),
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
        message: `${deletedCount} product${deletedCount === 1 ? "" : "s"} deleted.${cleanupWarnings.length ? ` ${cleanupWarnings.join(" ")}` : ""}`,
      });
    }
    if (failedCount) {
      setError(`${failedCount} selected product${failedCount === 1 ? "" : "s"} could not be deleted.`);
    }
    setDeleting(false);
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
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#059669]">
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
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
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
            className="min-h-11 w-full rounded-xl border border-stone-300 pl-9 pr-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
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
            className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm outline-none focus:border-[#059669]"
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
            className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm outline-none focus:border-[#059669]"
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
            className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm outline-none focus:border-[#059669]"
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

      {selectedProducts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
          <span className="mr-auto text-sm font-semibold text-emerald-900">
            {selectedProducts.length} selected
          </span>
          {selectedProducts.some((product) => !product.is_published) && (
            <button
              type="button"
              onClick={() => void handleBulkPublish(true)}
              disabled={bulkSaving || deleting}
              className="min-h-10 rounded-xl bg-[#059669] px-3 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-50"
            >
              Publish selected
            </button>
          )}
          {selectedProducts.some((product) => product.is_published) && (
            <button
              type="button"
              onClick={() => void handleBulkPublish(false)}
              disabled={bulkSaving || deleting}
              className="min-h-10 rounded-xl border border-stone-300 bg-white px-3 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
            >
              Unpublish selected
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              setDialog({
                type: "bulk-delete",
                productIds: selectedProducts.map((product) => product.id),
              })
            }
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
          className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm"
        >
          <div className="flex items-center gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3 text-xs font-medium text-stone-600 lg:hidden">
            <input
              type="checkbox"
              checked={allProductsSelected}
              ref={(element) => {
                if (element) element.indeterminate = someProductsSelected && !allProductsSelected;
              }}
              onChange={(event) => togglePageSelection(event.target.checked)}
              aria-label="Select all products on this page"
              className="h-4 w-4 rounded border-stone-300 accent-[#059669]"
            />
            <span>Select all on this page</span>
          </div>
          <div className="hidden grid-cols-[32px_minmax(0,2fr)_minmax(120px,0.8fr)_110px_150px_auto] items-center gap-4 border-b border-stone-200 bg-stone-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-stone-500 lg:grid">
            <input
              type="checkbox"
              checked={allProductsSelected}
              ref={(element) => {
                if (element) element.indeterminate = someProductsSelected && !allProductsSelected;
              }}
              onChange={(event) => togglePageSelection(event.target.checked)}
              aria-label="Select all products on this page"
              className="h-4 w-4 rounded border-stone-300 accent-[#059669]"
            />
            <span>Product</span>
            <span>Category</span>
            <span>Price</span>
            <span>Status / updated</span>
            <span className="text-right">Actions</span>
          </div>
          <ul className="divide-y divide-stone-100">
            {products.map((product) => {
              const imageCount =
                (product.images?.length ?? 0) + Number(Boolean(product.image_url));
              return (
                <li
                  key={product.id}
                  className="grid grid-cols-[24px_minmax(0,1fr)] items-center gap-x-3 gap-y-3 p-3 sm:p-4 lg:grid-cols-[32px_minmax(0,2fr)_minmax(120px,0.8fr)_110px_150px_auto] lg:gap-4"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.has(product.id)}
                    onChange={(event) =>
                      toggleProductSelection(product.id, event.target.checked)
                    }
                    aria-label={`Select ${product.name}`}
                    className="h-4 w-4 justify-self-center rounded border-stone-300 accent-[#059669]"
                  />
                  <div className="flex min-w-0 items-center gap-3 lg:col-auto">
                    <ProductImage
                      product={product}
                      className="h-14 w-14 shrink-0 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-display text-sm font-semibold text-stone-900 sm:text-base">
                          {product.name}
                        </h2>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium lg:hidden ${
                            product.is_published
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-stone-100 text-stone-600"
                          }`}
                        >
                          {product.is_published ? "Published" : "Draft"}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-stone-500">
                        {product.brand || "No brand"}
                        {product.sku ? ` · SKU ${product.sku}` : ""}
                        {product.featured && (
                          <Star
                            aria-label="Featured"
                            className="ml-1 inline h-3.5 w-3.5 fill-amber-400 text-amber-500"
                          />
                        )}
                      </p>
                      <p className="mt-1 text-[11px] text-stone-400">
                        {imageCount} image{imageCount === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>

                  <div className="col-start-2 min-w-0 lg:col-auto">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-stone-400 lg:hidden">
                      Category
                    </span>
                    <p className="truncate text-xs text-stone-600 sm:text-sm">
                      {categoryNameBySlug.get(product.category_slug) ??
                        "Uncategorized"}
                    </p>
                  </div>

                  <div className="col-start-2 text-left lg:col-auto">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-stone-400 lg:hidden">
                      Price
                    </span>
                    <p className="font-mono text-sm font-semibold text-[#059669]">
                      {product.price_usd == null
                        ? "Not set"
                        : currencyFormatter.format(product.price_usd)}
                    </p>
                  </div>

                  <div className="hidden lg:block">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                        product.is_published
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-stone-100 text-stone-600"
                      }`}
                    >
                      {product.is_published ? "Published" : "Draft"}
                    </span>
                    <p className="mt-1 text-[11px] text-stone-400">
                      Updated {formatProductDate(product.updated_at)}
                    </p>
                  </div>

                  <div className="col-start-2 flex flex-wrap justify-end gap-1.5 border-t border-stone-100 pt-2 lg:col-auto lg:border-0 lg:pt-0">
                    <button
                      type="button"
                      onClick={() => setDialog({ type: "details", product })}
                      aria-label={`View ${product.name} details`}
                      title="View product"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span className="hidden xl:inline">View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDialog({ type: "form", product })}
                      aria-label={`Edit ${product.name}`}
                      title="Edit product"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span className="hidden xl:inline">Edit</span>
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
                      onClick={() => setDialog({ type: "delete", product })}
                      aria-label={`Delete ${product.name}`}
                      title="Delete product"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 px-2.5 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="hidden xl:inline">Delete</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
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
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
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
      {dialog?.type === "bulk-delete" && (
        <ConfirmBulkProductDeleteDialog
          count={dialog.productIds.length}
          onConfirm={() => void handleDeleteSelected()}
          onCancel={() => setDialog(null)}
          deleting={deleting}
        />
      )}
    </div>
  );
}

export { AdminProductsPage };
