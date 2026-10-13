import { sql } from "drizzle-orm";
import {
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/** Raw bytes. Postgres has the type; drizzle does not ship a helper for it. */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

/**
 * A person, once they sign in.
 *
 * `phone` is nullable because Google does not give us one — the original plan
 * was phone OTP, which needs an SMS provider and carries a real abuse bill.
 * The column stays so a phone can be collected later without a migration;
 * Postgres allows any number of NULLs in a unique index, so the old
 * uniqueness constraint is still correct for the rows that do have one.
 */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phone: text("phone"),
    email: text("email"),
    name: text("name"),
    /** Google's stable subject id. Never the email — people change those. */
    googleSub: text("google_sub"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("users_phone_key").on(t.phone),
    uniqueIndex("users_email_key").on(t.email),
    uniqueIndex("users_google_sub_key").on(t.googleSub),
  ],
);

/** The only place a price is allowed to come from. */
export const plans = pgTable("plans", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  amountPaise: integer("amount_paise").notNull(),
  /** null = no rolling term; see liveUntil, and plans.expiryFor(). */
  daysLive: integer("days_live"),
  /**
   * A fixed end date instead of a rolling term — a festival plan, where
   * what is sold is a deadline rather than a length of time. Set, and
   * daysLive is ignored.
   */
  liveUntil: timestamp("live_until", { withTimezone: true }),
  active: text("active").notNull().default("yes"),
});

export const drafts = pgTable(
  "drafts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    anonId: text("anon_id").notNull(),
    userId: uuid("user_id").references(() => users.id),
    relationshipId: text("relationship_id"),
    occasionId: text("occasion_id"),
    templateKey: text("template_key"),
    content: jsonb("content").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("drafts_anon_idx").on(t.anonId),
    // the 90-day sweep the privacy policy promises
    index("drafts_updated_idx").on(t.updatedAt),
  ],
);

export const gifts = pgTable(
  "gifts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    ownerId: uuid("owner_id").references(() => users.id),
    /** Who made it, before accounts exist. Claimed into ownerId on first login. */
    anonId: text("anon_id"),
    draftId: uuid("draft_id"),
    templateKey: text("template_key").notNull(),
    relationshipId: text("relationship_id").notNull(),
    occasionId: text("occasion_id").notNull(),
    content: jsonb("content").notNull().default({}),
    /** draft | awaiting_payment | live | expired | taken_down */
    status: text("status").notNull().default("draft"),
    passwordHash: text("password_hash"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("gifts_slug_key").on(t.slug),
    index("gifts_owner_idx").on(t.ownerId, t.createdAt),
    index("gifts_anon_idx").on(t.anonId),
    // partial index: the expiry sweep only ever scans live rows
    index("gifts_expiry_idx").on(t.expiresAt).where(sql`status = 'live'`),
  ],
);


export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ref: text("ref").notNull(),
    giftId: uuid("gift_id")
      .notNull()
      .references(() => gifts.id),
    userId: uuid("user_id").references(() => users.id),
    planId: text("plan_id")
      .notNull()
      .references(() => plans.id),
    amountPaise: integer("amount_paise").notNull(),
    basePaise: integer("base_paise").notNull(),
    gstPaise: integer("gst_paise").notNull(),
    currency: text("currency").notNull().default("INR"),
    /** created | paid | failed | refunded */
    status: text("status").notNull().default("created"),
    razorpayOrderId: text("razorpay_order_id"),
    razorpayPaymentId: text("razorpay_payment_id"),
    invoiceNo: text("invoice_no"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("orders_ref_key").on(t.ref),
    uniqueIndex("orders_rzp_key").on(t.razorpayOrderId),
    uniqueIndex("orders_invoice_key").on(t.invoiceNo),
    index("orders_status_idx").on(t.status, t.createdAt),
  ],
);

/**
 * Every webhook, stored before it is acted on. The primary key is Razorpay's
 * own event id, which is what makes a replayed delivery a no-op instead of a
 * second invoice.
 */
