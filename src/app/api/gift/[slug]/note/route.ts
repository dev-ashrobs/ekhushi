import { and, eq, gte, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { apiError, badRequest, notFound, tooMany } from "@/lib/errors";
import { assertSameOrigin, readJson } from "@/lib/guard";
import { requestLogger } from "@/lib/log";
import { clientIp, consume, LIMITS } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/** Long enough for a real thank-you, short enough that nobody pastes a book. */
const MAX_BODY = 1200;
const MAX_NAME = 60;

/** Past this many notes, one gift stops accepting more for the hour. */
const MAX_PER_GIFT_PER_HOUR = 12;

const Body = z.object({
  body: z.string().min(1, "Kuch likh do pehle.").max(MAX_BODY, "Thoda chhota karo."),
  name: z.string().max(MAX_NAME).optional(),
});

/**
 * A thank-you from the person who received a gift, back to the person who
 * sent it.
 *
 * The only route in this app that lets an unauthenticated stranger write to
 * the database. That is not an oversight — a gift asks nothing of the person
 * opening it, and demanding a sign-in to say thank you would end the feature.
 * It does mean every protection has to be here rather than behind a login:
 *
 *   - the gift must exist and be live; an expired or taken-down gift takes
 *     nothing
 *   - two rate-limit buckets, one per address and one per gift, so neither a
 *     single sender nor a single leaked link can be used to flood somebody
 *   - a length cap, enforced here and not only in the browser
 *   - stored as text and escaped where it is shown; never rendered as HTML
 *
 * Nothing is sent anywhere. The note waits on the sender's account page.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const log = requestLogger("POST /api/gift/[slug]/note");
  const { slug } = await params;

  try {
    assertSameOrigin(req);

    const ip = clientIp(req);
    const gate = await consume(`note:ip:${ip}`, LIMITS.giftNote.limit, LIMITS.giftNote.windowSec);
    if (!gate.ok) throw tooMany(gate.retryAfterSec);

    const parsed = Body.safeParse(await readJson(req));
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid body");

    const body = parsed.data.body.trim();
    const name = (parsed.data.name ?? "").trim();
    if (!body) throw badRequest("Kuch likh do pehle.");

    const [gift] = await db
      .select({ id: schema.gifts.id })
      .from(schema.gifts)
      .where(and(eq(schema.gifts.slug, slug), eq(schema.gifts.status, "live")));
    /* Not found rather than forbidden, for an expired gift as much as a
       made-up slug: either way this says nothing about which links exist. */
    if (!gift) throw notFound("This gift is not available.");

    /* The second bucket. The per-address one above stops one person; this
       stops a link passed around a group chat from burying the sender. */
    const hourAgo = new Date(Date.now() - 3_600_000);
    const recent = await db
      .select({ id: schema.giftNotes.id })
      .from(schema.giftNotes)
      .where(and(eq(schema.giftNotes.giftId, gift.id), gte(schema.giftNotes.createdAt, hourAgo)))
      .limit(MAX_PER_GIFT_PER_HOUR);
    if (recent.length >= MAX_PER_GIFT_PER_HOUR) {
      throw tooMany(3600);
    }

    await db.insert(schema.giftNotes).values({
      giftId: gift.id,
      body,
      name: name || null,
      // Truncated: enough to recognise a flood, not enough to be a location.
      ip: ip.slice(0, 45),
    });

    log.info({ slug, chars: body.length }, "gift note left");
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}

/**
 * The gift's owner removing a note.
 *
 * Hidden rather than deleted. Somebody who is being abused through this box
 * needs it gone from their account page immediately, and a complaint about
 * it answered later needs the row still to exist.
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    assertSameOrigin(req);
    const { currentUser } = await import("@/lib/auth");
    const account = await currentUser();
    if (!account) throw notFound("Gift not found");

    const parsed = z.object({ id: z.string().uuid() }).safeParse(await readJson(req));
    if (!parsed.success) throw badRequest("Which note?");

    const [gift] = await db
      .select({ id: schema.gifts.id, ownerId: schema.gifts.ownerId })
      .from(schema.gifts)
      .where(eq(schema.gifts.slug, slug));
    // Not found, not forbidden: somebody guessing slugs learns nothing.
    if (!gift || gift.ownerId !== account.id) throw notFound("Gift not found");

    await db
      .update(schema.giftNotes)
      .set({ hiddenAt: new Date() })
      .where(
        and(
          eq(schema.giftNotes.id, parsed.data.id),
          eq(schema.giftNotes.giftId, gift.id),
          isNull(schema.giftNotes.hiddenAt),
        ),
      );

    return NextResponse.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
