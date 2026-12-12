import crypto from "node:crypto";
import {
  computeOverviewStats,
  ROLE_PERMISSIONS,
  slugifyCategory
} from "../src/utils/adminRbac.js";
import {
  hashPassword,
  safeTimingEqualText,
  verifyPassword
} from "./adminCrypto.js";
function toPublicAdmin(account) {
  return {
    id: account.id,
    email: account.email,
    displayName: account.displayName,
    role: account.role,
    permissions: ROLE_PERMISSIONS[account.role],
    isActive: account.isActive,
    lastLoginAt: account.lastLoginAt,
    createdAt: account.createdAt
  };
}
class SharedBackendStore {
  sessionSecret;
  admins = [];
  categories = [];
  content = [];
  users = [];
  activityFeed = [];
  auditLogs = [];
  settings;
  constructor() {
    this.sessionSecret = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString("hex");
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const displayName = process.env.ADMIN_DISPLAY_NAME?.trim();
    if (process.env.ADMIN_PASSCODE && email && displayName) {
      const now = new Date().toISOString();
      this.admins.push({
        id: crypto.randomUUID(),
        email,
        displayName,
        role: "admin",
        passwordHash: null,
        usesEnvPasscode: true,
        isActive: true,
        lastLoginAt: null,
        createdAt: now
      });
    }
    this.settings = {
      brandName: "Malis Care",
      conciergeLocation: "",
      supportHours: "",
      heroNotice: "",
      maintenanceMode: false,
      allowNewInquiries: true,
      defaultLanguage: "en",
      defaultTheme: "light",
      updatedAt: new Date().toISOString()
    };
  }
  needsInitialAdminSetup() {
    return this.admins.length === 0;
  }
  findAdminById(id) {
    return this.admins.find((a) => a.id === id);
  }
  verifyAdminCredentials(email, password) {
    const normalizedEmail = email.trim().toLowerCase();
    const envPasscode = process.env.ADMIN_PASSCODE || "";
    const account = this.admins.find((a) => a.email.toLowerCase() === normalizedEmail);
    if (!account || !account.isActive) return null;
    if (account.usesEnvPasscode) {
      if (!envPasscode) return null;
      return safeTimingEqualText(password, envPasscode) ? account : null;
    }
    if (!account.passwordHash) return null;
    return verifyPassword(password, account.passwordHash) ? account : null;
  }
  claimInitialAdmin(input) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const admin = {
      id: `adm-${Date.now()}`,
      email: input.email.trim().toLowerCase(),
      displayName: input.displayName.trim(),
      role: "admin",
      passwordHash: hashPassword(input.password),
      usesEnvPasscode: false,
      isActive: true,
      lastLoginAt: now,
      createdAt: now
    };
    this.admins.push(admin);
    this.recordAudit(
      admin,
      "admin_setup_claimed",
      "auth",
      admin.id,
      `First Admin account initialized for ${admin.email}`
    );
    return toPublicAdmin(admin);
  }
  recordAudit(actor, action, targetType, targetId, summary) {
    const entry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorAdminId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action,
      targetType,
      targetId,
      summary,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.auditLogs.unshift(entry);
    if (this.auditLogs.length > 200) {
      this.auditLogs.length = 200;
    }
    return entry;
  }
  listPublicAdmins() {
    return this.admins.map(toPublicAdmin);
  }
  toPublicAdmin(account) {
    return toPublicAdmin(account);
  }
  getPublicBootstrap(usernameOrTelegramId) {
    const activeCatSlugs = new Set(
      this.categories.filter((c) => c.isActive).map((c) => c.slug)
    );
    const items = this.content.filter((item) => item.isPublished && activeCatSlugs.has(item.category)).map(({ isPublished: _pub, updatedAt: _upd, ...rest }) => rest);
    let matchedUser;
    if (usernameOrTelegramId?.telegramId) {
      matchedUser = this.users.find(
        (u) => u.telegramId === usernameOrTelegramId.telegramId
      );
    } else if (usernameOrTelegramId?.username) {
      const clean = usernameOrTelegramId.username.trim().toLowerCase();
      matchedUser = this.users.find((u) => u.username.toLowerCase() === clean);
    }
    return {
      categories: [...this.categories].sort((a, b) => a.sortOrder - b.sortOrder),
      items,
      settings: this.settings,
      userStatus: matchedUser ? {
        isBanned: matchedUser.isBanned,
        bannedReason: matchedUser.bannedReason,
        memberRole: matchedUser.memberRole
      } : null
    };
  }
  syncMemberProfile(input) {
    const cleanUsername = (input.username ?? "").trim().replace(/^@/, "");
    const existing = this.users.find(
      (u) => input.telegramId != null && u.telegramId === input.telegramId ||
        cleanUsername && u.username.toLowerCase() === cleanUsername.toLowerCase()
    );
    const now = (/* @__PURE__ */ new Date()).toISOString();
    if (existing) {
      existing.displayName = input.displayName.trim() || existing.displayName;
      existing.phone = input.phone.trim() || existing.phone;
      existing.city = input.city.trim() || existing.city;
      if (typeof input.addressLat === "number" && typeof input.addressLng === "number") {
        existing.addressLat = input.addressLat;
        existing.addressLng = input.addressLng;
      }
      if (typeof input.addressPlaceId === "string") {
        existing.addressPlaceId = input.addressPlaceId;
      }
      existing.hairProfile = input.hairProfile.trim() || existing.hairProfile;
      existing.telegramVerified = existing.telegramVerified || input.telegramVerified;
      existing.lastActiveAt = now;
      return existing;
    }
    const created = {
      id: `usr-${Date.now()}`,
      telegramId: input.telegramId,
      username: cleanUsername,
      displayName: input.displayName.trim(),
      phone: input.phone.trim(),
      city: input.city.trim(),
      addressLat: input.addressLat,
      addressLng: input.addressLng,
      addressPlaceId: input.addressPlaceId,
      hairProfile: input.hairProfile.trim(),
      memberTier: "Buyer",
      memberRole: "buyer",
      isBanned: false,
      bannedReason: "",
      telegramVerified: input.telegramVerified,
      joinedAt: now,
      lastActiveAt: now,
      inquiriesCount: 0,
      recentInquiries: []
    };
    this.users.unshift(created);
    this.activityFeed.unshift({
      id: `feed-${Date.now()}`,
      title: "New member joined",
      detail: `Registered from ${created.city}`,
      category: "profile",
      actorName: created.displayName,
      createdAt: now
    });
    return created;
  }
  recordMemberInquiry(input) {
    if (!this.settings.allowNewInquiries) {
      return {
        ok: false,
        reason: "New product inquiries are temporarily paused by store administration."
      };
    }
    const cleanPhone = typeof input.inquiry.phone === "string" ? input.inquiry.phone.trim().slice(0, 32) : "";
    const user = this.syncMemberProfile({
      telegramId: input.telegramId,
      username: input.username,
      displayName: input.displayName,
      phone: cleanPhone,
      city: input.inquiry.deliveryDistrict,
      hairProfile: "",
      telegramVerified: false
    });
    if (user.isBanned) {
      return {
        ok: false,
        reason: user.bannedReason || "Account access has been suspended."
      };
    }
    const storedInquiry = {
      ...input.inquiry,
      phone: cleanPhone || void 0
    };
    user.inquiriesCount += 1;
    user.recentInquiries.unshift(storedInquiry);
    user.lastActiveAt = (/* @__PURE__ */ new Date()).toISOString();
    this.activityFeed.unshift({
      id: `feed-${Date.now()}`,
      title: `Submitted inquiry ${storedInquiry.referenceCode}`,
      detail: `${storedInquiry.quantity} \xD7 ${storedInquiry.productName} \xB7 ${storedInquiry.deliveryDistrict}${cleanPhone ? ` \xB7 ${cleanPhone}` : ""}`,
      category: "inquiry",
      actorName: user.displayName,
      createdAt: storedInquiry.createdAt
    });
    return { ok: true };
  }
  buildOverviewAnalytics() {
    const kpis = computeOverviewStats({
      users: this.users,
      content: this.content
    });
    const chartSeries = [];
    const now = /* @__PURE__ */ new Date();
    for (let offset = 6; offset >= 0; offset -= 1) {
      const day = new Date(now);
      day.setDate(now.getDate() - offset);
      const dayKey = day.toISOString().slice(0, 10);
      const label = day.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const joinedCount = this.users.filter(
        (u) => u.joinedAt.slice(0, 10) === dayKey
      ).length;
      const activeCount = this.users.filter(
        (u) => !u.isBanned && u.lastActiveAt.slice(0, 10) === dayKey
      ).length;
      const dayInquiries = this.users.reduce(
        (acc, u) => acc + u.recentInquiries.filter((inq) => inq.createdAt.slice(0, 10) === dayKey).length,
        0
      );
      chartSeries.push({
        date: dayKey,
        label,
        activeUsers: activeCount,
        newRegistrations: joinedCount,
        inquiries: dayInquiries
      });
    }
    return {
      kpis,
      chartSeries,
      recentActivities: this.activityFeed.slice(0, 10),
      recentAuditLogs: this.auditLogs.slice(0, 8)
    };
  }
  createUniqueCategorySlug(name) {
    const base = slugifyCategory(name) || `category-${Date.now()}`;
    let candidate = base;
    let counter = 2;
    while (this.categories.some((c) => c.slug === candidate)) {
      candidate = `${base}-${counter}`;
      counter += 1;
    }
    return candidate;
  }
  setUserRole(userId, role) {
    const user = this.users.find((u) => u.id === userId);
    if (!user) return null;
    user.memberRole = role;
    user.memberTier = role === "admin" ? "Admin" : "Buyer";
    return user;
  }
}
const sharedStore = new SharedBackendStore();
export {
  sharedStore
};
