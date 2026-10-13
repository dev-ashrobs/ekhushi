/**
 * The festivals, while they are actually coming.
 *
 * A festival banner left up the day after is the clearest possible sign that
 * nobody is minding the shop, so each window is a date rather than a flag
 * somebody has to remember to turn off. Each one appears a set number of days
 * before and disappears the morning after it ends.
 *
 * The dates are written here rather than computed: they move with the lunar
 * calendar and there is no sound way to derive them in code. Adding next
 * year's is one line, and when a list runs out that banner simply stops
 * appearing — which is the right failure.
 *
 * This file is also the only place that decides a festival is *sellable*. The
 * festival category is deliberately kept out of the ordinary list of
 * relationships in the builder, so a festival that is not in season has no
 * entry point at all rather than a dead row somebody can click.
 */

const DAY = 86_400_000;
/** India, where every customer and every festival date is. */
const IST_OFFSET = "+05:30";

type Festival = {
  /** The occasion id inside the "festival" category in flow.ts. */
  occasionId: string;
  emoji: string;
  title: string;
  sub: string;
  /**
   * How long before it starts the strip appears. Not the same for every
   * festival: a Dussehra greeting is sent on the day or the evening before,
   * while Chhath is four days people travel home for and plan weeks ahead —
   * and the Chhath greeting is sold on the promise that it stays up until
   * the festival ends, which is only worth anything if it can be bought
   * early.
   */
  leadInDays: number;
  /**
   * Which strip leads when more than one festival is in season. Lower is
   * higher on the page; the start date breaks a tie.
   *
   * Not simply "soonest first", which is what this used to be. The festival
   * worth putting at the top is the one there is still time to sell, and
   * that is not the nearest one: by the time Dussehra is a week away most
   * of its greetings have already gone out, while Chhath is a month off
   * with its whole run-up ahead of it. Soonest-first put the finished sale
   * above the open one.
   */
  rank: number;
  /** One entry per year: the first day, and the last if it runs longer. */
  dates: readonly { from: string; to?: string }[];
};

const FESTIVALS: readonly Festival[] = [
  {
    occasionId: "dussehra",
    emoji: "\u{1F3F9}",
    title: "Dussehra ki shubhkamnayein",
    sub: "Send Dussehra greetings to your family and friends",
    rank: 2,
    leadInDays: 14,
    dates: [{ from: "2026-10-20" }, { from: "2027-10-09" }],
  },
  {
    occasionId: "chhath",
    emoji: "\u{1F305}",
    title: "Chhath Puja ki shubhkamnayein",
    sub: "Chaar din ki vidhi, ek link mein",
    rank: 1,
    leadInDays: 35,
    /* Nahay Khay to Usha Arghya. The strip stays up through all four days
       and goes the morning after the last one, because a greeting opened on
       the fourth morning is still a greeting being opened. */
    dates: [{ from: "2026-11-13", to: "2026-11-16" }],
  },
];

export type FestivalWindow = {
  occasionId: string;
  emoji: string;
  title: string;
  sub: string;
  /** Whole days until it starts, counting the first day itself as zero. */
  daysLeft: number;
};

/**
 * Every festival currently in its window, in the order the strips should
 * appear: by `rank`, then by date. Empty for most of the year, which is the
 * normal case.
 */
export function festivalWindows(now: Date = new Date()): FestivalWindow[] {
  const t = now.getTime();
  const open: (FestivalWindow & { startsAt: number; rank: number })[] = [];

  for (const f of FESTIVALS) {
    for (const d of f.dates) {
      const start = Date.parse(`${d.from}T00:00:00${IST_OFFSET}`);
      if (Number.isNaN(start)) continue;
      const lastDay = Date.parse(`${(d.to ?? d.from)}T00:00:00${IST_OFFSET}`);
      if (Number.isNaN(lastDay)) continue;
      // Up to and including the last day itself, which ends at midnight.
      const end = lastDay + DAY;
      const from = start - f.leadInDays * DAY;
      if (t >= from && t < end) {
        open.push({
          occasionId: f.occasionId,
          emoji: f.emoji,
          title: f.title,
          sub: f.sub,
          daysLeft: Math.max(0, Math.ceil((start - t) / DAY)),
          startsAt: start,
          rank: f.rank,
        });
        break; // one window per festival; the nearest year wins
      }
    }
  }

  open.sort((a, b) => a.rank - b.rank || a.startsAt - b.startsAt);
  return open.map(({ startsAt: _startsAt, rank: _rank, ...w }) => w);
}
