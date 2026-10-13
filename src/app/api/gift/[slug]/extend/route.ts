import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { currentUser } from "@/lib/auth";
import { assertLivePaymentsConfigured, env } from "@/lib/env";
import { apiError, badRequest, notFound, tooMany, unauthorized } from "@/lib/errors";
import { pricingFor } from "@/lib/flow";
import { assertSameOrigin } from "@/lib/guard";
import { orderRef, withOrderRef } from "@/lib/ids";
import { requestLogger } from "@/lib/log";
import { formatInr, splitInclusiveGst } from "@/lib/money";
import { firstOrderDiscountLeft, priceFor } from "@/lib/discount";
import { getPlan, isFreePlanId, planClosed } from "@/lib/plans";
import { clientIp, consume, LIMITS } from "@/lib/ratelimit";
import { createRazorpayOrder } from "@/lib/razorpay";

export const dynamic = "force-dynamic";

/**
 * Turns a free site into a year-long one, at the address it already has.
 *
 * The whole point is the link. Somebody has already sent this gift to the
 * person it was made for; asking them to rebuild it somewhere else in order
 * to pay is where they give up instead. So this charges against the gift
 * that exists, and the slug never changes.
 *
 * A free gift whose seven days have run out can still be bought: the words
 * and the photograph survive for thirty days after it expires before the
 * privacy sweep clears them, and inside that window paying brings the same
 * page back. After it, there is nothing left to revive and this says so
 * rather than taking money for an empty page.
 *
 * Nothing about money comes from the request. The price is read from the
 * occasion the gift already names, exactly as it is when a gift is first
 * published — the two call the same function so they cannot disagree.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const log = requestLogger("POST /api/gift/[slug]/extend");
  try {
    assertSameOrigin(req);
    assertLivePaymentsConfigured();

    const { slug } = await params;
    const account = await currentUser();
    if (!account) throw unauthorized("Sign in to keep this gift online.");

    const gate = await consume(
      `extend:${account.id}:${clientIp(req)}`,
      LIMITS.orderCreate.limit,
      LIMITS.orderCreate.windowSec,
    );
    if (!gate.ok) throw tooMany(gate.retryAfterSec);

    const [gift] = await db.select().from(schema.gifts).where(eq(schema.gifts.slug, slug));
    // The same 404 for a gift that is not theirs as for one that does not
    // exist: a "forbidden" would confirm the slug is real.
    if (!gift || gift.ownerId !== account.id) throw notFound("Gift not found");

    /* Only a free gift has anything to buy. A gift already on a year must
       not be sold a second one that silently replaces the first — and after
       an upgrade this gift has TWO orders, so asking for "the" order and
       reading its plan answers whichever row came back first. Every paid
       order is checked instead. */
    const orders = await db.select().from(schema.orders).where(eq(schema.orders.giftId, gift.id));
    const paid = orders.filter((o) => o.status === "paid");
    if (!paid.length) throw badRequest("This gift has not been published yet.");
    // Any free plan counts as "still free", including Dussehra's twenty-day
    // one. Comparing against the ordinary id alone would read a free Dussehra
    // gift as already paid for and refuse to sell it the year.
    if (paid.some((o) => !isFreePlanId(o.planId))) {
      throw badRequest("This gift is already online for a year.");
    }

    if (gift.status !== "live" && gift.status !== "expired") {
      throw badRequest("This gift is not published yet.");
    }
    /* The privacy sweep blanks an expired gift's content after thirty days.
       Past that there is no gift left to bring back.

       "Is the content gone", not "is there a recipient". The Dussehra
       greeting is a broadcast and never had a recipient, so asking for `to`
       read every one of them as already blanked and refused to sell the
       year on the one design whose customers most want it. */
    const content = (gift.content ?? {}) as Record<string, unknown>;
    if (Object.keys(content).length === 0) {
      throw badRequest("This gift has been deleted and cannot be brought back.");
    }

    const pricing = pricingFor(gift.relationshipId, gift.occasionId);
    if (!pricing) throw badRequest("That gift no longer has a price.");
    const plan = getPlan(pricing.planId);
    const [planRow] = await db.select().from(schema.plans).where(eq(schema.plans.id, pricing.planId));
    if (!plan || !planRow) throw badRequest(`Unknown plan ${pricing.planId}`);

    /* The upgrade on a festival greeting buys it until the festival ends.
       After that there is nothing to buy, and taking ₹29 for a link that
       expires the same second is the worst thing this endpoint could do. */
    if (planClosed(plan)) {
      throw badRequest("That festival is over for this year. There is nothing left to extend to.");
    }

    /* The same first-order discount. Buying the year to keep a free site
       alive is, for most customers, the first money they ever spend here —
       so this is exactly the moment the offer should apply, and charging
       list price here while the builder quotes the discount would be the
       worst version of it. */
    const discountLeft = await firstOrderDiscountLeft(account.id);
    const money = splitInclusiveGst(priceFor(planRow.amountPaise, discountLeft));
    const ref = orderRef();

    const rzp = await createRazorpayOrder({
      amountPaise: money.totalPaise,
      receipt: ref,
      notes: { giftId: gift.id, planId: pricing.planId, extend: "1" },
    });

    /* A second order against the same gift. The first one stays as it is —
       it is the record of a free publish, and the invoice series must not
       lose or reuse a number because somebody upgraded later. */
    const [order, storedRef] = await withOrderRef(async (candidate) => {
      const [row] = await db
        .insert(schema.orders)
        .values({
          ref: candidate,
          giftId: gift.id,
          userId: account.id,
          planId: pricing.planId,
          amountPaise: money.totalPaise,
          basePaise: money.basePaise,
          gstPaise: money.gstPaise,
          razorpayOrderId: rzp.id,
        })
        .returning();
      return [row, candidate] as const;
    }, ref);

    log.info({ orderId: order!.id, slug, ref: storedRef, amountPaise: money.totalPaise }, "extend order created");

    return NextResponse.json(
      {
        orderId: order!.id,
        ref: storedRef,
        razorpayOrderId: rzp.id,
        amountPaise: money.totalPaise,
        basePaise: money.basePaise,
        gstPaise: money.gstPaise,
        amountLabel: formatInr(money.totalPaise),
        currency: "INR",
        keyId: env.RAZORPAY_KEY_ID || null,
        paymentsMode: env.PAYMENTS_MODE,
        slug,
      },
      { status: 201 },
    );
  } catch (e) {
    return apiError(e);
  }
}
