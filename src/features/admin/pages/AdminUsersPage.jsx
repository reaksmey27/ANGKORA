import { useEffect, useState } from "react";
import {
  AlertCircle,
  Ban,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { adminSupabase } from "../../../services/adminSupabase";
import {
  ADMIN_USER_PAGE_SIZE,
  getAdminUserDetails,
  listAdminUsers,
  setAdminUserBlocked,
} from "../../../services/adminUsers";

function formatDate(value, withTime = false) {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
  }).format(date);
}

function getUserName(user) {
  return user.full_name || user.fullName || "Telegram user";
}

function getProfileId(user) {
  return user.profile_id || user.profileId;
}

function getBlockedState(user) {
  return Boolean(user.is_banned ?? user.isBlocked);
}

function getInitials(name) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "U";
}

function UserAvatar({ user, size = "h-11 w-11" }) {
  const name = getUserName(user);
  const photoUrl = user.photo_url || user.photoUrl;
  return (
    <span className={`${size} inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-100 text-sm font-bold text-[#059669]`}>
      {photoUrl ? (
        <img
          src={photoUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      ) : (
        getInitials(name)
      )}
    </span>
  );
}

function UserStatus({ blocked }) {
  return blocked ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-800">
      <ShieldAlert className="h-3.5 w-3.5" />
      Blocked
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
      <ShieldCheck className="h-3.5 w-3.5" />
      Active
    </span>
  );
}

function UserRowActions({ user, onView, onModerate, busy }) {
  const blocked = getBlockedState(user);
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onView(user)}
        className="min-h-9 rounded-lg border border-stone-300 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50"
      >
        View details
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => onModerate(user)}
        className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold disabled:opacity-50 ${
          blocked
            ? "border border-emerald-300 text-emerald-800 hover:bg-emerald-50"
            : "border border-red-300 text-red-800 hover:bg-red-50"
        }`}
      >
        {blocked ? (
          <CheckCircle2 className="h-3.5 w-3.5" />
        ) : (
          <Ban className="h-3.5 w-3.5" />
        )}
        {busy ? "Saving…" : blocked ? "Unblock" : "Block"}
      </button>
    </div>
  );
}

function UserListSkeleton() {
  return (
    <div className="space-y-3" aria-label="Loading users">
      {Array.from({ length: 5 }, (_, index) => (
        <div
          key={index}
          className="h-20 animate-pulse rounded-2xl border border-stone-200 bg-white"
        />
      ))}
    </div>
  );
}

function UserDetailsDialog({
  user,
  loading,
  error,
  onClose,
  onModerate,
  moderationBusy,
}) {
  if (!user) return null;
  const blocked = getBlockedState(user);
  const activity = user.activity ?? [];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-details-title"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-stone-200 p-5 sm:p-6">
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar user={user} size="h-14 w-14" />
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
                Verified Telegram account
              </p>
              <h2
                id="user-details-title"
                className="mt-1 truncate font-display text-xl font-bold text-stone-900"
              >
                {getUserName(user)}
              </h2>
              <p className="truncate text-sm text-stone-500">
                @{user.telegram_username || user.telegramUsername || "No username"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close user details"
            className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-5 p-5 sm:p-6">
          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {error}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-stone-200 p-3">
              <p className="text-xs font-medium text-stone-500">Telegram ID</p>
              <p className="mt-1 break-all font-mono text-sm text-stone-900">
                {user.telegram_id ?? user.telegramId ?? "Unavailable"}
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 p-3">
              <p className="text-xs font-medium text-stone-500">Account status</p>
              <div className="mt-1.5"><UserStatus blocked={blocked} /></div>
            </div>
            <div className="rounded-xl border border-stone-200 p-3">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500">
                <CalendarDays className="h-3.5 w-3.5" />
                Registered
              </p>
              <p className="mt-1 text-sm text-stone-900">
                {formatDate(user.created_at || user.createdAt, true)}
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 p-3">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500">
                <Clock3 className="h-3.5 w-3.5" />
                Last active
              </p>
              <p className="mt-1 text-sm text-stone-900">
                {formatDate(user.last_active_at || user.lastActiveAt, true)}
              </p>
            </div>
          </div>

          <section aria-label="User activity">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-stone-900">
                  Recent activity
                </h3>
                <p className="mt-1 text-xs text-stone-500">
                  Latest 50 account events. Private profile and address fields are not shown here.
                </p>
              </div>
              <span className="text-xs text-stone-500">
                {loading ? "Loading…" : `${activity.length} records`}
              </span>
            </div>
            {loading ? (
              <div className="mt-3 space-y-2">
                {Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className="h-14 animate-pulse rounded-xl bg-stone-100" />
                ))}
              </div>
            ) : activity.length > 0 ? (
              <ol className="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200">
                {activity.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-4 p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-800">{item.title}</p>
                      <p className="mt-1 text-xs capitalize text-stone-500">{item.category}</p>
                    </div>
                    <time className="shrink-0 text-right text-xs text-stone-500">
                      {formatDate(item.createdAt, true)}
                    </time>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-stone-300 p-5 text-center text-sm text-stone-500">
                No activity has been recorded for this account.
              </p>
            )}
          </section>
        </div>

        <footer className="flex flex-wrap justify-end gap-3 border-t border-stone-200 p-5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700"
          >
            Close
          </button>
          <button
            type="button"
            disabled={moderationBusy}
            onClick={() => onModerate(user)}
            className={`min-h-10 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-50 ${
              blocked ? "bg-emerald-700 hover:bg-emerald-800" : "bg-red-700 hover:bg-red-800"
            }`}
          >
            {moderationBusy ? "Saving…" : blocked ? "Unblock user" : "Block user"}
          </button>
        </footer>
      </section>
    </div>
  );
}

function ModerateUserDialog({ user, busy, onClose, onConfirm }) {
  if (!user) return null;
  const currentlyBlocked = getBlockedState(user);
  const nextStatus = !currentlyBlocked;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="moderate-user-title"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className={`flex h-11 w-11 items-center justify-center rounded-full ${nextStatus ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>
          {nextStatus ? <Ban className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
        </div>
        <h2 id="moderate-user-title" className="mt-4 font-display text-lg font-bold text-stone-900">
          {nextStatus ? "Block this user?" : "Unblock this user?"}
        </h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          {nextStatus
            ? `${getUserName(user)} will be unable to use account actions until an administrator unblocks them. This is enforced by the Telegram backend.`
            : `${getUserName(user)} will be able to use account actions again.`}
        </p>
        <p className="mt-3 rounded-lg bg-stone-50 px-3 py-2 font-mono text-xs text-stone-600">
          Telegram ID: {user.telegram_id ?? user.telegramId}
        </p>
        <footer className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="min-h-10 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-10 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-50 ${nextStatus ? "bg-red-700 hover:bg-red-800" : "bg-emerald-700 hover:bg-emerald-800"}`}
          >
            {busy ? "Saving…" : nextStatus ? "Block user" : "Unblock user"}
          </button>
        </footer>
      </section>
    </div>
  );
}

