function csvCell(value) {
  let text = value == null ? "" : String(value);
  if (typeof value === "string" && /^[\s\uFEFF]*[=+\-@]/.test(value)) {
    text = `'${text}`;
  }
  return `"${text.replaceAll('"', '""')}"`;
}

function createAdminReportsCsv(
  reports,
  { categories = reports.categories, products = reports.productPerformance } = {},
) {
  const rows = [
    ["Report", "Metric", "Value", "Details"],
    ["Summary", "Total products", reports.summary.totalProducts, ""],
    ["Summary", "Published products", reports.summary.publishedProducts, ""],
    ["Summary", "Draft products", reports.summary.draftProducts, ""],
    ["Summary", "Products created in selected range", reports.summary.productsCreated, ""],
    ["Summary", "Total users", reports.summary.totalUsers, ""],
    ["Summary", "New users in selected range", reports.summary.newUsers, ""],
    ...reports.productGrowth.map(({ label, count }) => [
      "Product growth",
      label,
      count,
      "",
    ]),
    ...reports.userGrowth.map(({ label, count }) => [
      "User growth",
      label,
      count,
      "",
    ]),
    ...categories.map((category) => [
      "Category distribution",
      category.name,
      category.count,
      category.nameKm || category.slug || "",
    ]),
    ["Product publishing", "Published", reports.productPublishing.published, ""],
    ["Product publishing", "Draft", reports.productPublishing.draft, ""],
    ...products.map((product) => [
      "Product inquiry interest",
      product.name,
      product.inquiries,
      [product.category, product.published ? "Published" : "Draft"]
        .filter(Boolean)
        .join(" · "),
    ]),
  ];

  if (!reports.sales.available) {
    rows.push([
      "Sales and revenue",
      "Unavailable",
      "",
      reports.sales.message || "No order or payment data is available.",
    ]);
  } else {
    rows.push(["Sales and revenue", "Orders", reports.sales.orders, ""]);
    rows.push(["Sales and revenue", "Revenue", reports.sales.revenue, ""]);
  }

  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export { createAdminReportsCsv };