export const paymentEvents = pgTable("payment_events", {
  eventId: text("event_id").primaryKey(),
  eventType: text("event_type").notNull(),
  payload: jsonb("payload").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
});

export const refunds = pgTable("refunds", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id),
  amountPaise: integer("amount_paise").notNull(),
  reason: text("reason"),
  status: text("status").notNull().default("requested"),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

/**
 * The one optional photograph a gift may carry.
 *
 * Replaces an earlier, unused `assets` table that assumed every file already
 * belonged to a published gift. A photo is chosen while the gift is still a
 * draft, so it has to exist before there is a gift row to hang it on — hence
 * `giftId` nullable, `draftId` alongside it, and `anonId` so an upload can
 * still be attributed and swept when neither of the other two survives.
 *
 * The bytes live in Postgres. That is a deliberate starting point, not a
 * permanent decision: one photo per gift at roughly 200 KB is a few gigabytes
 * at ten thousand gifts, which Postgres carries without complaint, and it
 * means launching needs no second vendor, no bucket, no access keys to leak.
 * `src/lib/photo-store.ts` is the seam to move them to object storage later
 * without touching anything that calls it.
 */
export const giftPhotos = pgTable(
  "gift_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Who uploaded it, before accounts exist. Also what the orphan sweep uses. */
    anonId: text("anon_id").notNull(),
    draftId: uuid("draft_id"),
    giftId: uuid("gift_id").references(() => gifts.id),
    mime: text("mime").notNull().default("image/jpeg"),
    bytes: integer("bytes").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    /** Sanitised image data. Never the file as it was uploaded. */
    data: bytea("data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("gift_photos_gift_idx").on(t.giftId),
    index("gift_photos_draft_idx").on(t.draftId),
    // the orphan sweep scans by age
    index("gift_photos_created_idx").on(t.createdAt),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/**
 * GST invoice numbers must be a gap-free series per financial year, so the
 * counter is a row that gets locked and bumped inside the same transaction
 * that marks an order paid.
 */
export const invoiceCounters = pgTable("invoice_counters", {
  financialYear: text("financial_year").primaryKey(),
  lastNumber: integer("last_number").notNull().default(0),
});

/**
 * Rate-limit counters. One row per key per window; the expiry sweep prunes
 * them. Kept in Postgres because serverless instances share nothing else.
 */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * A permanent record of anything that changes what the public can see, or
 * touches money. Append-only by convention: nothing in the app updates or
 * deletes a row here.
 *
 * You need this the first time someone asks "why did my gift disappear" or a
 * grievance complaint has to be answered with a date and a reason.
 */
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** gift.published | gift.taken_down | gift.restored | order.refunded */
    action: text("action").notNull(),
    subject: text("subject").notNull(),
    actor: text("actor").notNull().default("system"),
    reason: text("reason"),
    detail: jsonb("detail"),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_subject_idx").on(t.subject, t.at), index("audit_action_idx").on(t.action, t.at)],
);

/**
 * A note written back by the person who received a gift.
 *
 * The one place in this product where content flows the other way. A gift
 * link is public to anybody holding it, so this is a box on a public page
 * that writes to the database — treated accordingly: capped in length,
 * rate limited per gift and per address in the route, stored as plain text
 * and never rendered as HTML, and deletable by the gift's owner.
 *
 * No author identity. The recipient is not asked to sign in and never will
 * be — the whole point is that a gift needs nothing of them. `name` is
 * optional and self-declared, worth exactly what a typed name is worth.
 */
export const giftNotes = pgTable(
  "gift_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    giftId: uuid("gift_id")
      .notNull()
      .references(() => gifts.id),
    /** What they typed. Plain text, capped by the route. */
    body: text("body").notNull(),
    /** Optional, self-declared, unverified. */
    name: text("name"),
    /** Truncated, for rate limiting and abuse reports. Never shown. */
    ip: text("ip"),
    /** Set when the owner removes it; the row is kept for an abuse trail. */
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // the account page reads newest-first for one gift
    index("gift_notes_gift_idx").on(t.giftId, t.createdAt),
  ],
);