function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedUser, setSelectedUser] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [confirmUser, setConfirmUser] = useState(null);
  const [moderatingId, setModeratingId] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    listAdminUsers(adminSupabase, {
      search,
      status,
      page,
      pageSize: ADMIN_USER_PAGE_SIZE,
    })
      .then((rows) => {
        if (!active) return;
        setUsers(rows);
        setTotalCount(Number(rows[0]?.total_count ?? 0));
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load users.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, reloadKey, search, status]);

  useEffect(() => {
    if (!selectedUser) return undefined;
    let active = true;
    setDetailLoading(true);
    setDetailError("");
    getAdminUserDetails(adminSupabase, getProfileId(selectedUser))
      .then((details) => {
        if (active) setSelectedUser(details);
      })
      .catch((detailLoadError) => {
        if (active) setDetailError(detailLoadError.message || "Unable to load user details.");
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedUser?.profile_id]);

  const pageCount = Math.max(1, Math.ceil(totalCount / ADMIN_USER_PAGE_SIZE));
  const showingFrom = totalCount === 0 ? 0 : page * ADMIN_USER_PAGE_SIZE + 1;
  const showingTo = Math.min((page + 1) * ADMIN_USER_PAGE_SIZE, totalCount);
  const busyUserId = moderatingId;

  const openDetails = (user) => {
    setDetailError("");
    setSelectedUser(user);
  };

  const openModeration = (user) => {
    setConfirmUser(user);
  };

  const handleModeration = async () => {
    if (!confirmUser) return;
    const profileId = getProfileId(confirmUser);
    const shouldBlock = !getBlockedState(confirmUser);
    setModeratingId(profileId);
    setError("");
    setNotice("");
    try {
      await setAdminUserBlocked(adminSupabase, profileId, shouldBlock);
      setConfirmUser(null);
      setSelectedUser(null);
      setPage(0);
      setNotice(
        shouldBlock
          ? "User blocked. The backend will reject their account actions."
          : "User unblocked successfully.",
      );
      setReloadKey((key) => key + 1);
    } catch (moderationError) {
      setError(moderationError.message || "Unable to update user status.");
      setConfirmUser(null);
    } finally {
      setModeratingId("");
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#059669]">
            Account administration
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Users
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
            Search verified Telegram accounts, review recent activity, and manage account access.
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white px-4 py-2.5">
          <p className="text-xs font-medium text-stone-500">Matching users</p>
          <p className="mt-0.5 text-xl font-bold text-stone-900">
            {loading ? "…" : totalCount.toLocaleString()}
          </p>
        </div>
      </header>

      {notice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="font-semibold underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      <section aria-label="Search and filter users" className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-lg">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
            aria-label="Search verified users by name, Telegram username, or Telegram ID"
            placeholder="Search name, Telegram username, or Telegram ID"
            className="min-h-11 w-full rounded-xl border border-stone-300 pl-10 pr-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-stone-600">
          <span>Status</span>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
            }}
            aria-label="Filter users by account status"
            className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-700 outline-none focus:border-[#059669]"
          >
            <option value="all">All users</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </select>
        </label>
        <p className="text-xs text-stone-500 sm:ml-auto">
          Only verified Telegram accounts are listed.
        </p>
      </section>

      {loading ? (
        <UserListSkeleton />
      ) : users.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <UserRound className="mx-auto h-9 w-9 text-stone-400" />
          <h2 className="mt-3 font-display text-lg font-bold text-stone-900">
            {search || status !== "all" ? "No matching users" : "No verified users yet"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-stone-600">
            {search || status !== "all"
              ? "Try another search or status filter."
              : "Users appear after their Telegram identity has been verified by the backend."}
          </p>
        </section>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-stone-50 text-xs font-semibold uppercase tracking-wide text-stone-500">
                  <tr>
                    <th scope="col" className="px-4 py-3">User</th>
                    <th scope="col" className="px-4 py-3">Telegram ID</th>
                    <th scope="col" className="px-4 py-3">Registered</th>
                    <th scope="col" className="px-4 py-3">Last active</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {users.map((user) => {
                    const blocked = getBlockedState(user);
                    return (
                      <tr key={user.profile_id} className="hover:bg-stone-50/70">
                        <td className="px-4 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <UserAvatar user={user} />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-stone-900">{getUserName(user)}</p>
                              <p className="truncate text-xs text-stone-500">
                                @{user.telegram_username || "No username"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-stone-700">{user.telegram_id}</td>
                        <td className="px-4 py-3 text-xs text-stone-600">{formatDate(user.created_at)}</td>
                        <td className="px-4 py-3 text-xs text-stone-600">{formatDate(user.last_active_at, true)}</td>
                        <td className="px-4 py-3"><UserStatus blocked={blocked} /></td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end">
                            <UserRowActions
                              user={user}
                              onView={openDetails}
                              onModerate={openModeration}
                              busy={busyUserId === getProfileId(user)}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3 md:hidden">
            {users.map((user) => {
              const blocked = getBlockedState(user);
              return (
                <article key={user.profile_id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start gap-3">
                    <UserAvatar user={user} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-stone-900">{getUserName(user)}</p>
                      <p className="truncate text-xs text-stone-500">
                        @{user.telegram_username || "No username"}
                      </p>
                      <p className="mt-1 break-all font-mono text-[11px] text-stone-500">
                        Telegram ID: {user.telegram_id}
                      </p>
                    </div>
                    <UserStatus blocked={blocked} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-stone-50 p-3 text-xs">
                    <div>
                      <p className="text-stone-500">Registered</p>
                      <p className="mt-0.5 font-medium text-stone-800">{formatDate(user.created_at)}</p>
                    </div>
                    <div>
                      <p className="text-stone-500">Last active</p>
                      <p className="mt-0.5 font-medium text-stone-800">{formatDate(user.last_active_at, true)}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    <UserRowActions
                      user={user}
                      onView={openDetails}
                      onModerate={openModeration}
                      busy={busyUserId === getProfileId(user)}
                    />
                  </div>
                </article>
              );
            })}
          </div>

          <nav aria-label="User list pagination" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3">
            <p className="text-xs text-stone-500">
              Showing {showingFrom}–{showingTo} of {totalCount}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((current) => Math.max(0, current - 1))}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-stone-300 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <span className="min-w-20 text-center text-xs text-stone-600">
                Page {page + 1} of {pageCount}
              </span>
              <button
                type="button"
                disabled={page + 1 >= pageCount}
                onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-stone-300 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </nav>
        </>
      )}

      {selectedUser && (
        <UserDetailsDialog
          user={selectedUser}
          loading={detailLoading}
          error={detailError}
          onClose={() => setSelectedUser(null)}
          onModerate={openModeration}
          moderationBusy={busyUserId === getProfileId(selectedUser)}
        />
      )}
      {confirmUser && (
        <ModerateUserDialog
          user={confirmUser}
          busy={busyUserId === getProfileId(confirmUser)}
          onClose={() => setConfirmUser(null)}
          onConfirm={() => void handleModeration()}
        />
      )}
    </div>
  );
}

export { AdminUsersPage };
