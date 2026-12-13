import assert from "node:assert/strict";
import test from "node:test";
import {
  ADMIN_USER_PAGE_SIZE,
  getAdminUserDetails,
  listAdminUsers,
  MAX_ADMIN_USER_PAGE_SIZE,
  setAdminUserBlocked,
} from "./adminUsers.js";

function createSupabaseMock(response = { data: [], error: null }) {
  const calls = [];
  return {
    calls,
    client: {
      rpc(name, payload) {
        calls.push({ name, payload });
        return Promise.resolve(response);
      },
    },
  };
}

test("user listing requests an admin-only page with safe search and pagination", async () => {
  const { calls, client } = createSupabaseMock({
    data: [{ profile_id: "profile-1", total_count: 21 }],
    error: null,
  });
  const rows = await listAdminUsers(client, {
    search: "  @sophea ",
    status: "active",
    page: 1,
  });

  assert.equal(rows[0].profile_id, "profile-1");
  assert.deepEqual(calls, [
    {
      name: "admin_list_users",
      payload: {
        p_search: "sophea",
        p_status: "active",
        p_limit: ADMIN_USER_PAGE_SIZE,
        p_offset: ADMIN_USER_PAGE_SIZE,
      },
    },
  ]);
});

test("user page size and status values are bounded before calling Supabase", async () => {
  const { calls, client } = createSupabaseMock({ data: [], error: null });
  await listAdminUsers(client, {
    status: "blocked",
    page: -1,
    pageSize: 500,
  });
  assert.equal(calls[0].payload.p_limit, MAX_ADMIN_USER_PAGE_SIZE);
  assert.equal(calls[0].payload.p_offset, 0);
  await assert.rejects(
    listAdminUsers(client, { status: "administrator" }),
    /valid user status/,
  );
});

test("user details and block actions use internal profile UUIDs, not Telegram IDs", async () => {
  const { calls, client } = createSupabaseMock({
    data: {
      profileId: "internal-profile-uuid",
      fullName: "Sophea Chea",
      activity: [],
    },
    error: null,
  });
  const details = await getAdminUserDetails(client, "internal-profile-uuid");
  assert.equal(details.profile_id, "internal-profile-uuid");
  await setAdminUserBlocked(client, "internal-profile-uuid", true);
  await setAdminUserBlocked(client, "internal-profile-uuid", false);
  assert.deepEqual(calls, [
    {
      name: "admin_get_user_details",
      payload: { p_profile_id: "internal-profile-uuid" },
    },
    {
      name: "admin_set_user_blocked",
      payload: {
        p_profile_id: "internal-profile-uuid",
        p_is_blocked: true,
      },
    },
    {
      name: "admin_set_user_blocked",
      payload: {
        p_profile_id: "internal-profile-uuid",
        p_is_blocked: false,
      },
    },
  ]);
});

test("Supabase user-management errors are surfaced to the admin", async () => {
  const { client } = createSupabaseMock({
    data: null,
    error: { message: "permission denied" },
  });
  await assert.rejects(listAdminUsers(client), /Unable to load users: permission denied/);
  await assert.rejects(
    setAdminUserBlocked(client, "profile-1", true),
    /Unable to block user: permission denied/,
  );
});
