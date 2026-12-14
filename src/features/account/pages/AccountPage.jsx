import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  LayoutDashboard,
  LogOut,
  MapPin,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserCog,
  X,
} from "lucide-react";
import { FAQ_ITEMS } from "../../../services/catalogData";
import {
  formatRelativeTime,
  validateProfileForm,
  validateSupportForm,
} from "../../../utils/catalogLogic";
import { getCopy } from "../../../utils/i18n";
import { NotificationsPage } from "./NotificationsPage";
import {
  formatMemberRoleLabel,
  isActiveAdminRecord,
} from "../../../utils/adminRbac";
import { AddressMapPicker } from "../../address";
import { useAdminDashboardAccess } from "../../admin/hooks/useAdminDashboardAccess";
function getInitials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
function buildCustomerId(profile) {
  if (profile.telegramId !== null && Number.isFinite(profile.telegramId)) {
    const hex = Math.abs(profile.telegramId).toString(16).padStart(7, "0");
    return `${hex.slice(0, 7)}...`;
  }
  return "";
}
function formatJoinedDate(isoDate) {
  const timestamp = Date.parse(isoDate);
  if (Number.isNaN(timestamp)) return "—";
  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}
function CambodiaFlagIcon() {
  return (
    <svg
      viewBox="0 0 28 20"
      className="w-6 h-4 rounded-[3px] overflow-hidden shadow-xs"
      aria-hidden="true"
    >
      <rect width="28" height="20" fill="#032EA1" />
      <rect y="5" width="28" height="10" fill="#E00025" />
      <path
        d="M9.5 13.2h9v-1.2h-1v-2l-1-1.3-.9 1.3v-1.8L14 6.5l-1.6 1.7v1.8l-.9-1.3-1 1.3v2h-1v1.2z"
        fill="#FFFFFF"
      />
    </svg>
  );
}
function EnglishFlagIcon() {
  return (
    <svg
      viewBox="0 0 28 20"
      className="w-6 h-4 rounded-[3px] overflow-hidden shadow-xs"
      aria-hidden="true"
    >
      <rect width="28" height="20" fill="#012169" />
      <path d="M0 0 28 20M28 0 0 20" stroke="#FFFFFF" strokeWidth="4" />
      <path d="M0 0 28 20M28 0 0 20" stroke="#C8102E" strokeWidth="1.5" />
      <path d="M14 0v20M0 10h28" stroke="#FFFFFF" strokeWidth="7" />
      <path d="M14 0v20M0 10h28" stroke="#C8102E" strokeWidth="3" />
    </svg>
  );
}
function AccountPage({
  profile,
  avatarUrl,
  settings,
  notifications,
  supportTickets,
  conciergeLocation,
  supportHours,
  userModeration,
  telegramValidation,
  activeSection,
  onSectionChange,
  onUpdateProfile,
  onUpdateSettings,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onClearReadNotifications,
  onSubmitSupport,
  onOpenOrders,
  onLogout,
  mapsEnabled = false,
}) {
  const [internalSection, setInternalSection] = useState("profile");
  const [subPage, setSubPage] = useState("hub");
  const [qrOpen, setQrOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const section = activeSection ?? internalSection;
  const setSection = (next) => {
    setInternalSection(next);
    if (next === "profile") {
      setSubPage("hub");
    }
    onSectionChange?.(next);
  };
  useEffect(() => {
    if (activeSection === "profile") {
      setSubPage("hub");
    }
  }, [activeSection]);
  const copy = getCopy(settings.language);
  const customerId = buildCustomerId(profile);
  const joinedFormatted = formatJoinedDate(profile.joinedAt);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [phone, setPhone] = useState(profile.phone);
  const [city, setCity] = useState(profile.city);
  const [addressLat, setAddressLat] = useState(profile.addressLat);
  const [addressLng, setAddressLng] = useState(profile.addressLng);
  const [addressPlaceId, setAddressPlaceId] = useState(profile.addressPlaceId);
  const [addressNote, setAddressNote] = useState(profile.addressNote ?? "");
  const [hairProfile, setHairProfile] = useState(profile.hairProfile);
  const [profileErrors, setProfileErrors] = useState({});
  const [profileSaved, setProfileSaved] = useState(false);
  const [addressSaved, setAddressSaved] = useState(false);
  const [openFaqId, setOpenFaqId] = useState(FAQ_ITEMS[0]?.id ?? null);
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("Product Advice");
  const [message, setMessage] = useState("");
  const [supportErrors, setSupportErrors] = useState({});
  const [supportSent, setSupportSent] = useState(false);
  const { isAdmin, error: adminAccessError } = useAdminDashboardAccess();
  useEffect(() => {
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setPhone(profile.phone);
    setCity(profile.city);
    setAddressLat(profile.addressLat);
    setAddressLng(profile.addressLng);
    setAddressPlaceId(profile.addressPlaceId);
    setAddressNote(profile.addressNote ?? "");
    setHairProfile(profile.hairProfile);
  }, [profile]);
  const handleCopyId = () => {
    if (!customerId) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(customerId).catch(() => {});
    }
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1800);
  };
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const validation = validateProfileForm({
      displayName,
      phone,
      city,
    });
    if (!validation.valid) {
      setProfileErrors(validation.errors);
      setProfileSaved(false);
      return;
    }
    setProfileErrors({});
    try {
      await onUpdateProfile({
        displayName: displayName.trim(),
        username: username.trim().replace(/^@/, ""),
        phone: phone.trim(),
        city: city.trim(),
        hairProfile: hairProfile.trim(),
      });
      setProfileSaved(true);
    } catch (error) {
      setProfileErrors({
        form: error instanceof Error ? error.message : "Unable to save profile.",
      });
      setProfileSaved(false);
    }
  };
  const handleSaveAddress = async (e) => {
    e.preventDefault();
    if (!city.trim()) {
      setProfileErrors({
        city: "Please enter or pick your delivery address.",
      });
      setAddressSaved(false);
      return;
    }
    setProfileErrors({});
    try {
      await onUpdateProfile({
        city: city.trim(),
        addressLat,
        addressLng,
        addressPlaceId,
        addressNote: addressNote.trim(),
      });
      setAddressSaved(true);
    } catch (error) {
      setProfileErrors({
        form: error instanceof Error ? error.message : "Unable to save address.",
      });
      setAddressSaved(false);
    }
  };
  const handleSupportSubmit = async (e) => {
    e.preventDefault();
    const validation = validateSupportForm({
      subject,
      message,
    });
    if (!validation.valid) {
      setSupportErrors(validation.errors);
      setSupportSent(false);
      return;
    }
    setSupportErrors({});
    try {
      await onSubmitSupport({
        subject,
        topic,
        message,
      });
      setSubject("");
      setMessage("");
      setSupportSent(true);
    } catch (error) {
      setSupportErrors({
        form: error instanceof Error ? error.message : "Unable to send support request.",
      });
      setSupportSent(false);
    }
  };
  const renderBackBar = (title) => (
    <div className="flex items-center justify-between gap-3">
      <button
        type="button"
        onClick={() => setSection("profile")}
        className="min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-xs text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 inline-flex items-center gap-2 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{copy.you.backToAccount}</span>
      </button>
      <span className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
        {title}
      </span>
    </div>
  );
  if (section === "alerts") {
    return (
      <div className="space-y-4">
        {renderBackBar(copy.you.alertsTab)}
        <NotificationsPage
          notifications={notifications}
          language={settings.language}
          onMarkRead={onMarkNotificationRead}
          onMarkAllRead={onMarkAllNotificationsRead}
          onClearRead={onClearReadNotifications}
        />
      </div>
    );
  }
  if (section === "settings") {
    return (
      <div className="space-y-4">
        {renderBackBar(copy.you.preferences)}
        <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
              {copy.you.preferences}
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#059669] dark:text-[#6EE7B7]" />
              <span>
                {telegramValidation.status === "verified"
                  ? "Telegram Verified"
                  : telegramValidation.isTelegramEnv
                    ? `Telegram (${telegramValidation.platform})`
                    : "Browser Preview"}
              </span>
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-stone-700 dark:text-stone-300">
                {copy.you.theme}
              </p>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-stone-100/90 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800">
                {["light", "dark", "telegram"].map((mode) => (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        theme: mode,
                      })
                    }
                    className={`min-h-[40px] rounded-xl text-xs font-medium capitalize transition-colors whitespace-nowrap ${settings.theme === mode ? "bg-[#059669] dark:bg-[#047857] text-white shadow-xs" : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"}`}
                    key={mode}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-stone-700 dark:text-stone-300">
                {copy.you.language}
              </p>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-stone-100/90 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      language: "en",
                    })
                  }
                  className={`min-h-[40px] rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${settings.language === "en" ? "bg-[#059669] dark:bg-[#047857] text-white shadow-xs" : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"}`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      language: "km",
                    })
                  }
                  className={`min-h-[40px] rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${settings.language === "km" ? "bg-[#059669] dark:bg-[#047857] text-white shadow-xs" : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"}`}
                >
                  ខ្មែរ (Khmer)
                </button>
              </div>
            </div>
          </div>
          <div className="space-y-1 pt-2 border-t border-stone-100 dark:border-stone-800/80">
            {[
              {
                key: "campaignAlerts",
                label: copy.you.restockAlerts,
                checked: settings.campaignAlerts,
              },
              {
                key: "hapticFeedback",
                label: copy.you.hapticFeedback,
                checked: settings.hapticFeedback,
              },
            ].map((toggle) => (
              <label
                className="min-h-[44px] flex items-center justify-between gap-3 cursor-pointer"
                key={toggle.key}
              >
                <span className="text-sm text-stone-700 dark:text-stone-300">
                  {toggle.label}
                </span>
                <input
                  type="checkbox"
                  checked={toggle.checked}
                  onChange={(e) =>
                    onUpdateSettings({
                      [toggle.key]: e.target.checked,
                    })
                  }
                  className="w-5 h-5 accent-[#059669] dark:accent-[#047857] rounded"
                />
              </label>
            ))}
          </div>
        </section>
      </div>
    );
  }
  if (section === "support") {
    return (
      <div className="space-y-4">
        {renderBackBar(copy.you.supportTab)}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-6 p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] space-y-4">
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
              {copy.you.faqTitle}
            </h3>
            <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
              {FAQ_ITEMS.length === 0 ? (
                <p className="py-4 text-xs text-stone-500 dark:text-stone-400">
                  No help articles yet.
                </p>
              ) : (
                FAQ_ITEMS.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  return (
                    <div className="py-1.5" key={faq.id}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        className="w-full min-h-[44px] py-2 flex items-center justify-between gap-3 text-left"
                      >
                        <span className="text-sm font-medium text-stone-900 dark:text-stone-100">
                          {faq.question}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-stone-400 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-stone-400 shrink-0" />
                        )}
                      </button>
                      {isOpen && (
                        <p className="pb-2 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                          {faq.answer}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            <div className="pt-2 border-t border-stone-100 dark:border-stone-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
              <p className="flex items-center gap-2">
                <MapPin className="w-4 h-4 shrink-0" />
                <span>
                  {conciergeLocation || "Location not configured"}
                  {supportHours ? ` \xB7 ${supportHours}` : ""}
                </span>
              </p>
            </div>
          </section>
          <section className="lg:col-span-6 p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] space-y-4">
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
              {copy.you.messageSupport}
            </h3>
            <form
              onSubmit={handleSupportSubmit}
              className="space-y-3"
              noValidate
            >
              <div>
                <label
                  htmlFor="support-topic"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                >
                  Topic
                </label>
                <select
                  id="support-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
                >
                  <option value="Product Advice">Product Advice</option>
                  <option value="Order Inquiry">Order Inquiry</option>
                  <option value="Account & Telegram">
                    {"Account & Telegram"}
                  </option>
                  <option value="Store Visit">Store Visit</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="support-subject"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                >
                  Subject
                </label>
                <input
                  id="support-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    setSupportSent(false);
                  }}
                  placeholder="Brief summary"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
                />
                {supportErrors.subject && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {supportErrors.subject}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="support-message"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                >
                  Message
                </label>
                <textarea
                  id="support-message"
                  rows={3}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    setSupportSent(false);
                  }}
                  placeholder="How can we help?"
                  className="w-full p-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
                />
                {supportErrors.message && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {supportErrors.message}
                  </p>
                )}
                {supportErrors.form && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {supportErrors.form}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-sm font-medium transition-colors whitespace-nowrap shadow-[0_6px_18px_rgba(5,150,105,0.2)]"
                >
                  {copy.you.sendMessage}
                </button>
                {supportSent && (
                  <span className="text-xs font-medium text-[#059669] dark:text-[#6EE7B7]">
                    {copy.you.requestSent}
                  </span>
                )}
              </div>
            </form>
            {supportTickets.length > 0 && (
              <div className="pt-3 border-t border-stone-100 dark:border-stone-800/80 space-y-1.5">
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  Recent Requests
                </p>
                {supportTickets.slice(0, 3).map((ticket) => (
                  <div
                    className="text-xs flex items-center justify-between gap-2 text-stone-700 dark:text-stone-300"
                    key={ticket.id}
                  >
                    <span className="truncate font-medium">
                      {ticket.subject}
                    </span>
                    <span className="text-stone-500 tabular-nums whitespace-nowrap shrink-0">
                      {ticket.status}
                      {" \xB7 "}
                      {formatRelativeTime(ticket.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }
  if (subPage === "edit-account") {
    return (
      <div className="space-y-4">
        {renderBackBar(copy.you.myAccount)}
        <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
              {copy.you.accountDetails}
            </h3>
            <span className="text-xs text-stone-500 dark:text-stone-400">
              {userModeration
                ? formatMemberRoleLabel(userModeration.memberRole)
                : profile.memberTier === "Admin"
                  ? "Admin"
                  : "Buyer"}
            </span>
          </div>
          <form onSubmit={handleSaveProfile} className="space-y-3" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                >
                  Display Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    setProfileSaved(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
                />
                {profileErrors.displayName && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {profileErrors.displayName}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="profile-username"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                >
                  Telegram Handle
                </label>
                <input
                  id="profile-username"
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setProfileSaved(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="profile-phone"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                >
                  Contact Phone
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setProfileSaved(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
                />
                {profileErrors.phone && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {profileErrors.phone}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="profile-hair"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                >
                  {"Beauty & Fragrance Preference"}
                </label>
                <input
                  id="profile-hair"
                  type="text"
                  value={hairProfile}
                  onChange={(e) => {
                    setHairProfile(e.target.value);
                    setProfileSaved(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
                />
              </div>
            </div>
            <div className="pt-1 flex items-center gap-3">
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-sm font-medium transition-colors whitespace-nowrap shadow-[0_6px_18px_rgba(5,150,105,0.2)]"
              >
                {copy.you.saveChanges}
              </button>
              {profileSaved && (
                <span className="text-xs font-medium text-[#059669] dark:text-[#6EE7B7]">
                  {copy.you.saved}
                </span>
              )}
              {profileErrors.form && (
                <span className="text-xs text-red-600 dark:text-red-400">
                  {profileErrors.form}
                </span>
              )}
            </div>
          </form>
        </section>
      </div>
    );
  }
  if (subPage === "addresses") {
    return (
      <div className="space-y-4">
        {renderBackBar(copy.you.myAddresses)}
        <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.06)] space-y-4">
          <div className="space-y-1">
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
              {copy.you.myAddresses}
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {copy.you.myAddressesSub}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-900/70 border border-stone-200/80 dark:border-stone-800 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                <MapPin className="w-3.5 h-3.5 text-[#059669] dark:text-[#6EE7B7]" />
                <span>{copy.you.currentAddress}</span>
              </span>
              {typeof profile.addressLat === "number" &&
                typeof profile.addressLng === "number" && (
                  <span className="text-[11px] font-medium text-[#059669] dark:text-[#6EE7B7]">
                    {copy.addressMap.selectedPin}
                  </span>
                )}
            </div>
            <p className="text-sm font-medium text-stone-900 dark:text-stone-100 break-words">
              {profile.city || copy.you.noAddressSaved}
            </p>
            {profile.addressNote && (
              <p className="text-xs text-stone-500 dark:text-stone-400 break-words">
                {profile.addressNote}
              </p>
            )}
          </div>
          <form onSubmit={handleSaveAddress} className="space-y-4" noValidate>
            <AddressMapPicker
              inputId="address-city"
              label={copy.addressMap.fieldLabel}
              value={city}
              lat={addressLat}
              lng={addressLng}
              placeId={addressPlaceId}
              language={settings.language}
              mapsEnabled={mapsEnabled}
              error={profileErrors.city}
              onChange={(selection) => {
                setCity(selection.address);
                setAddressLat(selection.lat);
                setAddressLng(selection.lng);
                setAddressPlaceId(selection.placeId);
                setProfileErrors((prev) => ({
                  ...prev,
                  city: "",
                }));
                setAddressSaved(false);
              }}
              onConfirmLocation={(selection) => {
                if (!selection.address.trim()) return;
                void onUpdateProfile({
                  city: selection.address.trim(),
                  addressLat: selection.lat,
                  addressLng: selection.lng,
                  addressPlaceId: selection.placeId,
                  addressNote: addressNote.trim(),
                }).then(() => setAddressSaved(true)).catch((error) => {
                  setProfileErrors({
                    form: error instanceof Error ? error.message : "Unable to save address.",
                  });
                  setAddressSaved(false);
                });
              }}
            />
            <div>
              <label
                htmlFor="address-note"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
              >
                {copy.addressMap.deliveryNoteLabel}
              </label>
              <input
                id="address-note"
                type="text"
                value={addressNote}
                onChange={(e) => {
                  setAddressNote(e.target.value);
                  setAddressSaved(false);
                }}
                placeholder={copy.addressMap.deliveryNotePlaceholder}
                className="w-full min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:focus:ring-[#047857]"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-sm font-medium transition-colors whitespace-nowrap shadow-[0_6px_18px_rgba(5,150,105,0.2)]"
              >
                {copy.you.saveChanges}
              </button>
              {addressSaved && (
                <span className="text-xs font-medium text-[#059669] dark:text-[#6EE7B7]">
                  {copy.you.saved}
                </span>
              )}
              {profileErrors.form && (
                <span className="text-xs text-red-600 dark:text-red-400">
                  {profileErrors.form}
                </span>
              )}
            </div>
          </form>
        </section>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_8px_24px_rgba(0,0,0,0.06)] overflow-hidden">
        <div className="p-5 sm:p-6 bg-gradient-to-br from-[#059669] via-[#047857] to-[#460915] text-white space-y-4">
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={() => setSubPage("edit-account")}
              className="flex items-center gap-3.5 min-w-0 text-left group focus-visible:outline-2 focus-visible:outline-white"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover ring-2 ring-white/25 shrink-0"
                />
              ) : (
                <span className="w-14 h-14 rounded-2xl bg-white/15 text-white font-display text-base font-bold flex items-center justify-center ring-1 ring-white/25 shrink-0">
                  {getInitials(profile.displayName)}
                </span>
              )}
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F5D6AA]">
                  <Sparkles className="w-3 h-3" />
                  <span>
                    {userModeration
                      ? formatMemberRoleLabel(userModeration.memberRole)
                      : profile.memberTier === "Admin"
                        ? "Admin"
                        : "Buyer"}
                  </span>
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-white truncate">
                    {profile.displayName}
                  </h2>
                  <ChevronRight className="w-4 h-4 text-white/75 group-hover:translate-x-0.5 transition-transform shrink-0" />
                </div>
                <p className="text-xs text-white/75 truncate">
                  @{profile.username || "member"}
                </p>
              </div>
            </button>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                aria-label="Show member QR code"
                className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white transition-colors"
              >
                <QrCode className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    language: settings.language === "en" ? "km" : "en",
                  })
                }
                aria-label={
                  settings.language === "en"
                    ? "Switch language to Khmer"
                    : "Switch language to English"
                }
                className="w-10 h-10 rounded-xl bg-white/95 hover:bg-white border border-white/30 flex items-center justify-center transition-colors"
              >
                {settings.language === "km" ? (
                  <CambodiaFlagIcon />
                ) : (
                  <EnglishFlagIcon />
                )}
              </button>
            </div>
          </div>
        </div>
        <div className="px-5 py-3.5 sm:px-6 bg-stone-50/70 dark:bg-stone-900/50 grid grid-cols-2 gap-4 border-t border-stone-100 dark:border-stone-800/80">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
              {copy.you.customerId}
            </p>
            <button
              type="button"
              onClick={handleCopyId}
              disabled={!customerId}
              className="mt-0.5 inline-flex items-center gap-1.5 font-mono-tabular text-xs font-medium text-stone-900 dark:text-stone-100 hover:text-[#059669] dark:hover:text-[#6EE7B7] transition-colors"
            >
              <span>{customerId || "—"}</span>
              {copiedId && (
                <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#6EE7B7]" />
              )}
            </button>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
              {copy.you.joinedSince}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-stone-900 dark:text-stone-100">
              {joinedFormatted}
            </p>
          </div>
          {userModeration?.isBanned && (
            <p className="col-span-2 text-xs font-medium text-red-600 dark:text-red-400">
              {"Account actions are suspended: "}
              {userModeration.bannedReason}
            </p>
          )}
        </div>
      </section>
      {telegramValidation.status !== "verified" && (
        <section
          role="status"
          className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60"
        >
          <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
            Telegram login is not verified
          </p>
          <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
            {telegramValidation.reason || "Checking Telegram login data..."}
          </p>
        </section>
      )}
      <section className="space-y-2.5">
        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 px-1">
          {copy.you.yourActivity}
        </h3>
        <button
          type="button"
          onClick={() => onOpenOrders?.()}
          className="w-full p-4 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.05)] hover:shadow-[0_6px_18px_rgba(0,0,0,0.08)] flex items-center justify-between gap-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-[#059669]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-[#059669]/10 dark:bg-[#047857]/20 text-[#059669] dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100">
                {copy.you.myOrders}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                {copy.you.trackYourOrders}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
        </button>
      </section>
      <section className="space-y-2.5">
        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 px-1">
          {copy.you.accountSection}
        </h3>
        <div className="rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.05)] divide-y divide-stone-100 dark:divide-stone-800/80 overflow-hidden">
          <button
            type="button"
            onClick={() => setSubPage("edit-account")}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-stone-50/80 dark:hover:bg-stone-800/40 transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 flex items-center justify-center shrink-0">
                <UserCog className="w-[18px] h-[18px]" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100">
                  {copy.you.myAccount}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                  {copy.you.myAccountSub}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
          </button>
          <button
            type="button"
            onClick={() => setSubPage("addresses")}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-stone-50/80 dark:hover:bg-stone-800/40 transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 flex items-center justify-center shrink-0">
                <MapPin className="w-[18px] h-[18px]" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100">
                  {copy.you.myAddresses}
                </p>
                {profile.city ? (
                  <p className="text-xs text-stone-600 dark:text-stone-300 line-clamp-2 mt-0.5">
                    <span className="text-stone-400 dark:text-stone-500 mr-1">
                      {copy.you.currentAddress}:
                    </span>
                    {profile.city}
                    {profile.addressNote ? ` \xB7 ${profile.addressNote}` : ""}
                  </p>
                ) : (
                  <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                    {copy.you.myAddressesSub}
                  </p>
                )}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
          </button>
        </div>
        {isAdmin && (
          <section className="space-y-2.5">
            <h3 className="px-1 font-display text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Administration
            </h3>
            <a
              href="/admin"
              className="w-full p-4 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.05)] hover:shadow-[0_6px_18px_rgba(0,0,0,0.08)] flex items-center justify-between gap-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-[#059669]"
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <span className="w-11 h-11 rounded-2xl bg-[#059669]/10 dark:bg-[#047857]/20 text-[#059669] dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
                  <LayoutDashboard className="w-5 h-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-sm font-semibold text-stone-900 dark:text-stone-100">
                    Switch to Admin
                  </span>
                  <span className="block text-xs text-stone-500 dark:text-stone-400">
                    Manage the marketplace
                  </span>
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
            </a>
          </section>
        )}
        {adminAccessError && (
          <p role="status" className="px-1 text-xs text-red-600 dark:text-red-400">
            {adminAccessError}
          </p>
        )}
        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="w-full px-4 py-3.5 rounded-2xl bg-white dark:bg-[#191816] border border-stone-200/90 dark:border-stone-800/90 shadow-[0_4px_14px_rgba(0,0,0,0.04)] flex items-center justify-between gap-3 text-left hover:bg-emerald-50/50 dark:hover:bg-[#047857]/10 transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#059669]/10 dark:bg-[#047857]/20 text-[#059669] dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
              <LogOut className="w-[18px] h-[18px]" />
            </span>
            <span className="font-display text-sm font-semibold text-[#059669] dark:text-[#6EE7B7]">
              {copy.you.logout}
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
        </button>
      </section>
      {qrOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Member QR Code"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        >
          <div className="max-w-xs w-full rounded-3xl bg-white dark:bg-[#191816] border border-stone-200 dark:border-stone-800 p-6 space-y-4 text-center shadow-xl">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100">
                Malis Care Member Pass
              </h4>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                aria-label="Close QR dialog"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-900 inline-flex items-center justify-center">
              <QrCode
                className="w-32 h-32 text-stone-900 dark:text-stone-100"
                strokeWidth={1.5}
              />
            </div>
            <div className="space-y-0.5">
              <p className="font-display text-sm font-bold uppercase text-stone-900 dark:text-stone-100">
                {profile.displayName}
              </p>
              <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                {copy.you.customerId}
                {": "}
                {customerId || "—"}
              </p>
            </div>
          </div>
        </div>
      )}
      {logoutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm logout"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        >
          <div className="max-w-xs w-full rounded-3xl bg-white dark:bg-[#191816] border border-stone-200 dark:border-stone-800 p-6 space-y-4 shadow-xl">
            <div className="space-y-1">
              <h4 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
                {copy.you.logout}?
              </h4>
              <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                This resets your local bag, saved profile edits, and session
                back to defaults.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setLogoutOpen(false)}
                className="min-h-[40px] px-4 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutOpen(false);
                  onLogout?.();
                }}
                className="min-h-[40px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] dark:bg-[#047857] dark:hover:bg-[#065f46] text-white text-xs font-medium"
              >
                {copy.you.logout}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export { AccountPage };
