/** Expiry dates (YYYY-MM-DD, the business's calendar day) against today. */
const DAY = 86_400_000;
const startOf = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

/** Whole days until the date: 0 = today, negative = already passed. */
export const daysLeft = (expiry: string, now: Date = new Date()) => {
  const [y, m, d] = expiry.slice(0, 10).split("-").map(Number);
  return Math.round((new Date(y, m - 1, d).getTime() - startOf(now)) / DAY);
};

/** Batches with stock grouped by urgency: expired, within 30 days, 31–90 days. */
export function expiryBuckets<T extends { expiry_date: string }>(batches: readonly T[], now: Date = new Date()) {
  const expired: T[] = [], soon: T[] = [], later: T[] = [];
  for (const b of batches) {
    const d = daysLeft(b.expiry_date, now);
    if (d < 0) expired.push(b);
    else if (d <= 30) soon.push(b);
    else if (d <= 90) later.push(b);
  }
  return { expired, soon, later };
}
