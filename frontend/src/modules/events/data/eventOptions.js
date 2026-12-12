export const EVENT_TYPES = [
  { value: "meetup", label: "Meetup" },
  { value: "class", label: "Class" },
  { value: "workshop", label: "Workshop" },
  { value: "concert", label: "Concert" },
  { value: "party", label: "Party" },
  { value: "sports", label: "Sports" },
  { value: "movie", label: "Movie" },
  { value: "conference", label: "Conference" },
  { value: "other", label: "Other" },
];

export const typeLabel = (value) => EVENT_TYPES.find((t) => t.value === value)?.label ?? value;

// how each status looks (StatusPill props) and reads
export const STATUS = {
  draft: { label: "Draft", variant: "outlined" },
  pending: { label: "In review", variant: "attention" },
  approved: { label: "Live", variant: "soft", tone: "success" },
  rejected: { label: "Changes needed", variant: "soft", tone: "danger" },
  cancelled: { label: "Cancelled", variant: "solid" },
  completed: { label: "Completed", variant: "soft", tone: "neutral" },
};

export const RULE_LABELS = {
  account_age: "Account age",
  track_record: "Track record",
  reliability: "Reliability",
  rating: "Rating",
  standing: "Standing",
  lead_time: "Lead time",
  price_limit: "Price",
  capacity_limit: "Capacity",
  content: "Content",
  duplicate: "Overlap",
};

export const formatWhen = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "–";

export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "–";

/** ₹350, ₹262.50 — paise only when there are some. */
export const formatMoney = (amount, currency = "INR") => {
  const value = Number(amount ?? 0);
  const digits = Number.isInteger(value) ? 0 : 2;
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: currency || "INR",
    minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
};

export const formatPrice = (event) => (!event.isPaid ? "Free" : formatMoney(event.price, event.currency));

/** For <input type="datetime-local">: local "YYYY-MM-DDTHH:mm". */
export const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
