async function fetchAdminDashboardData(client) {
  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const queries = [
    [
      "users",
      client.from("profiles").select("id", { count: "exact", head: true }),
    ],
    [
      "products",
      client.from("catalog_items").select("id", { count: "exact", head: true }),
    ],
    [
      "published products",
      client
        .from("catalog_items")
        .select("id", { count: "exact", head: true })
        .eq("is_published", true),
    ],
    [
      "recent activity",
      client
        .from("user_activity")
        .select("id, title, detail, category, created_at")
        .order("created_at", { ascending: false })
        .limit(6),
    ],
    [
      "latest products",
      client
        .from("catalog_items")
        .select("id, name, price_usd, image_url, is_published, created_at")
        .order("created_at", { ascending: false })
        .limit(6),
    ],
    [
      "active events",
      client
        .from("events")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true)
        .lte("starts_at", new Date().toISOString())
        .gt("ends_at", new Date().toISOString()),
    ],
  ];

  const results = await Promise.all(queries.map(([, query]) => query));
  const failedQueryIndex = results.findIndex((result) => result.error);
  if (failedQueryIndex !== -1) {
    const [label] = queries[failedQueryIndex];
    const queryError = results[failedQueryIndex].error;
    throw new Error(
      `Unable to load ${label}: ${queryError.message || "database request failed."}`,
      { cause: queryError },
    );
  }

  const [
    users,
    products,
    published,
    recentActivity,
    latestProducts,
    activeEvents,
  ] = results;
  const totalProducts = products.count ?? 0;
  const publishedProducts = published.count ?? 0;

  return {
    metrics: {
      totalUsers: users.count ?? 0,
      totalProducts,
      publishedProducts,
      draftProducts: Math.max(totalProducts - publishedProducts, 0),
      totalOrders: 0,
      totalSales: 0,
      totalRevenue: 0,
      activeEvents: activeEvents.count ?? 0,
    },
    recentActivity: recentActivity.data ?? [],
    latestProducts: latestProducts.data ?? [],
    salesCharts: {
      daily: [],
      weekly: [],
      monthly: [],
      revenueComparison: [],
      orders: [],
      topProducts: [],
    },
  };
}

export { fetchAdminDashboardData };
