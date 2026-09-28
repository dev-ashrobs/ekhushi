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

    const gate = await consume(`draft:${clientIp(req)}`, LIMITS.draftCreate.limit, LIMITS.draftCreate.windowSec);
    if (!gate.ok) throw tooMany(gate.retryAfterSec);

    const parsed = Body.safeParse(await readJson(req));
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid body");

    const { relationshipId, occasionId, content } = parsed.data;
    const occasion = findOccasion(relationshipId, occasionId);
    if (!occasion) throw badRequest(`No occasion ${relationshipId}/${occasionId}`);

    const anon = await getOrSetAnonId();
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
