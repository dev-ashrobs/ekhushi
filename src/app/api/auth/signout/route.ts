import { NextResponse } from "next/server";
import { signOut } from "@/lib/auth";
import { apiError } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/guard";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await signOut();
    return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}
