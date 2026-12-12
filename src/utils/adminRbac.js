const ADMIN_ROLES = ["admin"];
const MEMBER_ROLES = ["buyer", "admin"];
const ROLE_PERMISSIONS = {
  admin: [
    "overview:read",
    "users:read",
    "users:moderate",
    "content:read",
    "content:write",
    "admins:read",
    "admins:manage",
    "logs:read",
    "settings:read",
    "settings:write"
  ]
};
function hasPermission(role, permission) {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}
function isActiveAdminRecord(record) {
  return Boolean(
    record?.is_active && ["admin", "super_admin"].includes(record.role)
  );
}
function formatAdminRoleLabel(_role) {
  return "Admin";
}
function formatMemberRoleLabel(role) {
  return role === "admin" ? "Admin" : "Buyer";
}
function canModifyAdminAccount(params) {
  if (params.actorRole !== "admin") {
    return { allowed: false, reason: "Only an Admin can modify admin accounts." };
  }
  if (params.actorId === params.targetId) {
    return {
      allowed: false,
      reason: "Administrators cannot change their own role or deactivate themselves."
    };
  }
  const removingAdminPrivilege = params.targetCurrentRole === "admin" && (params.nextRole !== "admin" || !params.nextActive);
  if (removingAdminPrivilege && params.activeSuperAdminCount <= 1) {
    return {
      allowed: false,
      reason: "At least one active Admin account must remain."
    };
  }
  return { allowed: true };
}
function slugifyCategory(input) {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function computeOverviewStats(params) {
  const now = params.nowMs ?? Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1e3;
  const twoDaysMs = 2 * 24 * 60 * 60 * 1e3;
  let activeUsers = 0;
  let newRegistrations7d = 0;
  let bannedUsers = 0;
  let openInquiries = 0;
  for (const user of params.users) {
    if (user.isBanned) {
      bannedUsers += 1;
    } else {
      const lastActive = Date.parse(user.lastActiveAt);
      if (!Number.isNaN(lastActive) && now - lastActive <= twoDaysMs) {
        activeUsers += 1;
      }
    }
    const joined = Date.parse(user.joinedAt);
    if (!Number.isNaN(joined) && now - joined <= sevenDaysMs) {
      newRegistrations7d += 1;
    }
    for (const inq of user.recentInquiries) {
      if (inq.status === "Pending Review" || inq.status === "Confirmed") {
        openInquiries += 1;
      }
    }
  }
  const publishedContent = params.content.filter((item) => item.isPublished).length;
  return {
    totalUsers: params.users.length,
    activeUsers,
    newRegistrations7d,
    publishedContent,
    totalContent: params.content.length,
    bannedUsers,
    openInquiries
  };
}
export {
  ADMIN_ROLES,
  MEMBER_ROLES,
  ROLE_PERMISSIONS,
  canModifyAdminAccount,
  computeOverviewStats,
  formatAdminRoleLabel,
  formatMemberRoleLabel,
  hasPermission,
  isActiveAdminRecord,
  slugifyCategory
};
