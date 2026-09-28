import { giftPageResponse } from "@/lib/gift-response";

/** Multi-page templates: /g/<slug>/timeline.html and friends. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; page: string }> }) {
  const { slug, page } = await params;
  return giftPageResponse(req, slug, page);
}
