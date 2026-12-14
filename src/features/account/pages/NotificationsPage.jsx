import { useState } from "react";
import { BellOff, CheckCheck, Trash2 } from "lucide-react";
import {
  countUnreadNotifications,
  filterNotifications,
  formatRelativeTime,
} from "../../../utils/catalogLogic";
import { getCopy } from "../../../utils/i18n";
function NotificationsPage({
  notifications,
  language = "en",
  onMarkRead,
  onMarkAllRead,
  onClearRead,
}) {
  const copy = getCopy(language);
  const [filterMode, setFilterMode] = useState("all");
  const unreadCount = countUnreadNotifications(notifications);
  const visible = filterNotifications(notifications, filterMode);
  const hasRead = notifications.some((n) => n.read);
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
            {copy.alerts.heading}
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            {unreadCount === 0
              ? copy.alerts.caughtUp
              : `${unreadCount} ${copy.alerts.unreadSuffix}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shadow-[0_4px_14px_rgba(5,150,105,0.2)] transition-colors"
            >
              <CheckCheck className="w-4 h-4" />
              <span>{copy.alerts.markAllRead}</span>
            </button>
          )}
          {hasRead && (
            <button
              type="button"
              onClick={onClearRead}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.05)] hover:bg-stone-50 dark:hover:bg-stone-800/60 text-xs font-medium text-stone-700 dark:text-stone-200 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>{copy.alerts.clearRead}</span>
            </button>
          )}
        </div>
      </div>
      <div
        role="tablist"
        aria-label="Notification filters"
        className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.05)]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={filterMode === "all"}
          onClick={() => setFilterMode("all")}
          className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${filterMode === "all" ? "bg-[#059669] dark:bg-[#047857] text-white shadow-xs" : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"}`}
        >
          {copy.alerts.allTab}
          {" ("}
          {notifications.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filterMode === "unread"}
          onClick={() => setFilterMode("unread")}
          className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${filterMode === "unread" ? "bg-[#059669] dark:bg-[#047857] text-white shadow-xs" : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"}`}
        >
          {copy.alerts.unreadTab}
          {" ("}
          {unreadCount})
        </button>
      </div>
      {visible.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] text-center space-y-2">
          <BellOff className="w-7 h-7 mx-auto text-stone-400" />
          <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
            {copy.alerts.emptyTitle}
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {copy.alerts.emptyHint}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <article
              className={`p-4 sm:p-5 rounded-2xl border shadow-[0_4px_14px_rgba(0,0,0,0.06)] transition-colors ${item.read ? "bg-white/85 dark:bg-[#191816]/75 border-stone-200/80 dark:border-stone-800/70" : "bg-white dark:bg-[#191816] border-[#059669]/35 dark:border-[#047857]/50"}`}
              key={item.id}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-stone-500 dark:text-stone-400 capitalize tabular-nums">
                    <span>{item.category}</span>
                    <span aria-hidden="true">{" \xB7 "}</span>
                    <span>{formatRelativeTime(item.createdAt)}</span>
                    <span aria-hidden="true">{" \xB7 "}</span>
                    <span>{item.read ? "Read" : "Unread"}</span>
                  </p>
                  <h3 className="font-display text-sm sm:text-base font-semibold text-stone-900 dark:text-stone-100">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                    {item.message}
                  </p>
                </div>
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(item.id)}
                    aria-label={`Mark "${item.title}" as read`}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-xs font-medium whitespace-nowrap shrink-0 shadow-xs transition-colors"
                  >
                    {copy.alerts.markRead}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
export { NotificationsPage };
