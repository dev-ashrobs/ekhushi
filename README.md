# e खुशी

A live web app for the gifting platform: someone builds a personal microsite, pays for how long it
stays online, and gets a link to send. Ten templates, Razorpay checkout, and the seven policy pages
Razorpay activation requires.

Next.js 15 (App Router) · TypeScript · Postgres via Drizzle · no CSS framework.

---

## Run it

You need Node 20.9+ and Docker (or any Postgres).

```bash
cp .env.example .env.local     # defaults work as-is for local development
docker compose up -d db        # or point DATABASE_URL at your own Postgres
npm install
npm run db:migrate
npm run db:seed                # writes the three plans — the app needs these
npm run dev                    # http://localhost:3000
```

That is the whole setup. `PAYMENTS_MODE=mock` is the default, so the full flow — including
payment, publishing and the receipt — works with no Razorpay keys and no internet.

**Verify it works:**

```bash
npm run test        # 35 unit tests
npm run test:e2e    # 18 browser tests, builds and starts its own server
curl localhost:3000/api/health
```

---

## Free and paid plans

`src/lib/plans.ts` is the catalogue and the only source of a price. Add or change a plan there and
deploy — the build syncs it into the `plans` table; the checkout screen, the bill, the pricing page
and the invoice all follow.

- `amountPaise: 0` makes a plan free. No Razorpay order is created, the gift publishes in the same
  request, and **no invoice number is allocated** — a zero-rupee supply is not an invoiceable sale,
  and padding the series with them would break its continuity.
- `maxPerAccount` caps how often one person may use a plan. That is what makes "first one free,
  then you pay" work. A person is currently an anonymous cookie, so it is a speed bump, not a wall;
  it becomes real when accounts land, with no change to the catalogue.
- `allowsPassword: true` offers the gift lock on that plan.

Free plans work even when `PAYMENTS_MODE` is not `live` — so you can launch with a free tier while
Razorpay activation is still pending.

## Never-expiring gifts, and the downloadable copy

`daysLive: null` on a plan means the gift never expires (the read path already
treated a null `expires_at` as "no expiry"; now a plan can create one). `publish.ts` no longer
silently defaults a missing plan to a year — that would quietly give away or cut short whatever
was actually paid for. It throws instead.

`allowsArchive: true` offers `GET /api/gift/<slug>/archive`: a zip containing every page of the
gift with assets and links rewritten to neighbouring files, the template's own CSS and JS, and a
plain-language note. **Open `index.html` from a hard disk, with no server and no internet, and it
works** — verified by a test that loads it in an offline browser.

That endpoint is what makes a long promise honest. Hosting something "permanently" is a commitment
about your company's lifetime; a copy the customer holds does not depend on your company existing.
The zip writer is `src/lib/zip.ts` — sixty lines, no dependency, store-only, since a gift is a few
small text files.

## Gift passwords

Optional, per gift, on plans that allow it. The password is hashed with scrypt and stored on the
gift row; it is never written into the draft and never stored in plain text. The unlock cookie is
an HMAC over the slug and that hash, so it is useless on another gift and dies when the password
changes. Needs `APP_SECRET` (16+ chars) — without it the feature stays switched off.

A locked gift **cannot be served from a shared cache** — the edge does not know who is asking — so
those responses are `private, no-store` and hit the origin every time. That cost is paid only by
the gifts that use it.

## Security

