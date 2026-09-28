import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { readAnonId } from "@/lib/anon";
import { apiError, assertUuid, badRequest, forbidden, notFound, tooMany } from "@/lib/errors";
import { assertSameOrigin, readJson } from "@/lib/guard";
import { requestLogger } from "@/lib/log";
import { clientIp, consume, LIMITS } from "@/lib/ratelimit";

const Body = z.object({
  content: z.record(z.unknown()),
  /** Last value the client saw. Guards against a stale tab overwriting a newer one. */
  updatedAt: z.string().datetime().optional(),
});

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    assertUuid(id, "draft");
    const [row] = await db.select().from(schema.drafts).where(eq(schema.drafts.id, id));
    if (!row) throw notFound("Draft not found");
    if (row.anonId !== (await readAnonId())) throw forbidden("Not your draft");
    return NextResponse.json(row);
  } catch (e) {
    return apiError(e);
  }
}

/**
 * Autosave. The client debounces to roughly one call every two seconds and
 * sends the whole document — at this volume a full upsert is cheaper to reason
 * about than a patch format, and it cannot half-apply.
 */
export async function PUT(req: Request, { params }: Ctx) {
  const log = requestLogger("PUT /api/drafts/[id]");
  try {
    const { id } = await params;
    assertUuid(id, "draft");
    assertSameOrigin(req);

    const gate = await consume(`save:${clientIp(req)}`, LIMITS.draftSave.limit, LIMITS.draftSave.windowSec);
    if (!gate.ok) throw tooMany(gate.retryAfterSec);

    const parsed = Body.safeParse(await readJson(req));
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid body");

    const [existing] = await db.select().from(schema.drafts).where(eq(schema.drafts.id, id));
    if (!existing) throw notFound("Draft not found");
    if (existing.anonId !== (await readAnonId())) throw forbidden("Not your draft");

    if (parsed.data.updatedAt && new Date(parsed.data.updatedAt) < existing.updatedAt) {
      log.warn({ draftId: id }, "stale autosave rejected");
      return NextResponse.json(
        { error: { code: "stale", message: "This draft changed somewhere else." }, current: existing },
        { status: 409 },
      );
    }

    const [row] = await db
      .update(schema.drafts)
      .set({ content: parsed.data.content, updatedAt: new Date() })
      .where(eq(schema.drafts.id, id))
      .returning();

    return NextResponse.json({ id: row!.id, updatedAt: row!.updatedAt });
  } catch (e) {
    return apiError(e);
  }
}
