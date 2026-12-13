function assertClient(client) {
  if (!client) throw new Error("Supabase is not configured.");
}

function assertArray(value, label) {
  if (!Array.isArray(value)) {
    throw new Error(`Reports response is missing ${label}.`);
  }
  return value;
}

function assertCount(value, label) {
  const count = Number(value);
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error(`Reports response contains an invalid ${label}.`);
  }
  return count;
}

function normalizeAdminReports(data) {
  if (!data || typeof data !== "object" || !data.summary) {
    throw new Error("Reports response is incomplete.");
  }
  if (!data.sales || typeof data.sales.available !== "boolean") {
    throw new Error("Reports response is missing sales availability.");
  }

  return {
    summary: {
      totalProducts: assertCount(data.summary.totalProducts, "product count"),
      publishedProducts: assertCount(
        data.summary.publishedProducts,
        "published product count",
      ),
      draftProducts: assertCount(data.summary.draftProducts, "draft count"),
      productsCreated: assertCount(
        data.summary.productsCreated,
        "product growth count",
      ),
      totalUsers: assertCount(data.summary.totalUsers, "user count"),
      newUsers: assertCount(data.summary.newUsers, "new user count"),
    },
    productGrowth: assertArray(data.productGrowth, "product growth"),
    userGrowth: assertArray(data.userGrowth, "user growth"),
    categories: assertArray(data.categories, "category report"),
    productPublishing: {
      published: assertCount(
        data.productPublishing?.published,
        "published product count",
      ),
      draft: assertCount(data.productPublishing?.draft, "draft product count"),
    },
    productPerformance: assertArray(
      data.productPerformance,
      "product performance",
    ),
    sales: {
      available: data.sales.available,
      orders: data.sales.orders ?? null,
      revenue: data.sales.revenue ?? null,
      message: String(data.sales.message || ""),
    },
    range: data.range ?? null,
  };
}

async function fetchAdminReports(client, period, timezone) {
  assertClient(client);
  if (!period?.valid || !period.from || !period.to) {
    throw new Error("Choose a valid report date range.");
  }

  const { data, error } = await client.rpc("admin_get_reports", {
    p_from: period.from,
    p_to: period.to,
    p_timezone: timezone || "Asia/Phnom_Penh",
  });
  if (error) {
    throw new Error(
      `Unable to load reports: ${error.message || "database request failed."}`,
      { cause: error },
    );
  }
  return normalizeAdminReports(data);
}

export { fetchAdminReports, normalizeAdminReports };
