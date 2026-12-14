const PETAL_ANGLES = [0, 72, 144, 216, 288];
function BrandLogo({
  className = "w-7 h-7",
  showWordmark = false,
  logoUrl = "",
  marketplaceName = "Cambodia Deals",
}) {
  const mark = logoUrl ? (
    <img
      src={logoUrl}
      alt=""
      referrerPolicy="no-referrer"
      className={`${className} rounded-md object-contain`}
    />
  ) : (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {PETAL_ANGLES.map((angle) => (
        <path
          transform={`rotate(${angle} 20 20)`}
          d="M20 15.4C16.2 11.6 16.4 5.8 20 3.6C23.6 5.8 23.8 11.6 20 15.4Z"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinejoin="round"
          key={angle}
        />
      ))}
      <circle cx="20" cy="20" r="2.7" fill="currentColor" />
    </svg>
  );
  if (!showWordmark) {
    return mark;
  }
  return (
    <span className="inline-flex items-center gap-2">
      <span className="text-[#059669] dark:text-[#6EE7B7] inline-flex items-center justify-center">
        {mark}
      </span>
      <span className="font-display text-[15px] sm:text-base font-semibold tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap">
        {marketplaceName}
      </span>
    </span>
  );
}
export { BrandLogo };
