import { giftPageResponse } from "@/lib/gift-response";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return giftPageResponse(req, slug);
}
