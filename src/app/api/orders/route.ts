import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { readAnonId } from "@/lib/anon";
import { currentUser } from "@/lib/auth";
import { assertLivePaymentsConfigured, env, paymentsReady } from "@/lib/env";
import { apiError, badRequest, forbidden, notFound, tooMany, unauthorized } from "@/lib/errors";
import { giftSlug, orderRef, withOrderRef } from "@/lib/ids";
import { assertSameOrigin, readJson } from "@/lib/guard";
import { requestLogger } from "@/lib/log";
import { pricingFor } from "@/lib/flow";
import { formatInr, splitInclusiveGst } from "@/lib/money";
import { photoIdFrom, photos } from "@/lib/photo-store";
import { firstOrderDiscountLeft, priceFor } from "@/lib/discount";
import { expiryFor, FREE_PLAN_IDS, getPlan, isFree, planClosed } from "@/lib/plans";
import { audit, purgeGift } from "@/lib/publish";
import { templateSpec } from "@/templates/registry";
import { clientIp, consume, LIMITS } from "@/lib/ratelimit";
import { createRazorpayOrder } from "@/lib/razorpay";

/**
 * The request carries a plan id and nothing else that touches money.
 *
 * An endpoint that accepts an amount from the browser gets charged one rupee
 * for the seven-hundred-and-ninety-nine rupee plan. The price is read from the
 * plans table, here, on the server.
 */
const Body = z.object({
  draftId: z.string().uuid(),
  /**
   * The only choice the browser gets to make, and only where a first one is
   * free. There is no plan id and no amount in this request: the price
   * follows the occasion the draft already names, so a hand-edited request
   * cannot buy a ₹129 anniversary site for ₹79.
   */
  useFree: z.boolean().optional(),
  /**
   * What the browser believes it is publishing.
   *
   * NOT used to decide anything — the design and the price still come from
   * the draft row, so this cannot be used to buy the wrong thing cheaply.
   * It is checked against the draft and the order is refused if they
   * disagree.
   *
   * Worth the extra field because of how the failure looked without it. A
   * stale draft id in the browser does not produce an error: it publishes
   * the PREVIOUS design with the new gift's words in it, silently and
   * successfully. Somebody wrote a Dussehra greeting and was handed a
   * father's birthday page. An outright refusal is a bad minute; a gift
   * that is the wrong thing is a refund and a lost customer.
   */
  expect: z
    .object({ relationshipId: z.string().min(1), occasionId: z.string().min(1) })
    .optional(),
});

