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
                  <p className="font-mono text-sm font-semibold text-[#059669]">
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
    </div>
  );
}

export { AdminProductsPage };