Headers on every page: a nonce-based **Content-Security-Policy** (middleware), HSTS,
`X-Content-Type-Options`, `X-Frame-Options: DENY`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`.

**Gift pages use hashes, not a nonce.** They are cached and shared between viewers, and a
per-request nonce is wrong the moment the response is reused. `renderGiftPage` returns the SHA-256
of the two scripts it injects and the header is built from them, so a strict `script-src` holds
with no `'unsafe-inline'`. `style-src` keeps `'unsafe-inline'` deliberately — React style props and
a few template style attributes need it, and injected CSS cannot steal a session the way script can.

Other guards: `assertSameOrigin` on every state-changing endpoint (second lock behind SameSite
cookies; the Razorpay webhook is exempt and authenticated by signature instead), `readJson` with a
128 KB ceiling, and the rate limiter below.

**Takedown is a script, not a web page** (`npm run takedown -- <slug> --reason "…"`). An admin
panel is a login, a session, a permissions model and a permanent target; a command run against the
database is none of those. The only admin endpoint is `/api/admin/purge`, guarded by `CRON_SECRET`,
and all it can do is forget a cached page.

`audit_log` is append-only and records every publish, takedown and restore. Nothing in the app
updates or deletes a row in it.

Dependencies: CI blocks on a **critical** advisory and reports **high** ones without blocking.
As of Sep 2026 one high (postcss, via Next) needs a breaking major to clear and is reachable only
through our own build-time CSS, never user input. Dependabot opens the PR when a real fix lands.

## Rate limiting

`src/lib/ratelimit.ts`, counters in Postgres because serverless instances share nothing else.
Applied to draft creation, draft saves, order creation and password attempts. Limits are read from
the environment (`RL_DRAFT_CREATE`, `RL_DRAFT_SAVE`, `RL_ORDER_CREATE`, `RL_UNLOCK`) so you can
loosen one from evidence without a code change. **It fails open**: a limiter that takes the site
down when the database hiccups is worse than the abuse it prevents.

## GST

`NEXT_PUBLIC_GST_RATE` controls it. Set it to `0` until the business is registered under GST — a
business that is not registered **must not collect GST**. At `0` the tax line disappears from the
bill, the pricing table and the invoice, the GSTIN is removed from the policy pages, and the
wording changes to say plainly that no GST is charged. Set it to `0.18` the day registration comes
through. Ask your CA which applies to you; this is a tax position, not a display preference.

## Payments have three states

`PAYMENTS_MODE` plus one guard:

| State | Set | What a visitor sees |
|---|---|---|
| Closed | `PAYMENTS_MODE=mock` in production | Plans and prices, then "Publishing opens soon". Orders are refused by the API. This is the safe state to launch a public site in while Razorpay activation is pending. |
| Test | `PAYMENTS_MODE=mock` + `ALLOW_MOCK_SETTLE=1` | The full paid flow with no gateway and no money. **Never leave this on a public site** — it hands out gifts for free. |
| Live | `PAYMENTS_MODE=live` + the three Razorpay keys | Real payments. |

Mock settlement is refused in production unless `ALLOW_MOCK_SETTLE=1` is set on purpose, so the
default for a deployed site is Closed rather than free-for-all.

The home page is `force-dynamic` so these are read per request — flipping the variable on your host
takes effect without a redeploy.

## Before you can take real money

`/api/health` tells you what is still missing:

```json
{ "activationReady": false, "unfilledBusinessFields": ["entity", "address", "gstin", ...] }
```

Those are the business details Razorpay checks against your registered entity. They live in
`.env.local` (`BIZ_*`), render on the policy pages, and appear highlighted in yellow until filled.
Shipping with placeholders is the most common reason activation is refused.

Then set `PAYMENTS_MODE=live` with all three Razorpay keys. The app refuses to start in live mode
with any of them missing, rather than half-working.

**The policy text is a draft, not legal advice.** A lawyer and a CA should read
`src/lib/legal.ts` before you go live — particularly the GST treatment, the SAC code and the
jurisdiction clause.

---

## How it is put together

```
Creator ──► /api/drafts ──► Postgres          (free; no login; autosaved)
        ──► /api/orders ──► Razorpay order    (price read from the plans table)
