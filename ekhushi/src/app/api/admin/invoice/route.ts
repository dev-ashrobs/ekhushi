import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { currentUser } from "@/lib/auth";
import { apiError, badRequest, conflict, forbidden, notFound, unauthorized } from "@/lib/errors";
import { assertSameOrigin, readJson } from "@/lib/guard";
import { requestLogger } from "@/lib/log";
import { audit } from "@/lib/publish";

export const dynamic = "force-dynamic";

/** Postgres 23505, however many layers of wrapper it arrives inside. */
function isUniqueViolation(e: unknown): boolean {
  for (let cur = e, depth = 0; cur && depth < 5; depth++) {
    const it = cur as { code?: unknown; constraint?: unknown; cause?: unknown };
    if (String(it.code) === "23505") return true;
    if (String(it.constraint ?? "").includes("invoice")) return true;
    cur = it.cause;
  }
  return false;
}

const Body = z.object({
  ref: z.string().min(1),
  invoiceNo: z.string().trim().min(1).max(64),
  reason: z.string().trim().min(3).max(300),
});

/**
 * Changes one order's invoice number.
 *
 * Under GST an invoice series must be continuous and must not repeat within
 * a financial year, so this is deliberately not a free-text field you can
 * tab through:
 *
 *   - the number is generated automatically at payment and is already
 *     correct for almost every order; this only exists for the ones a CA
 *     asks you to bring in line with the books
 *   - a duplicate is refused by a unique index in the database, not by a
 *     check that could race two admins against each other
 *   - a reason is required, and the old number, the new one, who changed it
 *     and when all go into the append-only audit log
 *
 * What it cannot do is prevent a *gap*. Renumbering 00007 to 00009 leaves
 * 00008 missing, and no amount of software can know whether that is
 * intentional. The page warns; the operator decides.
 */
export async function POST(req: Request) {
  const log = requestLogger("POST /api/admin/invoice");
  try {
    assertSameOrigin(req);

    const account = await currentUser();
    if (!account) throw unauthorized("Sign in first.");
    if (!account.isAdmin) throw forbidden("Not an administrator.");

    const parsed = Body.safeParse(await readJson(req));
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message ?? "A number and a reason are both required.");
    }
    const { ref, invoiceNo, reason } = parsed.data;

    const [order] = await db.select().from(schema.orders).where(eq(schema.orders.ref, ref));
    if (!order) throw notFound("No order with that reference.");
    if (order.status !== "paid") throw badRequest("Only a paid order has an invoice number.");
    if (order.invoiceNo === invoiceNo) return NextResponse.json({ ok: true, unchanged: true });

    const previous = order.invoiceNo;

    try {
      await db.update(schema.orders).set({ invoiceNo }).where(eq(schema.orders.id, order.id));
    } catch (e) {
      // orders_invoice_key. Two invoices with one number is the thing an
      // audit actually looks for, so this must not reach the customer as a
      // generic failure.
      //
      // The check walks the cause chain on purpose: the driver's error is
      // wrapped by the query builder, so `e.code` is undefined and only
      // `e.cause.code` carries Postgres's 23505. Reading the top-level code
      // alone silently turned every clash into a 500 — found by the test
      // that tries to give two orders the same number.
      if (isUniqueViolation(e)) throw conflict(`Invoice ${invoiceNo} is already on another order.`);
      throw e;
    }

    await audit({
      action: "order.invoice_changed",
      subject: ref,
      actor: account.email,
      reason,
      detail: { from: previous, to: invoiceNo, orderId: order.id },
    });

    log.warn({ ref, from: previous, to: invoiceNo, by: account.email }, "invoice number changed");
    return NextResponse.json({ ok: true, invoiceNo, previous });
  } catch (e) {
    return apiError(e);
  }
}
