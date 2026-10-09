import { and, eq, gt, or, isNull } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db, schema } from "@/db";
import { giftTag } from "./publish";
import { env } from "./env";
import { giftTitle } from "./gift-title";
import { photoIdFrom, photoUrl } from "./photo-store";
import { unlockCookieName, unlockTokenValid } from "./giftlock";
import { escapeHtml } from "@/templates/render";
import { buildConfig, renderGiftPage } from "@/templates/render";
import { templateSpec } from "@/templates/registry";
import { findOccasion } from "@/lib/flow";

/**
 * Reading a published gift is wrapped in the cache, keyed and tagged by slug.
 *
 * This is what makes the claim in the spec true: the database is read once per
 * gift, not once per view. `revalidateTag` on publish or edit is the only thing
 * that lets a view reach Postgres again.
 */
function loadGift(slug: string) {
  return unstable_cache(
    async () => {
      const [row] = await db
        .select()
        .from(schema.gifts)
        .where(
          and(
            eq(schema.gifts.slug, slug),
            eq(schema.gifts.status, "live"),
            or(isNull(schema.gifts.expiresAt), gt(schema.gifts.expiresAt, new Date())),
          ),
        );
      return row ?? null;
    },
    ["gift", slug],
    { tags: [giftTag(slug)], revalidate: 3600 },
  )();
}

const NOT_FOUND = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Link not found</title>
<style>body{font:16px/1.6 system-ui,sans-serif;background:#FFF6F2;color:#2A1633;display:grid;
place-content:center;min-height:100vh;margin:0;padding:24px;text-align:center}
h1{font-size:1.4rem;margin:0 0 8px}p{color:#6E5A73;margin:0;max-width:34ch}</style></head>
<body><h1>This link isn't live</h1><p>It may have expired, or it was never published.
If someone sent it to you today, ask them to check it.</p></body></html>`;

/** Reads one cookie straight off the request, so an unprotected gift never
 * touches a dynamic API and stays fully cacheable. */
function cookieValue(req: Request, name: string): string | undefined {
  const raw = req.headers.get("cookie");
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === name) return decodeURIComponent(part.slice(eq + 1).trim());
  }
  return undefined;
}

function lockPage(slug: string, wrong: boolean): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>This gift is locked</title>
<style>body{font:16px/1.6 system-ui,sans-serif;background:#FFF6F2;color:#2A1633;display:grid;
place-content:center;min-height:100vh;margin:0;padding:24px}form{max-width:22rem;text-align:center}
h1{font-size:1.3rem;margin:0 0 6px}p{color:#6E5A73;margin:0 0 18px}
input{width:100%;font:inherit;padding:13px;border:1.5px solid #957D96;border-radius:12px;
min-height:50px;margin-bottom:12px}button{width:100%;font:inherit;font-weight:700;
background:#C2185B;color:#fff;border:0;border-radius:14px;padding:14px;min-height:52px;cursor:pointer}
.e{color:#8C1D18;font-weight:600;margin:0 0 12px}</style></head><body>
<form method="post" action="/api/gift/${escapeHtml(slug)}/unlock">
<h1>This one's locked</h1>
<p>Whoever sent it will have the password.</p>
${wrong ? '<p class="e">That password didn\'t work. Try again.</p>' : ""}
<label for="p" style="position:absolute;left:-9999px">Password</label>
<input id="p" name="password" type="password" autocomplete="off" autofocus required>
<button type="submit">Open it</button>
</form></body></html>`;
}

/**
 * s-maxage is what a CDN reads: it keeps the rendered page at the edge so the
 * origin is not touched per view. The one-hour ceiling is deliberate — if a
 * purge is ever missed, an expired gift stops being served within the hour
 * instead of forever.
 */
const LIVE_HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
  "x-robots-tag": "noindex, nofollow",
};

/**
 * Hash-based, not nonce-based.
 *
 * This response is cached and handed to many people, so a per-request nonce
 * would be wrong the moment it was reused. The hashes are computed from the
 * two scripts actually injected and travel with the page in the same cache
 * entry, so a strict `script-src` holds without any 'unsafe-inline'.
 */
function cspFor(scriptHashes: string[]): string {
  return [
    `default-src 'self'`,
    `script-src 'self' ${scriptHashes.join(" ")}`,
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,
    `font-src 'self' https://fonts.gstatic.com`,
    `img-src 'self' data: blob: https:`,
    `media-src 'self' https:`,
    `connect-src 'self'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
  ].join("; ");
}

export async function giftPageResponse(req: Request, slug: string, page?: string): Promise<Response> {
  const gift = await loadGift(slug);
  if (!gift) {
    return new Response(NOT_FOUND, {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    });
  }

  const spec = templateSpec(gift.templateKey);
  if (!spec) return new Response(NOT_FOUND, { status: 404, headers: { "content-type": "text/html" } });

  const wanted = page ?? spec.pages[0]!;
  if (!spec.pages.includes(wanted)) {
    return new Response(NOT_FOUND, {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    });
  }

  /* A locked gift can never be served from a shared cache: the edge has no
     idea who is asking. So it is answered by the origin every time, marked
     private and no-store. That is the cost of the feature, paid only by the
     gifts that use it. */
  if (gift.passwordHash) {
    const ok = unlockTokenValid(slug, gift.passwordHash, cookieValue(req, unlockCookieName(slug)));
    if (!ok) {
      const wrong = new URL(req.url).searchParams.get("bad") === "1";
      return new Response(lockPage(slug, wrong), {
        status: 401,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "private, no-store",
          "x-robots-tag": "noindex, nofollow",
          "content-security-policy":
            "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
        },
      });
    }
  }

  const content = (gift.content ?? {}) as Record<string, unknown>;
  const occasion = findOccasion(gift.relationshipId, gift.occasionId);
  const photoId = photoIdFrom(content);
  const config = await buildConfig(gift.templateKey, content, {
    overrides: occasion?.configOverrides,
    photoSrc: photoId ? photoUrl(photoId) : null,
  });
  const rendered = await renderGiftPage({
    templateKey: gift.templateKey,
    page: wanted,
    slug,
    config,
    title: giftTitle(gift.templateKey, gift.relationshipId, gift.occasionId, content),
    reportHref: "/legal/contact",
    /* The link-preview card.
       `url` is the first page of the gift — the one people paste — so every
       page claims it as the canonical one.

       A festival greeting carries its own headline, which includes the
       sender ("Happy Dussehra, Ayush ki or se"), and its own image. An
       ordinary gift passes neither: it gets the fixed gift card, which
       names nobody, because its card would otherwise print the recipient's
       name on a lock screen. See sharePreview() in render.ts. */
    share: {
      url: new URL(`/g/${slug}`, env.NEXT_PUBLIC_SITE_URL).toString(),
      title: occasion?.shareTitle
        ? giftTitle(gift.templateKey, gift.relationshipId, gift.occasionId, content)
        : undefined,
      image: occasion?.shareImage,
    },
  });

  const headers: Record<string, string> = {
    ...LIVE_HEADERS,
    "content-security-policy": cspFor(rendered.scriptHashes),
  };
  if (gift.passwordHash) headers["cache-control"] = "private, no-store";

  return new Response(rendered.html, { headers });
}
