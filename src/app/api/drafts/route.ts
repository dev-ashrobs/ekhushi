import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { getOrSetAnonId } from "@/lib/anon";
import { apiError, badRequest, tooMany } from "@/lib/errors";
import { findOccasion } from "@/lib/flow";
import { assertSameOrigin, readJson } from "@/lib/guard";
import { requestLogger } from "@/lib/log";
import { clientIp, consume, LIMITS } from "@/lib/ratelimit";

const Body = z.object({
  relationshipId: z.string().min(1),
  occasionId: z.string().min(1),
  content: z.record(z.unknown()).default({}),
});

/** Starts a draft. No login, no payment — this is the free part. */
export async function POST(req: Request) {
  const log = requestLogger("POST /api/drafts");
  try {
    assertSameOrigin(req);

    const parsed = Body.safeParse(await readJson(req));
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid body");

    const { relationshipId, occasionId, content } = parsed.data;
    const occasion = findOccasion(relationshipId, occasionId);
    if (!occasion) throw badRequest(`No occasion ${relationshipId}/${occasionId}`);

    const anon = await getOrSetAnonId();

    /* Two buckets, and the shape matters more than the numbers.

       Tight per browser, because that is the thing one person controls.
       Loose per IP, because an IP here is not a person: most of this site's
       customers are on Indian mobile networks, where carrier-grade NAT puts
       thousands of them behind one address. A single tight IP bucket — which
       is what this used to be, at twenty an hour — locks out an entire
       network after a few customers, and does it at the worst possible
       moment, when somebody has finished writing and is trying to publish.

       The cookie is forgeable, so the IP bucket stays as the backstop
       against somebody clearing it in a loop. It is just no longer the
       thing an honest customer runs into first. */
    for (const [key, rule] of [
      [`draft:anon:${anon}`, LIMITS.draftCreate],
      [`draft:ip:${clientIp(req)}`, LIMITS.draftCreateIp],
    ] as const) {
      const gate = await consume(key, rule.limit, rule.windowSec);
      if (!gate.ok) throw tooMany(gate.retryAfterSec);
    }
    const [row] = await db
      .insert(schema.drafts)
      .values({ anonId: anon, relationshipId, occasionId, templateKey: occasion.templateKey, content })
      .returning();

    log.info({ draftId: row!.id, templateKey: occasion.templateKey }, "draft created");
    return NextResponse.json({ id: row!.id, templateKey: occasion.templateKey }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}
