import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentUser } from "@/lib/auth";
import { formatInr } from "@/lib/money";
import InvoiceForm from "./invoice-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invoice numbers — e खुशी" };

function when(d: Date | null): string {
  if (!d) return "—";
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default async function AdminOrders() {
  const account = await currentUser();

  // One page, one answer. No hint about whether the address exists for
  // someone who is not supposed to be here.
  if (!account?.isAdmin) {
    return (
      <main className="sheetpage">
        <h1>Not found</h1>
        <p style={{ color: "var(--muted)" }}>
          There is nothing here for this account.{" "}
          <Link className="legal-link" href="/" style={{ paddingLeft: 0 }}>
            Go back
          </Link>
        </p>
      </main>
    );
  }

  const orders = await db
    .select({
      ref: schema.orders.ref,
      invoiceNo: schema.orders.invoiceNo,
      amountPaise: schema.orders.amountPaise,
      paidAt: schema.orders.paidAt,
      planId: schema.orders.planId,
      slug: schema.gifts.slug,
      content: schema.gifts.content,
    })
    .from(schema.orders)
    .innerJoin(schema.gifts, eq(schema.gifts.id, schema.orders.giftId))
    .where(eq(schema.orders.status, "paid"))
    .orderBy(desc(schema.orders.paidAt))
    .limit(200);

  /* Every change ever made, fetched once and grouped here rather than a
     query per row. Showing the history beside the field is the point: a
     number that has been edited should never look like one that has not. */
  const refs = orders.map((o) => o.ref);
  const changes = refs.length
    ? await db
        .select()
        .from(schema.auditLog)
        .where(inArray(schema.auditLog.subject, refs))
        .orderBy(desc(schema.auditLog.at))
    : [];
  const byRef = new Map<string, typeof changes>();
  for (const c of changes) {
    if (c.action !== "order.invoice_changed") continue;
    byRef.set(c.subject, [...(byRef.get(c.subject) ?? []), c]);
  }

  const invoiced = orders.filter((o) => o.invoiceNo);

  return (
    <main className="sheetpage">
      <Link className="legal-link" href="/account" style={{ paddingLeft: 0 }}>
        ← Your account
      </Link>
      <h1>Invoice numbers</h1>
      <p style={{ color: "var(--muted)" }}>
        {orders.length} paid {orders.length === 1 ? "order" : "orders"}, {invoiced.length} with an invoice number.
        Numbers are issued automatically when a payment settles; change one only when your accountant asks.
      </p>

      <div className="note" style={{ margin: "var(--s4) 0 var(--s5)" }}>
        <p style={{ margin: 0 }}>
          <b>GST wants this series continuous and unrepeated within a financial year.</b> A number already used on
          another order is refused. A <i>gap</i> cannot be refused — renumbering 00007 to 00009 leaves 00008
          missing, and only you know whether that is intended. Every change is recorded with your email and your
          reason.
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="empty">No paid orders yet.</div>
      ) : (
        orders.map((o) => {
          const to = ((o.content ?? {}) as Record<string, unknown>).to;
          const history = byRef.get(o.ref) ?? [];
          return (
            <div className="giftrow" key={o.ref}>
              <span className="to">
                <code>{o.ref}</code> · For {typeof to === "string" && to ? to : "someone"}
              </span>
              <span className="amt">{formatInr(o.amountPaise)}</span>
              <span className="meta">
                Paid {when(o.paidAt)} · plan <code>{o.planId}</code> ·{" "}
                <a href={`/g/${o.slug}`} target="_blank" rel="noreferrer">
                  gift ↗
                </a>
              </span>
              <InvoiceForm reference={o.ref} current={o.invoiceNo} />
              {history.length ? (
                <div className="changelog">
                  {history.map((h) => {
                    const d = (h.detail ?? {}) as { from?: string | null; to?: string };
                    return (
                      <div key={h.id}>
                        <b>{d.from ?? "—"}</b> → <b>{d.to}</b> · {h.actor} · {when(h.at)} · {h.reason}
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })
      )}
    </main>
  );
}
