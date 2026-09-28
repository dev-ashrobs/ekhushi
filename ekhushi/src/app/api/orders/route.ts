import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { readAnonId } from "@/lib/anon";
import { currentUser } from "@/lib/auth";
import { assertLivePaymentsConfigured, env, paymentsReady } from "@/lib/env";
import { apiError, badRequest, forbidden, notFound, tooMany, unauthorized } from "@/lib/errors";
import { giftSlug, orderRef } from "@/lib/ids";
import { assertSameOrigin, readJson } from "@/lib/guard";
import { requestLogger } from "@/lib/log";
import { findOccasion, pricingFor } from "@/lib/flow";
import { formatInr, splitInclusiveGst } from "@/lib/money";
import { photoIdFrom, photos } from "@/lib/photo-store";
import { getPlan, isFree } from "@/lib/plans";
import { audit, purgeGift } from "@/lib/publish";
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
});

export async function POST(req: Request) {
  const log = requestLogger("POST /api/orders");
  try {
    assertSameOrigin(req);
    assertLivePaymentsConfigured();

    const parsed = Body.safeParse(await readJson(req));
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid body");
    const { draftId, useFree } = parsed.data;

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

    const free = isFree(plan);
    if (!free && !paymentsReady()) {
      throw badRequest("Publishing isn't open yet — payment setup is still being completed.");
    }

    /* "One free Aise hi and one free Surprise him" lives here. The cap counts
       per occasion, not per plan: counting per plan would let a free Aise hi
       spend the allowance for the free Surprise him, which is not the offer. */
    if (plan.maxPerOccasion !== undefined) {
      const used = await db
        .select({ id: schema.orders.id })
        .from(schema.orders)
        .innerJoin(schema.gifts, eq(schema.gifts.id, schema.orders.giftId))
        .where(
          and(
            eq(schema.orders.planId, planId),
            eq(schema.gifts.ownerId, account.id),
            eq(schema.gifts.occasionId, occasionId),
            eq(schema.orders.status, "paid"),
          ),
        );
      if (used.length >= plan.maxPerOccasion) {
        const occasion = findOccasion(relationshipId, occasionId);
        // Quote the PAID plan, not the free one we just refused — telling
        // someone their next gift costs ₹0.00 is worse than saying nothing.
        const [paidRow] = await db.select().from(schema.plans).where(eq(schema.plans.id, pricing.planId));
        throw badRequest(
          `You have already made your free ${occasion?.label ?? "gift"}. This one is ${formatInr(paidRow?.amountPaise ?? 0)}.`,
        );
      }
    }

    const content = (draft.content ?? {}) as Record<string, unknown>;
    if (typeof content.to !== "string" || !content.to.trim()) {
      throw badRequest("The gift needs a recipient name before it can be published");
    }

    const money = splitInclusiveGst(planRow.amountPaise);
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
        expiresAt: free && planRow.daysLive !== null ? new Date(now.getTime() + planRow.daysLive * 86_400_000) : null,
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

    const ref = orderRef();

    /* ---------------- free: nothing to charge, publish now ---------------- */
    if (free) {
      const [order] = await db
        .insert(schema.orders)
        .values({
          ref,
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

      await purgeGift(gift!.slug);
      await audit({ action: "gift.published", subject: gift!.slug, actor: "free-plan", detail: { planId } });
      log.info({ orderId: order!.id, planId, slug: gift!.slug }, "free gift published");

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
    const rzp = await createRazorpayOrder({
      amountPaise: money.totalPaise,
      receipt: ref,
      notes: { giftId: gift!.id, planId },
    });

    const [order] = await db
      .insert(schema.orders)
      .values({
        ref,
        giftId: gift!.id,
        userId: account.id,
        planId,
        amountPaise: money.totalPaise,
        basePaise: money.basePaise,
        gstPaise: money.gstPaise,
        razorpayOrderId: rzp.id,
      })
      .returning();

    log.info({ orderId: order!.id, ref, amountPaise: money.totalPaise, planId }, "order created");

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
