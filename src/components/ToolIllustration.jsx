import {
  BatteryCharging,
  Cable,
  Headphones,
  Keyboard,
  Mouse,
  PlugZap,
  ShieldCheck,
  Smartphone,
  Tablet,
  Usb,
  Wind,
} from "lucide-react";

const DEVICE_ICONS = {
  earbuds: Headphones,
  mask: Wind,
  headphones: Headphones,
  keyboard: Keyboard,
  mouse: Mouse,
  phone: Smartphone,
  "phone-case": ShieldCheck,
  charger: PlugZap,
  powerbank: BatteryCharging,
  cable: Cable,
  stand: Tablet,
  hub: Usb,
  "nasal-strip": Wind,
  "mouth-tape": Wind,
};

function ToolIllustration({ kind }) {
  const DeviceIcon = DEVICE_ICONS[kind];
  if (DeviceIcon) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-50 via-slate-50 to-teal-100 p-6 dark:from-slate-900 dark:via-slate-800 dark:to-emerald-950">
        <div className="flex h-28 w-28 items-center justify-center rounded-[2rem] border border-white/80 bg-white/80 text-emerald-700 shadow-lg shadow-emerald-950/10 dark:border-white/10 dark:bg-slate-900/70 dark:text-emerald-300">
          <DeviceIcon className="h-16 w-16" strokeWidth={1.5} aria-hidden="true" />
        </div>
      </div>
    );
  }
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F5F1EA] via-[#EFE9DF] to-[#E5DDD0] dark:from-[#23201C] dark:via-[#1B1916] dark:to-[#141311] p-6">
      {kind === "ysl-libre" && (
        <svg
          viewBox="0 0 120 96"
          className="w-28 h-24 text-[#059669] dark:text-[#6EE7B7]"
          fill="none"
        >
          <rect
            x="40"
            y="28"
            width="40"
            height="52"
            rx="4"
            stroke="currentColor"
            strokeWidth="2.1"
          />
          <rect
            x="49"
            y="13"
            width="22"
            height="15"
            rx="2.5"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M40 42 H80 M40 62 H80"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeOpacity="0.45"
          />
          <path
            d="M55 46 L60 54 L65 46 M60 54 V59"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {kind === "jomalone-pear" && (
        <svg
          viewBox="0 0 120 96"
          className="w-28 h-24 text-[#059669] dark:text-[#6EE7B7]"
          fill="none"
        >
          <rect
            x="42"
            y="30"
            width="36"
            height="50"
            rx="5"
            stroke="currentColor"
            strokeWidth="2.1"
          />
          <circle
            cx="60"
            cy="18"
            r="7.5"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="2"
          />
          <rect
            x="55"
            y="25"
            width="10"
            height="5"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <rect
            x="47"
            y="42"
            width="26"
            height="24"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeOpacity="0.55"
          />
        </svg>
      )}
      {kind === "lancome-cream" && (
        <svg
          viewBox="0 0 120 96"
          className="w-28 h-24 text-[#059669] dark:text-[#6EE7B7]"
          fill="none"
        >
          <path
            d="M36 42 H84 L80 76 C79.5 79 77 81 74 81 H46 C43 81 40.5 79 40 76 L36 42 Z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <rect
            x="34"
            y="29"
            width="52"
            height="13"
            rx="4"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle
            cx="60"
            cy="61"
            r="6"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeOpacity="0.65"
          />
        </svg>
      )}
      {kind === "detangling-brush" && (
        <svg
          viewBox="0 0 120 90"
          className="w-28 h-24 text-[#059669] dark:text-[#6EE7B7]"
          fill="none"
        >
          <ellipse
            cx="74"
            cy="36"
            rx="32"
            ry="20"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <path
            d="M44 40 L18 68 C14 72 19 78 24 74 L50 47"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="62" cy="32" r="1.8" fill="currentColor" />
          <circle cx="72" cy="28" r="1.8" fill="currentColor" />
          <circle cx="82" cy="30" r="1.8" fill="currentColor" />
          <circle cx="91" cy="35" r="1.8" fill="currentColor" />
          <circle cx="65" cy="40" r="1.8" fill="currentColor" />
          <circle cx="75" cy="39" r="1.8" fill="currentColor" />
          <circle cx="85" cy="42" r="1.8" fill="currentColor" />
        </svg>
      )}
      {kind === "scalp-brush" && (
        <svg
          viewBox="0 0 120 90"
          className="w-28 h-24 text-[#059669] dark:text-[#6EE7B7]"
          fill="none"
        >
          <circle
            cx="60"
            cy="46"
            r="24"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <path
            d="M50 24 C50 16 70 16 70 24"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M48 44 L48 52 M56 40 L56 54 M64 40 L64 54 M72 44 L72 52"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      )}
      {kind === "hair-towel" && (
        <svg
          viewBox="0 0 120 90"
          className="w-28 h-24 text-[#059669] dark:text-[#6EE7B7]"
          fill="none"
        >
          <path
            d="M36 58 C36 32 54 20 72 24 C86 27 92 40 88 54 C84 66 64 70 46 66 L36 58 Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M52 25 C58 38 66 50 82 58"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="46" cy="56" r="2.5" fill="currentColor" />
        </svg>
      )}
    </div>
  );
}
export { ToolIllustration };
