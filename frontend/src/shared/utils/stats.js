const DAY = 86_400_000;
const shortDate = (d) => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** Daily counts of `createdAt` for the last `days` days, oldest first: [{ label, value }]. */
export function countByDay(items, days = 14, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  const buckets = Array.from({ length: days }, (_, i) => ({ label: shortDate(new Date(start.getTime() + i * DAY)), value: 0 }));
  items.forEach((item) => {
    const idx = Math.floor((new Date(item.createdAt) - start) / DAY);
    if (idx >= 0 && idx < days) buckets[idx].value += 1;
  });
  return buckets;
}

export const DAY_MS = DAY;
