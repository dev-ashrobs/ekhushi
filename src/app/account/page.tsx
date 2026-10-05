import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentUser } from "@/lib/auth";
import { googleConfigured } from "@/lib/google";
import { formatInr } from "@/lib/money";
import SignOut from "./signout";

export const dynamic = "force-dynamic";

export const metadata = { title: "Your account — e खुशी" };

function when(d: Date | null): string {
  if (!d) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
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
  const rows = await db
    .select({
      slug: schema.gifts.slug,
      status: schema.gifts.status,
      content: schema.gifts.content,
      publishedAt: schema.gifts.publishedAt,
      expiresAt: schema.gifts.expiresAt,
      ref: schema.orders.ref,
      invoiceNo: schema.orders.invoiceNo,
      amountPaise: schema.orders.amountPaise,
      paidAt: schema.orders.paidAt,
    })
    .from(schema.gifts)
    .leftJoin(schema.orders, eq(schema.orders.giftId, schema.gifts.id))
    .where(eq(schema.gifts.ownerId, account.id))
    .orderBy(desc(schema.gifts.createdAt));

  const live = rows.filter((r) => r.status === "live");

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
          : `${rows.length} ${rows.length === 1 ? "gift" : "gifts"}, ${live.length} still live.`}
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
          const to = ((r.content ?? {}) as Record<string, unknown>).to;
          const isLive = r.status === "live";
          const confirming = r.status === "awaiting_payment";
          return (
            <div className="giftrow" key={r.slug}>
              <span className="to">For {typeof to === "string" && to ? to : "someone"}</span>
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