Razorpay ──► /api/webhooks/razorpay ──► publishes the gift, purges its cache
Recipient ─► /g/<slug> ──► CDN edge ──► (once per gift) ──► Postgres
```

The read path is the whole design. A published gift is immutable until its owner edits it, so it is
rendered once and served from cache until something specific changes it. `tests/e2e/gift.spec.ts`
asserts that five views of a gift add zero database queries.

### The templates are not React

`templates/` holds the ten microsites exactly as they were designed: their own HTML, CSS and JS,
each reading one global config object. Serving a gift means reading that template's HTML, swapping
`<script src="config.js">` for this gift's own config, and pointing the assets at `/t/<dir>/`.

Nothing was re-implemented, so the audited contrast work and the behaviour they were tested with
survive intact. **Adding an eleventh template is a folder plus one entry in
`src/templates/registry.ts`** — no UI work.

`scripts/sync-templates.ts` copies their CSS and JS into `public/t/` before `dev` and `build`
(HTML and `config.js` stay behind: the HTML is composed per gift, and `config.js` holds the demo
content each gift replaces). `public/t/` is generated — don't edit or commit it.

### The three lists that must agree

`src/lib/flow.ts` (what the form collects) · `src/templates/registry.ts` (how it maps into a
template) · `src/lib/palettes.ts` (the swatches). `tests/unit/templates.test.ts` fails if they
drift apart, which is the kind of thing nothing else notices.

---

## Money

- **Amounts are integers of paise.** `29900`, never `299.00`. Rupee floats produce bills that do not
  sum to their own total.
- **The price comes from the `plans` table.** `POST /api/orders` takes a `plan_id` and nothing else.
  An endpoint that accepts an amount from the browser gets charged ₹1 for the ₹799 plan.
- **GST is derived from the advertised price** — base is `total ÷ 1.18` and the tax line is the
  remainder, never a second rounding.
- **Invoice numbers are a gap-free series per financial year**, allocated by an atomic upsert inside
  the transaction that marks the order paid.

### Razorpay signs two different things with two different secrets

| | Signed value | Key | Used for |
|---|---|---|---|
| Checkout handler | `order_id\|payment_id` | `RAZORPAY_KEY_SECRET` | moving the interface along |
| Webhook | the **raw request body** | `RAZORPAY_WEBHOOK_SECRET` | deciding a gift goes live |

Only the webhook publishes. The browser polls `GET /api/orders/:id` and never writes "paid". The
webhook handler reads `await req.text()`, not `req.json()` — parsing and re-serialising changes key
order and the signature stops matching. `tests/unit/razorpay.test.ts` pins that.

Deliveries are deduplicated on `x-razorpay-event-id` (the primary key of `payment_events`), and
transitions are monotonic, so a late or repeated event cannot produce a second invoice.

---

## Debugging

| Want to | Do |
|---|---|
| Break on a server-side line | F5 in VS Code → **Next: server-side**, or `npm run dev:debug` and attach to `:9229` |
| Break in the builder UI | VS Code → **Next: client-side**, or the **Next: full stack** compound |
| See what the server is doing | logs are pretty-printed in dev, JSON in production, with `rid` per request |
| Check a deployment is usable | `GET /api/health` — database, latency, query count, unfilled business fields |
| Settle a payment by hand | `npm run webhook:replay -- <razorpay_order_id>` |
| Prove the handler is idempotent | `npm run webhook:replay -- <id> --times 3` — one paid order, one invoice |
| Inspect the database | `npm run db:studio` |
| Start over locally | `npm run db:reset && npm run db:migrate && npm run db:seed` |
| Run the retention jobs | `npm run jobs` (or `npm run jobs -- expireGifts`) |

`npm run check` = typecheck + unit tests + build. That is what CI runs before the browser tests.

**Deploys need no terminal.** `npm run build` runs `scripts/deploy-db.ts` first, which applies
migrations and upserts the plans. It skips itself when there is no `DATABASE_URL`, so builds without
a database still succeed. Set `SKIP_DB_DEPLOY=1` to turn it off.

---

## Jobs

The published policies are, read literally, a job schedule. `src/lib/jobs.ts` implements them and
`/api/cron` runs them all (guarded by `CRON_SECRET`; `vercel.json` schedules it daily at 03:00 UTC).

Daily, not hourly, on purpose: Vercel's free plan refuses any cron that would run more than once a
day and **fails the deployment** with that expression in place. On Pro, change the schedule to
`17 * * * *`. Expiry still takes effect within the hour either way — the gift route re-reads the
database when its one-hour cache lapses and stops serving an expired gift; the job only flips the
status and purges.

| Job | Comes from |
|---|---|
| `expireGifts` | Pricing: "stops being reachable on the last day" |
| `deleteStaleDrafts` | Privacy: drafts deleted after 90 days of inactivity |
| `purgeExpiredContent` | Privacy: content deleted 30 days after expiry |
| `reconcileStaleOrders` | Webhooks do get missed — this is what stops a paying customer being ignored |

`reconcileStaleOrders` currently reports the count and leaves a marked TODO for the Razorpay lookup.
Wire that before launch; it is the last gap on the money path.

---

## Deploying

The app is a standard Next.js app — Vercel, Cloudflare, or the included `Dockerfile`.

Whatever you choose:

1. **`DATABASE_URL` must point at a pooled endpoint** (PgBouncer, or your provider's pooler).
   Serverless functions each open their own connection and Postgres runs out of those long before it
   runs out of CPU. This is the first thing that breaks, on day one, at almost no traffic.
2. **Put a CDN in front.** The gift route already sends
   `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`. The one-hour ceiling is
   deliberate: if a purge is ever missed, an expired gift stops being served within the hour instead
   of forever.
3. **Add the CDN purge call** in `purgeGift()` in `src/lib/publish.ts`. `revalidateTag` already
   clears the origin's cache; there is one marked place to add the edge purge.
4. Point your domain at it and set `NEXT_PUBLIC_SITE_URL` to `https://yourdomain` — the gift links
   and the cookie `Secure` flag are both derived from it.
