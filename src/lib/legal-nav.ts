/**
 * Client-safe. Deliberately separate from legal.ts, which reads the business
 * details out of the environment: importing that into a client component drags
 * env.ts into the browser bundle, where DATABASE_URL does not exist and the
 * validation throws — the whole page then dies with a client-side exception.
 * Anything the browser needs from the legal pages belongs here.
 */
export const LEGAL_NAV = [
  { slug: "about", title: "About us" },
  { slug: "contact", title: "Contact us" },
  { slug: "pricing", title: "Pricing" },
  { slug: "terms", title: "Terms" },
  { slug: "privacy", title: "Privacy" },
  { slug: "refunds", title: "Cancellation & refunds" },
  { slug: "delivery", title: "Delivery" },
] as const;
