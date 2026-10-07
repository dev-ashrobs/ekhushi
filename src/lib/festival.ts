/**
 * Dussehra, while it is actually coming.
 *
 * A festival banner left up on the 21st is the clearest possible sign that
 * nobody is minding the shop, so the window is a date rather than a flag
 * somebody has to remember to turn off. It shows from a fortnight before and
 * disappears the morning after.
 *
 * The date is written here rather than computed: Vijayadashami moves with the
 * lunar calendar and there is no sound way to derive it in code. Adding next
 * year's is one line, and when the list runs out the banner simply stops
 * appearing — which is the right failure.
 */
const DUSSEHRA = [
  "2026-10-20",
  "2027-10-09",
] as const;

/** A fortnight of lead-in is enough to be useful without becoming wallpaper. */
const LEAD_IN_DAYS = 14;

const DAY = 86_400_000;
/** India, where every customer and every festival date is. */
const IST_OFFSET = "+05:30";

export type FestivalWindow = { daysLeft: number };

/**
 * Null when the festival is not near, which is most of the year. Otherwise
 * how many whole days are left, counting the day itself as zero.
 */
export function festivalWindow(now: Date = new Date()): FestivalWindow | null {
  for (const day of DUSSEHRA) {
    const start = Date.parse(`${day}T00:00:00${IST_OFFSET}`);
    if (Number.isNaN(start)) continue;
    // Up to and including the festival day itself, which ends at midnight.
    const end = start + DAY;
    const from = start - LEAD_IN_DAYS * DAY;
    const t = now.getTime();
    if (t >= from && t < end) {
      return { daysLeft: Math.max(0, Math.ceil((start - t) / DAY)) };
    }
  }
  return null;
}
