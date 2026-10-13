import Link from "next/link";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentUser } from "@/lib/auth";
import { googleConfigured } from "@/lib/google";
import { formatInr } from "@/lib/money";
import SignOut from "./signout";
import ExtendButton from "./extend";
import Notes, { type AccountNote } from "./notes";
import { pricingFor } from "@/lib/flow";
import { giftTitle } from "@/lib/gift-title";
import { getPlan, isFreePlanId, planClosed } from "@/lib/plans";

export const dynamic = "force-dynamic";

export const metadata = { title: "Your account — e खुशी" };

function when(d: Date | null): string {
  if (!d) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * A thank-you wants the hour as well as the day — "yesterday evening" is part
 * of what it says. Formatted here, on the server, and passed down as a string:
 * the same call in the browser uses the reader's own locale and timezone, and
 * the two disagreeing is a hydration error on the finished page.
 */
function whenExact(d: Date): string {
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

/**
 * The database's own word for a gift is not a thing to show a customer.
 * "awaiting_payment" in particular lands on this page in the minutes after a
 * payment, while the webhook is still in flight — the one moment somebody is
 * most likely to be looking, and least able to read a status column.
 */
function statusLabel(status: string): string {
  if (status === "live") return "Live";
  if (status === "awaiting_payment") return "Confirming";
  if (status === "expired") return "Finished";
  if (status === "draft") return "Not published";
  return status;
}

export default async function AccountPage() {
  const account = await currentUser();

  if (!account) {
    return (
      <main className="sheetpage">
        <Link className="legal-link" href="/" style={{ paddingLeft: 0 }}>
          ← Back
        </Link>
        <h1>Sign in</h1>
        <p style={{ color: "var(--muted)" }}>
          Signing in keeps every gift you make in one place, and it is what we ask for at the moment you publish
          one. Building is free and needs no account.
        </p>
        {googleConfigured() ? (
          <p style={{ marginTop: "var(--s5)" }}>
            <a className="btn btn-primary" href="/api/auth/google/start?next=%2Faccount" style={{ textDecoration: "none" }}>
              Continue with Google
            </a>
          </p>
        ) : (
          <div className="empty" style={{ marginTop: "var(--s5)" }}>
            Signing in has not been switched on for this site yet.
          </div>
        )}
      </main>
    );
  }

  /* Everything they have paid for, newest first. One query, joined — a list
     of gifts and a second lookup per gift for its order is how a page that
     is fine with three rows becomes slow with thirty. */
  const joined = await db
    .select({
      id: schema.gifts.id,
      slug: schema.gifts.slug,
      status: schema.gifts.status,
      content: schema.gifts.content,
      publishedAt: schema.gifts.publishedAt,
      expiresAt: schema.gifts.expiresAt,
      templateKey: schema.gifts.templateKey,
      relationshipId: schema.gifts.relationshipId,
      occasionId: schema.gifts.occasionId,
      ref: schema.orders.ref,
      invoiceNo: schema.orders.invoiceNo,
      amountPaise: schema.orders.amountPaise,
      planId: schema.orders.planId,
      paidAt: schema.orders.paidAt,
    })
    .from(schema.gifts)
    .leftJoin(schema.orders, eq(schema.orders.giftId, schema.gifts.id))
    .where(eq(schema.gifts.ownerId, account.id))
    .orderBy(desc(schema.gifts.createdAt));

  /* A gift bought a second time has two orders — the free publish and the
     year that replaced it. The join returns both, so the paid one wins and
     the row shows what they actually hold now rather than twice over. */
  const byGift = new Map<string, (typeof joined)[number]>();
  for (const r of joined) {
    const seen = byGift.get(r.slug);
    if (!seen || (r.amountPaise ?? 0) > (seen.amountPaise ?? 0)) byGift.set(r.slug, r);
  }
  const rows = [...byGift.values()];

  const live = rows.filter((r) => r.status === "live");

  /* Every note left on any of their gifts, in one query rather than one per
     row. Hidden ones are left out here, so removing a note on this page and
     reloading it agree. */
  const notesByGift = new Map<string, AccountNote[]>();
  if (rows.length > 0) {
    const noteRows = await db
      .select({
        id: schema.giftNotes.id,
        giftId: schema.giftNotes.giftId,
        body: schema.giftNotes.body,
        name: schema.giftNotes.name,
        createdAt: schema.giftNotes.createdAt,
      })
      .from(schema.giftNotes)
      .where(
        and(
          inArray(
            schema.giftNotes.giftId,
            rows.map((r) => r.id),
          ),
          isNull(schema.giftNotes.hiddenAt),
        ),
      )
      .orderBy(desc(schema.giftNotes.createdAt));

    for (const n of noteRows) {
      const list = notesByGift.get(n.giftId) ?? [];
      list.push({ id: n.id, body: n.body, name: n.name, at: whenExact(n.createdAt) });
      notesByGift.set(n.giftId, list);
    }
  }
  const noteCount = [...notesByGift.values()].reduce((a, l) => a + l.length, 0);

  return (
    <main className="sheetpage">
      <Link className="legal-link" href="/" style={{ paddingLeft: 0 }}>
        ← Back to making a gift
      </Link>

      <div className="whoami">
        <span className="avatar" aria-hidden="true">
          {account.initials}
        </span>
        <span>
          <b>{account.name}</b>
          <span>{account.email}</span>
        </span>
      </div>

      <h1>Your gifts</h1>
      <p style={{ color: "var(--muted)", marginBottom: "var(--s5)" }}>
        {rows.length === 0
          ? "Nothing published yet."
          : `${rows.length} ${rows.length === 1 ? "gift" : "gifts"}, ${live.length} still live.` +
            (noteCount > 0
              ? ` ${noteCount} ${noteCount === 1 ? "message" : "messages"} back from the people who opened them.`
              : "")}
      </p>

      {rows.length === 0 ? (
        <div className="empty">
          When you publish a gift it appears here, with its link and its receipt.{" "}
          <Link className="legal-link" href="/" style={{ paddingLeft: 0 }}>
            Make one →
          </Link>
        </div>
      ) : (
        rows.map((r) => {
          const content = (r.content ?? {}) as Record<string, unknown>;
          const isLive = r.status === "live";
          const confirming = r.status === "awaiting_payment";
          /* "For Meera" on a letter, "Happy Dussehra — Ayush ki or se" on a
             greeting that was never addressed to anybody. Same function the
             gift page and the downloadable copy use, so one gift is called
             one thing wherever it appears. */
          const title = giftTitle(r.templateKey, r.relationshipId, r.occasionId, content);

          /* The one place this product asks for money a second time: a free
             week that can become a year at the same address. Offered only
             while there is still a gift to sell — the privacy sweep clears
             an expired one's words after thirty days, and after that there
             is nothing to bring back. */
          const onFree = isFreePlanId(r.planId ?? "");
          const alive = r.status === "live" || r.status === "expired";
          /* "Has the privacy sweep already blanked this?" — not "does it
             have a recipient". A Dussehra greeting never had one, so asking
             for `to` read every one of them as already cleared and quietly
             hid the upgrade button on the only gift that most needs it. */
          const hasContent = Object.keys(content).length > 0;
          const upgrade = getPlan(pricingFor(r.relationshipId, r.occasionId)?.planId ?? "");
          /* A festival plan stops being sellable the day the festival ends.
             Offering it afterwards would take ₹29 for a link that expires
             in the same second — so the button goes when the date goes,
             and the order endpoint refuses it too. */
          const canExtend =
            onFree && alive && hasContent && Boolean(upgrade) && !planClosed(upgrade!);
          return (
            <div className="giftrow" key={r.slug}>
              <span className="to">{title}</span>
              <span className={`pill ${isLive ? "live" : "gone"}`}>{statusLabel(r.status)}</span>
              <span className="amt">{r.amountPaise ? formatInr(r.amountPaise) : "Free"}</span>
              <span className="meta">
                {confirming ? (
                  <>Waiting for the bank to confirm the payment. The link appears here on its own. · </>
                ) : null}
                {isLive ? (
                  <>
                    <a href={`/g/${r.slug}`} target="_blank" rel="noreferrer">
                      Open the gift ↗
                    </a>{" "}
                    ·{" "}
                  </>
                ) : null}
                {/* Staff only, and only on their own gifts: a folder that
                    opens from a hard disk with no server. Shown rather than
                    left as a URL to type, because an undiscoverable feature
                    is one nobody uses. */}
                {isLive && account.isStaff ? (
                  <>
                    <a href={`/api/gift/${r.slug}/archive`}>Download a copy ↓</a> ·{" "}
                  </>
                ) : null}
                {r.publishedAt ? <>Published {when(r.publishedAt)} · </> : null}
                {r.expiresAt ? <>Live until {when(r.expiresAt)} · </> : null}
                Order <code>{r.ref ?? "—"}</code>
                {r.invoiceNo ? (
                  <>
                    {" "}
                    · Invoice <code>{r.invoiceNo}</code>
                  </>
                ) : null}
              </span>
              {canExtend ? (
                <span className="keep">
                  <span className="keepnote">
                    {r.status === "expired"
                      ? `The free period is over and the link has stopped working. Paying brings this same link back — ${upgrade!.live.toLowerCase()}.`
                      : `This is the free period. Pay and this same link stays up — ${upgrade!.live.toLowerCase()} — with nothing to resend.`}
                  </span>
                  <ExtendButton
                    slug={r.slug}
                    priceLabel={formatInr(upgrade!.amountPaise)}
                    /* "a year" is wrong for a festival greeting, which is
                       sold until a date. The plan says what it sells. */
                    termLabel={upgrade!.live}
                    expired={r.status === "expired"}
                  />
                </span>
              ) : null}
              <Notes slug={r.slug} notes={notesByGift.get(r.id) ?? []} />
            </div>
          );
        })
      )}

      <div style={{ marginTop: "var(--s7)", display: "flex", gap: "var(--s3)", flexWrap: "wrap" }}>
        {account.isAdmin ? (
          <Link className="legal-link" href="/admin/orders" style={{ paddingLeft: 0 }}>
            Invoice numbers →
          </Link>
        ) : null}
        <SignOut />
      </div>
    </main>
  );
}
