import { ClipboardList, Home, LayoutGrid, Search } from "lucide-react";
import { getCopy } from "../utils/i18n";
const ICON_ITEMS = [
  {
    id: "home",
    icon: Home,
  },
  {
    id: "search",
    icon: Search,
  },
  {
    id: "products",
    icon: LayoutGrid,
  },
  {
    id: "orders",
    icon: ClipboardList,
  },
];
function getInitials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
function BottomNav({
  activeTab,
  onSelectTab,
  unreadNotifications,
  displayName = "Member",
  avatarUrl,
  language = "en",
}) {
  const copy = getCopy(language);
  const initials = getInitials(displayName);
  const isYouActive = activeTab === "you";
  return (
    <>
      <nav
        aria-label="Primary navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-1.5 pb-safe pointer-events-none"
      >
        <div className="pointer-events-auto max-w-5xl mx-auto px-1.5 py-1 rounded-2xl bg-white/95 dark:bg-[#191816]/95 backdrop-blur-md border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_20px_rgba(0,0,0,0.08)] grid grid-cols-5 gap-0.5">
          {ICON_ITEMS.map((item) => {
            const Icon = item.icon;
            const label = copy.nav[item.id];
            const isActive = activeTab === item.id;
            return (
              <button
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? "page" : void 0}
                aria-label={label}
                className={`relative min-h-[46px] h-[48px] px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#801428] ${isActive ? "text-[#801428] dark:text-[#E598A5]" : "text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200"}`}
                key={item.id}
              >
                <Icon
                  className="w-[20px] h-[20px]"
                  strokeWidth={isActive ? 2.25 : 1.75}
                />
                <span
                  className={`text-[11px] leading-none tracking-tight ${isActive ? "font-semibold" : "font-medium"}`}
                >
                  {label}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onSelectTab("you")}
            aria-current={isYouActive ? "page" : void 0}
            aria-label={
              unreadNotifications > 0
                ? `${copy.nav.you} (${unreadNotifications} unread alerts)`
                : copy.nav.you
            }
            className={`relative min-h-[46px] h-[48px] px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#801428] ${isYouActive ? "text-[#801428] dark:text-[#E598A5]" : "text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200"}`}
          >
            <span className="relative inline-flex items-center justify-center">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className={`w-[22px] h-[22px] rounded-full object-cover transition-all ${isYouActive ? "ring-2 ring-[#801428] dark:ring-[#E598A5]" : "ring-1 ring-stone-300 dark:ring-stone-700"}`}
                />
              ) : (
                <span
                  className={`w-[22px] h-[22px] rounded-full text-[9px] font-display font-semibold flex items-center justify-center transition-all ${isYouActive ? "bg-[#801428] text-white dark:bg-[#9E1C34] ring-2 ring-[#801428]/25 dark:ring-[#E598A5]/40" : "bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200"}`}
                >
                  {initials}
                </span>
              )}
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#801428] dark:bg-[#9E1C34] text-white text-[9px] font-mono-tabular font-semibold leading-[15px] text-center shadow-xs">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </span>
            <span
              className={`text-[11px] leading-none tracking-tight ${isYouActive ? "font-semibold" : "font-medium"}`}
            >
              {copy.nav.you}
            </span>
          </button>
        </div>
      </nav>
      <aside
        aria-label="Desktop navigation"
        className="hidden lg:flex lg:flex-col lg:w-52 lg:shrink-0 lg:sticky lg:top-[76px] lg:self-start p-2 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] gap-1"
      >
        {ICON_ITEMS.map((item) => {
          const Icon = item.icon;
          const label = copy.nav[item.id];
          const isActive = activeTab === item.id;
          return (
            <button
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? "page" : void 0}
              className={`min-h-[42px] px-3.5 rounded-xl flex items-center gap-3 text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#801428] ${isActive ? "bg-[#801428] dark:bg-[#9E1C34] text-white font-semibold shadow-sm" : "text-stone-700 font-medium dark:text-stone-300 hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800/70 dark:hover:text-stone-100"}`}
              key={item.id}
            >
              <Icon
                className="w-4 h-4 shrink-0"
                strokeWidth={isActive ? 2.2 : 1.75}
              />
              <span>{label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onSelectTab("you")}
          aria-current={isYouActive ? "page" : void 0}
          className={`min-h-[42px] px-3.5 rounded-xl flex items-center justify-between text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#801428] ${isYouActive ? "bg-[#801428] dark:bg-[#9E1C34] text-white font-semibold shadow-sm" : "text-stone-700 font-medium dark:text-stone-300 hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800/70 dark:hover:text-stone-100"}`}
        >
          <span className="flex items-center gap-3">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full object-cover shrink-0 ring-1 ring-white/40"
              />
            ) : (
              <span
                className={`w-5 h-5 rounded-full text-[9px] font-display font-semibold flex items-center justify-center shrink-0 ${isYouActive ? "bg-white text-[#801428]" : "bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200"}`}
              >
                {initials}
              </span>
            )}
            <span>{copy.nav.you}</span>
          </span>
          {unreadNotifications > 0 && (
            <span
              className={`min-w-[20px] h-[20px] px-1.5 rounded-full text-[11px] font-mono-tabular font-semibold inline-flex items-center justify-center ${isYouActive ? "bg-white text-[#801428]" : "bg-[#801428] dark:bg-[#9E1C34] text-white"}`}
            >
              {unreadNotifications}
            </span>
          )}
        </button>
      </aside>
    </>
  );
}
export { BottomNav };
