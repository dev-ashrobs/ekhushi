import { NextResponse, type NextRequest } from "next/server";

/**
 * Content-Security-Policy for the app's own pages.
 *
 * A nonce is minted per request and Next stamps it onto its own scripts, so
 * `script-src` needs no 'unsafe-inline': an injected <script> has no nonce and
 * simply does not run. That is the single most effective defence against
 * cross-site scripting, which is the realistic attack on a site that publishes
 * text other people wrote.
 *
 * Gift pages under /g/ are NOT handled here. They are cached and shared
 * between viewers, and a per-request nonce cannot appear in a cached response —
 * so they carry a hash-based policy generated with the page itself. See
 * src/lib/gift-response.ts.
 *
 * `style-src` keeps 'unsafe-inline' deliberately: React style props and a few
 * template style attributes need it, and injected CSS cannot steal a session
 * the way injected script can. Worth the honesty; not worth breaking the site.
 */
export function middleware(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";

  const csp = [
    `default-src 'self'`,
    // 'strict-dynamic' lets the nonced bootstrap load the app's own chunks.
    // It also means host allowlists in script-src are ignored — so a future
    // third-party script (Razorpay Checkout) must be added with next/script
    // and the nonce, not by listing its domain here.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,
    `font-src 'self' https://fonts.gstatic.com`,
    `img-src 'self' data: blob: https:`,
    `media-src 'self' https:`,
    `connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com`,
    `frame-src https://api.razorpay.com https://checkout.razorpay.com`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    `upgrade-insecure-requests`,
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    /*
     * The app's own pages only. Excluded on purpose:
     *   api      — JSON endpoints render no HTML
     *   g, t     — published gifts and their assets, cached and hash-policed
     *   p        — gift photographs; they ship their own locked-down headers
     *              and are cached forever, so a per-request nonce on them
     *              would be both meaningless and a cache key that never hits
     *   _next    — framework assets
     */
    {
      source: "/((?!api|g/|t/|p/|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
