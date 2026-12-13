const SALES_DATE_FILTERS = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last7", label: "Last 7 Days" },
  { value: "last30", label: "Last 30 Days" },
  { value: "thisWeek", label: "This Week" },
  { value: "thisMonth", label: "This Month" },
  { value: "thisYear", label: "This Year" },
  { value: "custom", label: "Custom Date Range" },
];

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function endOfDay(date) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
    999,
  );
}

function parseLocalDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function getSalesDateRange(
  filter,
  customStart = "",
  customEnd = "",
  now = new Date(),
) {
  const today = startOfDay(now);
  let start;
  let end = now;
  let label = SALES_DATE_FILTERS.find((option) => option.value === filter)?.label;

  switch (filter) {
    case "today":
      start = today;
      break;
    case "yesterday":
      start = new Date(today);
      start.setDate(start.getDate() - 1);
      end = endOfDay(start);
      break;
    case "last7":
      start = new Date(today);
      start.setDate(start.getDate() - 6);
      break;
    case "last30":
      start = new Date(today);
      start.setDate(start.getDate() - 29);
      break;
    case "thisWeek":
      start = new Date(today);
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
      break;
    case "thisMonth":
      start = new Date(today.getFullYear(), today.getMonth(), 1);
      break;
    case "thisYear":
      start = new Date(today.getFullYear(), 0, 1);
      break;
    case "custom": {
      const parsedStart = parseLocalDate(customStart);
      const parsedEnd = parseLocalDate(customEnd);
      if (!parsedStart || !parsedEnd || parsedEnd < parsedStart) {
        return {
          valid: false,
          label: "Choose a valid start and end date.",
        };
      }
      start = startOfDay(parsedStart);
      end = endOfDay(parsedEnd);
      label = `${customStart} to ${customEnd}`;
      break;
    }
    default:
      return { valid: false, label: "Choose a sales date range." };
  }

  return {
    valid: true,
    label,
    from: start.toISOString(),
    to: end.toISOString(),
  };
}

export { getSalesDateRange, SALES_DATE_FILTERS };
