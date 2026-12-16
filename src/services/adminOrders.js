const ADMIN_ORDER_PAGE_SIZE = 20;
const MAX_ADMIN_ORDER_PAGE_SIZE = 100;
const ADMIN_ORDER_STATUSES = new Set([
  "all",
  "Pending Review",
  "Confirmed",
  "Completed",
  "Cancelled",
]);

function assertClient(client) {
  if (!client) throw new Error("Supabase is not configured.");
}

function throwQueryError(label, error) {
  if (error) {
    throw new Error(`${label}: ${error.message || "database request failed."}`, {
      cause: error,
    });
  }
}

async function listAdminOrders(
  client,
  { search = "", status = "all", page = 0, pageSize = ADMIN_ORDER_PAGE_SIZE } = {},
) {
  assertClient(client);
  if (!ADMIN_ORDER_STATUSES.has(status)) {
    throw new Error("Choose a valid order status filter.");
  }

  const safePageSize = Math.min(
    MAX_ADMIN_ORDER_PAGE_SIZE,
    Math.max(1, Math.trunc(Number(pageSize) || ADMIN_ORDER_PAGE_SIZE)),
  );
  const safePage = Math.max(0, Math.trunc(Number(page) || 0));
  let query = client
    .from("inquiries")
    .select(
      "id,profile_id,reference_code,order_number,product_id,product_name,product_sku,quantity,unit_price_usd,item_subtotal_usd,phone,delivery_district,delivery_instructions,delivery_method,delivery_lat,delivery_lng,note,delivery_fee_usd,discount_usd,grand_total_usd,payment_method,payment_status,transaction_reference,status,created_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (status !== "all") query = query.eq("status", status);
  const term = String(search)
    .trim()
    .replace(/[%_*(),]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 80);
  if (term) {
    const pattern = `%${term}%`;
    query = query.or(
      `reference_code.ilike.${pattern},product_name.ilike.${pattern},phone.ilike.${pattern},delivery_district.ilike.${pattern}`,
    );
  }
  query = query.range(safePage * safePageSize, safePage * safePageSize + safePageSize - 1);

  const { data, error, count } = await query;
  throwQueryError("Unable to load orders", error);
  const orders = data ?? [];
  const profileIds = [...new Set(orders.map(({ profile_id }) => profile_id).filter(Boolean))];
  let profilesById = new Map();
  if (profileIds.length > 0) {
    const { data: profiles, error: profilesError } = await client
      .from("profiles")
      .select("id,display_name,username,telegram_id")
      .in("id", profileIds);
    throwQueryError("Unable to load order buyers", profilesError);
    profilesById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  }

  return {
    orders: orders.map((order) => ({
      ...order,
      buyer: profilesById.get(order.profile_id) ?? null,
    })),
    totalCount: count ?? 0,
  };
}

async function updateAdminOrderStatus(client, orderId, status) {
  assertClient(client);
  if (typeof orderId !== "string" || !orderId.trim()) {
    throw new Error("Choose a valid order.");
  }
  if (!new Set(["Confirmed", "Completed", "Cancelled"]).has(status)) {
    throw new Error("Choose a valid next order status.");
  }
  const { data, error } = await client.rpc("admin_update_order_status", {
    p_order_id: orderId,
    p_status: status,
  });
  throwQueryError("Unable to update order status", error);
  return data;
}

export {
  ADMIN_ORDER_PAGE_SIZE,
  listAdminOrders,
  updateAdminOrderStatus,
};
