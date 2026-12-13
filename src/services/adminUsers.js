const ADMIN_USER_PAGE_SIZE = 20;
const MAX_ADMIN_USER_PAGE_SIZE = 100;
const USER_STATUSES = new Set(["all", "active", "blocked"]);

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

async function listAdminUsers(
  client,
  {
    search = "",
    status = "all",
    page = 0,
    pageSize = ADMIN_USER_PAGE_SIZE,
  } = {},
) {
  assertClient(client);
  if (!USER_STATUSES.has(status)) {
    throw new Error("Choose a valid user status filter.");
  }
  const safePageSize = Math.min(
    MAX_ADMIN_USER_PAGE_SIZE,
    Math.max(1, Math.trunc(Number(pageSize) || ADMIN_USER_PAGE_SIZE)),
  );
  const safePage = Math.max(0, Math.trunc(Number(page) || 0));
  const { data, error } = await client.rpc("admin_list_users", {
    p_search: String(search).trim().replace(/^@/, "").slice(0, 120),
    p_status: status,
    p_limit: safePageSize,
    p_offset: safePage * safePageSize,
  });
  throwQueryError("Unable to load users", error);
  return data ?? [];
}

async function getAdminUserDetails(client, profileId) {
  assertClient(client);
  if (typeof profileId !== "string" || !profileId.trim()) {
    throw new Error("Choose a valid user.");
  }
  const { data, error } = await client.rpc("admin_get_user_details", {
    p_profile_id: profileId,
  });
  throwQueryError("Unable to load user details", error);
  if (!data) throw new Error("Verified Telegram user not found.");
  return { ...data, profile_id: data.profileId };
}

async function setAdminUserBlocked(client, profileId, isBlocked) {
  assertClient(client);
  if (typeof profileId !== "string" || !profileId.trim()) {
    throw new Error("Choose a valid user.");
  }
  if (typeof isBlocked !== "boolean") {
    throw new Error("Choose a valid account status.");
  }
  const { data, error } = await client.rpc("admin_set_user_blocked", {
    p_profile_id: profileId,
    p_is_blocked: isBlocked,
  });
  throwQueryError(
    isBlocked ? "Unable to block user" : "Unable to unblock user",
    error,
  );
  if (!data) throw new Error("Verified Telegram user not found.");
  return data;
}

export {
  ADMIN_USER_PAGE_SIZE,
  MAX_ADMIN_USER_PAGE_SIZE,
  getAdminUserDetails,
  listAdminUsers,
  setAdminUserBlocked,
};