5. Set `CRON_SECRET` and confirm the hourly job runs.

### Known gaps, deliberately

- **No accounts yet.** Work is tied to an anonymous cookie; there is no login, no "my gifts", and no
  claiming of drafts. Nobody registers to give a gift — build that once people have gifts worth
  coming back to. Schema (`users`, `sessions`) is already there.
- **No uploads.** `assets` exists; presigned direct-to-storage uploads and image processing are the
  next phase, and they are what will carry the bandwidth bill.
- **Invoice PDF** is a number, not yet a document. Razorpay also wants a sample invoice uploaded to
  the dashboard.
- **Fonts load from Google at runtime.** `next/font/google` downloads faces during `next build`,
  which makes every build depend on Google being reachable — it fails behind a restricted network.
  The better end state is `next/font/local` with the `.woff2` files committed; `globals.css`
  already reads `--font-display` and `--font-body`, so that swap touches only `layout.tsx`.

---

## Layout

```
templates/          the ten microsites, source of truth, not React
src/templates/      registry (key -> folder, global, field mapping) and the renderer
src/lib/            flow · plans · money · razorpay · legal · jobs · env · log
src/db/             drizzle schema and the pooled connection
src/app/            builder UI, /g/[slug] gift route, /legal/[doc], /api/*
drizzle/            generated SQL migrations — commit these
scripts/            migrate · seed · reset · sync-templates · replay-webhook · jobs
tests/unit/         46 tests, no database needed
tests/e2e/          32 browser tests against a real build
```

## Tested

**78 tests, all passing.** The ones worth knowing about:

- the bill sums exactly across 20,000 amounts, at every GST rate including zero
- the pricing page cannot claim GST that is not being charged
- gift slugs carry 128 bits of entropy and do not repeat across 20,000 draws
- a webhook verified after `JSON.parse` fails — the re-serialisation trap, pinned
- all ten templates render, keep the person's lines, and keep the template's own flourishes
- a gift config full of `</script>` cannot escape the tag it lives in
- the price is taken from the server when the browser sends its own amount
- the same webhook three times → one paid order, one invoice
- invoice numbers run unbroken
- five views of a gift add zero database queries
- all seven policy pages contain their text with JavaScript disabled
- a free plan publishes with no payment, no Razorpay call and no invoice number
- the free plan is one per person, and a paid plan is still available to them
- a locked gift leaks none of its content on the lock screen, and is never cacheable
- an unlock cookie minted for one gift does not open another
- password guessing is rate limited, and the brake applies to the right password too
- app pages carry a nonce CSP; gift pages carry a hash CSP and still run with zero violations
- a cross-site POST is refused, and an oversized draft is refused rather than stored
- the downloadable copy is a valid zip, contains every page, omits the demo config, and opens offline
- the archive is refused on plans that do not include it

Four real bugs came out of writing them, all fixed: a `Secure` cookie set over plain HTTP by
`next start` (so the session silently did not exist), `env.ts` reaching the browser through a client
import and killing the page, a debounced autosave that had not landed when checkout created the
order, and losing your place in checkout when you opened a policy page.
