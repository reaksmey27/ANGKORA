import assert from "node:assert/strict";
import test from "node:test";
import {
  ADMIN_ROLES,
  canModifyAdminAccount,
  computeOverviewStats,
  formatAdminRoleLabel,
  formatMemberRoleLabel,
  hasPermission,
  isActiveAdminRecord,
  MEMBER_ROLES,
  slugifyCategory
} from "./adminRbac.js";
import {
  hashPassword,
  signAdminToken,
  verifyAdminToken,
  verifyPassword
} from "../../server/adminCrypto.js";
test("scrypt password hashing verifies matching password and rejects mismatches", () => {
  const hash = hashPassword("Malis@2026Secure");
  assert.equal(hash.includes(":"), true);
  assert.equal(verifyPassword("Malis@2026Secure", hash), true);
  assert.equal(verifyPassword("WrongPassword!", hash), false);
  assert.equal(verifyPassword("Malis@2026Secure", "invalid-hash"), false);
});
test("HMAC admin tokens validate authentic tokens and reject tampering or expiry", () => {
  const secret = "test-signing-secret-0123456789abcdef";
  const now = 178e7;
  const token = signAdminToken(
    { sub: "adm-1", email: "lead@malis.kh", role: "admin" },
    secret,
    3600,
    now
  );
  const valid = verifyAdminToken(token, secret, now + 60);
  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.payload.sub, "adm-1");
    assert.equal(valid.payload.role, "admin");
  }
  const tampered = `${token.slice(0, -4)}zzzz`;
  assert.equal(verifyAdminToken(tampered, secret, now + 60).valid, false);
  assert.equal(verifyAdminToken(token, "wrong-secret", now + 60).valid, false);
  assert.equal(verifyAdminToken(token, secret, now + 4e3).valid, false);
});
test("RBAC exposes only Admin and Buyer roles with no VIP or extra sub-roles", () => {
  assert.deepEqual(ADMIN_ROLES, ["admin"]);
  assert.deepEqual(MEMBER_ROLES, ["buyer", "admin"]);
  assert.equal(formatAdminRoleLabel("admin"), "Admin");
  assert.equal(formatMemberRoleLabel("buyer"), "Buyer");
  assert.equal(formatMemberRoleLabel("admin"), "Admin");
  assert.equal(hasPermission("admin", "admins:manage"), true);
  assert.equal(hasPermission("admin", "settings:write"), true);
  assert.equal(hasPermission("admin", "content:write"), true);
  assert.equal(hasPermission("admin", "users:moderate"), true);
});
test("canModifyAdminAccount blocks self-deactivation and last admin removal", () => {
  const selfAttempt = canModifyAdminAccount({
    actorId: "adm-1",
    actorRole: "admin",
    targetId: "adm-1",
    targetCurrentRole: "admin",
    nextRole: "admin",
    nextActive: false,
    activeSuperAdminCount: 2
  });
  assert.equal(selfAttempt.allowed, false);
  const lastAdminDisable = canModifyAdminAccount({
    actorId: "adm-1",
    actorRole: "admin",
    targetId: "adm-2",
    targetCurrentRole: "admin",
    nextRole: "admin",
    nextActive: false,
    activeSuperAdminCount: 1
  });
  assert.equal(lastAdminDisable.allowed, false);
  const allowedEdit = canModifyAdminAccount({
    actorId: "adm-1",
    actorRole: "admin",
    targetId: "adm-2",
    targetCurrentRole: "admin",
    nextRole: "admin",
    nextActive: false,
    activeSuperAdminCount: 2
  });
  assert.equal(allowedEdit.allowed, true);
});
test("admin dashboard access requires an active admin or super admin role", () => {
  assert.equal(isActiveAdminRecord({ role: "admin", is_active: true }), true);
  assert.equal(isActiveAdminRecord({ role: "super_admin", is_active: true }), true);
  assert.equal(isActiveAdminRecord({ role: "admin", is_active: false }), false);
  assert.equal(isActiveAdminRecord({ role: "content_manager", is_active: true }), false);
  assert.equal(isActiveAdminRecord(null), false);
});
test("computeOverviewStats and slugifyCategory compute accurate dashboard aggregates", () => {
  assert.equal(slugifyCategory("Gift Boxes & Sets!"), "gift-boxes-sets");
  const now = Date.parse("2026-12-09T12:00:00.000Z");
  const users = [
    {
      id: "u1",
      telegramId: 1001,
      username: "sophea",
      displayName: "Sophea Chea",
      phone: "+855 12 000 001",
      city: "Koh Pich",
      hairProfile: "Normal",
      memberTier: "Buyer",
      memberRole: "buyer",
      isBanned: false,
      bannedReason: "",
      telegramVerified: true,
      joinedAt: "2026-12-08T10:00:00.000Z",
      lastActiveAt: "2026-12-09T10:00:00.000Z",
      inquiriesCount: 1,
      recentInquiries: [
        {
          id: "inq-1",
          referenceCode: "MC-1042",
          productId: "malis-shampoo",
          productName: "Malis White Truffle Shampoo",
          quantity: 1,
          deliveryDistrict: "Koh Pich",
          note: "",
          status: "Pending Review",
          createdAt: "2026-12-09T10:00:00.000Z"
        }
      ]
    },
    {
      id: "u2",
      telegramId: 1002,
      username: "dara",
      displayName: "Dara Sok",
      phone: "+855 12 000 002",
      city: "BKK1",
      hairProfile: "Oily Scalp",
      memberTier: "Buyer",
      memberRole: "buyer",
      isBanned: true,
      bannedReason: "Repeated spam inquiries",
      telegramVerified: true,
      joinedAt: "2026-10-01T10:00:00.000Z",
      lastActiveAt: "2026-12-09T11:00:00.000Z",
      inquiriesCount: 0,
      recentInquiries: []
    }
  ];
  const content = [
    {
      id: "c1",
      sku: "ML-1",
      name: "Item 1",
      subtitle: "Sub",
      category: "hair-care",
      volume: "500 ml",
      keyIngredients: ["Truffle"],
      ritualStep: "Step 1",
      description: "Desc",
      availability: "In Stock",
      isPublished: true,
      updatedAt: "2026-12-09T10:00:00.000Z"
    },
    {
      id: "c2",
      sku: "ML-2",
      name: "Item 2",
      subtitle: "Sub",
      category: "tools",
      volume: "1 Unit",
      keyIngredients: ["Silicone"],
      ritualStep: "Step 2",
      description: "Desc",
      availability: "In Stock",
      isPublished: false,
      updatedAt: "2026-12-09T10:00:00.000Z"
    }
  ];
  const stats = computeOverviewStats({ users, content, nowMs: now });
  assert.equal(stats.totalUsers, 2);
  assert.equal(stats.activeUsers, 1);
  assert.equal(stats.newRegistrations7d, 1);
  assert.equal(stats.bannedUsers, 1);
  assert.equal(stats.publishedContent, 1);
  assert.equal(stats.totalContent, 2);
  assert.equal(stats.openInquiries, 1);
});