export async function POST(req: Request) {
  const log = requestLogger("POST /api/orders");
  try {
    assertSameOrigin(req);
    assertLivePaymentsConfigured();

    const parsed = Body.safeParse(await readJson(req));
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid body");
    const { draftId, useFree, expect: expected } = parsed.data;

    const anon = await readAnonId();
    if (!anon) throw forbidden("No draft session");

    /* Publishing needs an account. Building does not — someone can write the
       whole gift first and is only asked to sign in at the moment it becomes
       a real thing with a real link. It is also what makes the free
       allowance mean anything: counted against a cookie it was one cleared
       browser away from unlimited. */
    const account = await currentUser();
    if (!account) throw unauthorized("Sign in to publish this gift.");

    const gate = await consume(`order:${anon}:${clientIp(req)}`, LIMITS.orderCreate.limit, LIMITS.orderCreate.windowSec);
    if (!gate.ok) throw tooMany(gate.retryAfterSec);

    const [draft] = await db.select().from(schema.drafts).where(eq(schema.drafts.id, draftId));
    if (!draft) throw notFound("Draft not found");
    if (draft.anonId !== anon) throw forbidden("Not your draft");

    /* The draft and the screen must be describing the same gift.
       A browser holding a stale draft id would otherwise publish the design
       that draft was started for, with this gift's words inside it — and
       nothing anywhere would report a problem. */
    if (
      expected &&
      (expected.relationshipId !== draft.relationshipId || expected.occasionId !== draft.occasionId)
    ) {
      log.error(
        { draftId, draft: `${draft.relationshipId}/${draft.occasionId}`, expected: `${expected.relationshipId}/${expected.occasionId}` },
        "draft does not match the design being published",
      );
      throw badRequest("Something went out of step. Please start this gift again — nothing has been charged.");
    }
    if (!draft.templateKey) throw badRequest("Draft has no template");

    /* The price is decided by what the person is making, read from the draft
       the server already holds. Nothing about money comes from the request. */
    const relationshipId = draft.relationshipId ?? "";
    const occasionId = draft.occasionId ?? "";
    const pricing = pricingFor(relationshipId, occasionId);
    if (!pricing) throw badRequest("That gift no longer has a price. Start it again.");

    const wantsFree = useFree === true && Boolean(pricing.freePlanId);
    const planId = wantsFree ? pricing.freePlanId! : pricing.planId;

    const plan = getPlan(planId);
    const [planRow] = await db.select().from(schema.plans).where(eq(schema.plans.id, planId));
    if (!plan || !planRow) throw badRequest(`Unknown plan ${planId}`);

    if (useFree === true && !pricing.freePlanId) {
      throw badRequest("This one isn't free. The price is shown before you pay.");
    }

    /* A festival plan sells a link that is live until a fixed date. Once
       that date has gone there is nothing left to sell: the gift would be
       published and expire in the same second, and the customer would have
       paid for it. Refused here rather than relying on the festival strip
       having been taken down, because the strip is a front-end decision and
       this is the one that takes money. */
    if (planClosed(plan)) {
      throw badRequest("That festival is over for this year. This greeting can't be published any more.");
    }

    /* Worked out before the free-site cap below, because that refusal has
       to quote a price and it must be the price this person would actually
       be charged. */
    const discountLeft = await firstOrderDiscountLeft(account.id);

    const free = isFree(plan);
    if (!free && !paymentsReady()) {
      throw badRequest("Publishing isn't open yet — payment setup is still being completed.");
    }

    /* "Your first site is free" lives here. The cap is counted on the
       account across every occasion, not per occasion: counted per occasion
       it would be one free site for each of fourteen, which is a different
       offer. Only a gift actually published on the free plan spends it.

       Staff are not counted. The people who build this site need to publish
       demos, screenshots and test gifts on the real thing, and a one-site
       allowance makes that impossible. These orders are still ₹0 rows with
       no invoice number, so they cannot move the sales figures or leave a
       hole in the invoice series — see the free branch below, which is the
       same one an ordinary free gift takes. */
    if (plan.maxPerAccount !== undefined && !account.isStaff) {
      /* Counted across EVERY free plan, not just the one being asked for.
         Dussehra's free version is a different plan (twenty days instead of
         seven); matching on this plan's own id alone would let one person
         take one of each and walk away with two free sites. */
      const used = await db
        .select({ id: schema.orders.id })
        .from(schema.orders)
        .innerJoin(schema.gifts, eq(schema.gifts.id, schema.orders.giftId))
        .where(
          and(
            inArray(schema.orders.planId, [...FREE_PLAN_IDS]),
            eq(schema.gifts.ownerId, account.id),
            eq(schema.orders.status, "paid"),
          ),
        );
      if (used.length >= plan.maxPerAccount) {
        // Quote the PAID plan, not the free one we just refused — telling
        // someone their next gift costs ₹0.00 is worse than saying nothing.
        const [paidRow] = await db.select().from(schema.plans).where(eq(schema.plans.id, pricing.planId));
        /* The price THIS person would pay, not the list price. Somebody who
           still has their first-order discount and is quoted ₹88 here, then
           charged ₹79 a moment later, has been told the wrong number — and
           the wrong number was the bigger one, which is the version that
           loses the sale. */
        const quote = priceFor(paidRow?.amountPaise ?? 0, discountLeft);
        throw badRequest(`You have already used your free site. This one is ${formatInr(quote)} for a full year.`);
      }
    }

    const content = (draft.content ?? {}) as Record<string, unknown>;

    /* Most designs are a letter to one named person and are meaningless
       without the name, so this refuses to publish one with it left blank.
       A design with no `toName` is not addressed to anybody — the Dussehra
       greeting is forwarded to a group — and demanding a recipient for one
       of those would be asking for something the page never shows. */
    const addressed = Boolean(templateSpec(draft.templateKey)?.toName);
    if (addressed && (typeof content.to !== "string" || !content.to.trim())) {
      throw badRequest("The gift needs a recipient name before it can be published");
    }

    /* 10% off the first gift this account pays for, never taken from the
       request. The browser shows a price; it does not get to name one.
       `planRow.amountPaise` is the list price straight out of the database,
       so the discount is the only thing that moves. */
    const chargePaise = priceFor(planRow.amountPaise, discountLeft);
    const money = splitInclusiveGst(chargePaise);
    const now = new Date();

    const [gift] = await db
      .insert(schema.gifts)
      .values({
        slug: giftSlug(),
        anonId: anon,
        ownerId: account.id,
        draftId: draft.id,
        templateKey: draft.templateKey,
        relationshipId: draft.relationshipId ?? "",
        occasionId: draft.occasionId ?? "",
        content,
        status: free ? "live" : "awaiting_payment",
        publishedAt: free ? now : null,
        expiresAt: free ? expiryFor(planRow, now) : null,
      })
      .returning();

    /* The photograph stops being a loose upload and becomes part of this
       gift. Until now it was only tied to a draft, which the orphan sweep is
       allowed to clear out; from here it lives and dies with the gift. */
    const photoId = photoIdFrom(content);
    if (photoId) {
      const owner = await photos.ownerOf(photoId);
      if (owner === anon) {
        await photos.attachToGift({ photoId, giftId: gift!.id });
      } else {
        // Someone else's photo id, or one that no longer exists. Publish the
        // gift without it rather than failing — and never let a pasted id
        // pull another person's picture into this gift.
        log.warn({ giftId: gift!.id }, "draft referenced a photo it does not own; published without it");
        await db
          .update(schema.gifts)
          .set({ content: { ...content, photoId: undefined } })
          .where(eq(schema.gifts.id, gift!.id));
      }
    }

    /* ---------------- free: nothing to charge, publish now ---------------- */
    if (free) {
      /* withOrderRef, not a bare orderRef(): `orders.ref` is UNIQUE, so a
         repeat is not a duplicate row but a failed checkout. Retried rather
         than left to chance. */
      const [order, ref] = await withOrderRef(async (candidate) => {
        const [row] = await db
          .insert(schema.orders)
          .values({
            ref: candidate,
            giftId: gift!.id,
            userId: account.id,
            planId,
            amountPaise: 0,
            basePaise: 0,
            gstPaise: 0,
            status: "paid",
            paidAt: now,
            // No invoice number: a zero-rupee supply is not an invoiceable sale,
            // and padding the series with them would break its continuity.
          })
          .returning();
        return [row, candidate] as const;
      });

      await purgeGift(gift!.slug);
      /* Staff gifts are marked in the audit trail. They are the one kind of
         free site that is not a customer trying the product, so anything
         counting take-up later needs to be able to leave them out. */
      await audit({
        action: "gift.published",
        subject: gift!.slug,
        actor: account.isStaff ? "staff" : "free-plan",
        detail: { planId, staff: account.isStaff },
      });
      log.info(
        { orderId: order!.id, planId, slug: gift!.slug, staff: account.isStaff },
        "free gift published",
      );

      return NextResponse.json(
        {
          orderId: order!.id,
          ref,
          free: true,
          status: "paid",
          slug: gift!.slug,
          amountPaise: 0,
          basePaise: 0,
          gstPaise: 0,
          currency: "INR",
          paymentsMode: env.PAYMENTS_MODE,
        },
        { status: 201 },
      );
    }

    /* ---------------- paid: hand off to Razorpay ---------------- */
    const receipt = orderRef();
    const rzp = await createRazorpayOrder({
      amountPaise: money.totalPaise,
      receipt,
      notes: { giftId: gift!.id, planId },
    });

    /* The receipt was issued before this row existed, so it goes in as the
       first attempt and the stored ref matches it in every ordinary case.
       Only on a collision does a different number get stored, and then the
       razorpayOrderId is what ties the two systems together. Far better
       than a 500 handed to somebody already at the payment sheet. */
    const [order, ref] = await withOrderRef(async (candidate) => {
      const [row] = await db
        .insert(schema.orders)
        .values({
          ref: candidate,
          giftId: gift!.id,
          userId: account.id,
          planId,
          amountPaise: money.totalPaise,
          basePaise: money.basePaise,
          gstPaise: money.gstPaise,
          razorpayOrderId: rzp.id,
        })
        .returning();
      return [row, candidate] as const;
    }, receipt);

    log.info(
      { orderId: order!.id, ref, receipt, listPaise: planRow.amountPaise, amountPaise: money.totalPaise, discountLeft, planId },
      "order created",
    );

    return NextResponse.json(
      {
        orderId: order!.id,
        ref,
        free: false,
        razorpayOrderId: rzp.id,
        amountPaise: money.totalPaise,
        basePaise: money.basePaise,
        gstPaise: money.gstPaise,
        currency: "INR",
        keyId: env.RAZORPAY_KEY_ID || null,
        paymentsMode: env.PAYMENTS_MODE,
      },
      { status: 201 },
    );
  } catch (e) {
    return apiError(e);
  }
}
