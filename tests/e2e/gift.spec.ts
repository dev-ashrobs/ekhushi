import { expect, test, type APIRequestContext } from "@playwright/test";
import { signIn } from "./_signin";

/* A new account for every test: the free-gift allowance is per account,
   so a shared one would make these depend on their own order. */
test.beforeEach(async ({ request }) => {
  await signIn(request);
});

async function publishGift(
  request: APIRequestContext,
  occasion: { relationshipId: string; occasionId: string; content: Record<string, string> },
) {
  const draft = await (await request.post("/api/drafts", { data: occasion })).json();
  const order = await (await request.post("/api/orders", { data: { draftId: draft.id } })).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const paid = await (await request.get(`/api/orders/${order.orderId}`)).json();
  expect(paid.status).toBe("paid");
  return paid.slug as string;
}

test("a published gift serves the real template with the person's own words", async ({ request, page }) => {
  const slug = await publishGift(request, {
    relationshipId: "parents",
    occasionId: "mum",
    content: {
      to: "Mumma",
      from: "Riya",
      things: "She knows before I say a word.\nFood appears on bad days.",
    },
  });

  const res = await page.goto(`/g/${slug}`);
  expect(res?.status()).toBe(200);

  // the template's own stylesheet, served from the shared cacheable copy
  const html = (await res?.text()) ?? "";
  expect(html).toContain("/t/for-mum-garden/styles.css");
  expect(html).toContain("Mumma");
  expect(html).toContain("She knows before I say a word.");
  expect(html).not.toContain('src="config.js"');

  // and it actually runs: the template paints the name into the page
  await expect(page.locator("body")).toContainText("Mumma");
});

test("the gift page is cacheable and marked not to be indexed", async ({ request }) => {
  const slug = await publishGift(request, {
    relationshipId: "siblings",
    occasionId: "ebro",
    content: { to: "Bhaiya", from: "Ankit", moments: "The window incident." },
  });

  const res = await request.get(`/g/${slug}`);
  const cache = res.headers()["cache-control"] ?? "";
  // s-maxage is what puts the page on the CDN; the one-hour ceiling means a
  // missed purge heals within the hour instead of serving an expired gift.
  expect(cache).toContain("s-maxage=3600");
  expect(cache).toContain("stale-while-revalidate");
  expect(res.headers()["x-robots-tag"]).toContain("noindex");
});

test("serving a gift twice reads the database once", async ({ request }) => {
  const slug = await publishGift(request, {
    relationshipId: "surprise",
    occasionId: "direct",
    content: { to: "Neha", from: "Sam", notes: "Chai banate waqt do cup nikal liye." },
  });

  await request.get(`/g/${slug}`); // first view: renders, caches
  const before = (await (await request.get("/api/health")).json()).queries as number;

  for (let i = 0; i < 5; i++) await request.get(`/g/${slug}`);

  const after = (await (await request.get("/api/health")).json()).queries as number;
  // /api/health itself runs one query per call, so the only growth allowed is
  // the two health checks. Five gift views must add nothing.
  expect(after - before).toBeLessThanOrEqual(1);
});

test("a multi-page template links between its own pages under the gift's URL", async ({ request, page }) => {
  const slug = await publishGift(request, {
    relationshipId: "partner",
    occasionId: "her",
    content: { to: "Priya", from: "Kabir", memories: "The day we met.\nThe ordinary Tuesday." },
  });

  await page.goto(`/g/${slug}`);
  const href = await page.locator('a[href*="timeline.html"]').first().getAttribute("href");
  expect(href).toBe(`/g/${slug}/timeline.html`);

  const timeline = await page.goto(`/g/${slug}/timeline.html`);
  expect(timeline?.status()).toBe(200);
  // The timeline page shows the memories, not the name — assert what the
  // page is actually for rather than what the cover page says.
  await expect(page.locator("body")).toContainText("The day we met.");
  await expect(page.locator("body")).toContainText("The ordinary Tuesday.");
});

test("an unknown slug and an unknown page both give a plain 404", async ({ request }) => {
  expect((await request.get("/g/doesnotexist")).status()).toBe(404);
  const slug = await publishGift(request, {
    relationshipId: "parents",
    occasionId: "dad",
    content: { to: "Papa", from: "Ananya", powers: "Fixes anything." },
  });
  expect((await request.get(`/g/${slug}/nope.html`)).status()).toBe(404);
});

test("an unpaid gift is not reachable", async ({ request }) => {
  const draft = await (
    await request.post("/api/drafts", {
      data: { relationshipId: "parents", occasionId: "both", content: { to: "Ma Pa", from: "Ishan", promises: "One hug." } },
    })
  ).json();
  const order = await (await request.post("/api/orders", { data: { draftId: draft.id } })).json();
  const status = await (await request.get(`/api/orders/${order.orderId}`)).json();
  expect(status.status).toBe("created");
  expect(status.slug).toBeNull();
});

test("a gift page carries a hash-based CSP that still allows its own scripts", async ({ request, page }) => {
  const slug = await publishGift(request, {
    relationshipId: "parents",
    occasionId: "dad",
    content: { to: "Papa", from: "Ananya", powers: "Fixes anything by staring at it." },
  });

  const res = await request.get(`/g/${slug}`);
  const csp = res.headers()["content-security-policy"] ?? "";
  // hashes, not a nonce: this response is cached and shared between viewers
  expect(csp).toMatch(/script-src 'self' 'sha256-[^']+' 'sha256-[^']+'/);
  expect(csp).not.toContain("unsafe-inline'; script");
  expect(csp).toContain("object-src 'none'");

  // and the page must actually still work under it — no blocked scripts
  const violations: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /Content Security Policy/i.test(m.text())) violations.push(m.text());
  });
  await page.goto(`/g/${slug}`);
  await expect(page.locator("body")).toContainText("Papa");
  expect(violations, violations.join("\n")).toHaveLength(0);
});

test("every gift page offers a way to report it", async ({ request }) => {
  const slug = await publishGift(request, {
    relationshipId: "siblings",
    occasionId: "ysis",
    content: { to: "Anu", from: "Vik", moments: "She taught me how to answer relatives." },
  });
  const html = await (await request.get(`/g/${slug}`)).text();
  expect(html).toContain("Report this page");
  expect(html).toContain("/legal/contact");
});

test("the four-page design is not squeezed by what the server appends to it", async ({ page, request }) => {
  /* This design centres its card by making <body> a flex container. A gift
     page gets things APPENDED to the body when it is served — the "Report
     this page" line, and the voice control on gifts bought with one — and a
     flex body turns each of those into a second COLUMN beside the card.

     Live, that showed as a card squeezed to about three-quarters width with
     every heading wrapping early, and the report link in a band up the
     right-hand side. `.container` already centres itself with margin:auto
     and a max-width, so the flex was never needed.

     All four pages, because each is its own document. */
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: {
      relationshipId: "partner",
      occasionId: "her",
      content: { to: "Preeti", from: "Sumit", memories: "The day we met.\nThe trip we took." },
    },
  });
  const order = await (
    await request.post("/api/orders", { data: { draftId: (await d.json()).id, useFree: true } })
  ).json();
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  await page.setViewportSize({ width: 390, height: 844 });
  for (const sub of ["", "/timeline.html", "/wish.html", "/gift.html"]) {
    await page.goto(`/g/${slug}${sub}`);
    const m = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const c = document.querySelector("main.container") as HTMLElement | null;
      const r = c?.getBoundingClientRect();
      const report = [...document.querySelectorAll("div")].find(
        (el) => el.textContent?.trim() === "Report this page",
      );
      const rr = report?.getBoundingClientRect();
      return {
        vw,
        width: r ? Math.round(r.width) : 0,
        reportTop: rr ? Math.round(rr.top + window.scrollY) : null,
        cardBottom: r ? Math.round(r.bottom + window.scrollY) : 0,
        bodyDisplay: getComputedStyle(document.body).display,
      };
    });
    expect(m.bodyDisplay, `${sub || "/"} body is a flex container`).not.toBe("flex");
    expect(m.width, `${sub || "/"} the card is sharing its row`).toBeGreaterThan(m.vw - 40);
    expect(m.reportTop, `${sub || "/"} the report link is beside the card`).toBeGreaterThan(m.cardBottom - 5);
    // No horizontal scroll on a phone.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(m.vw);
  }
});

test("no gift page offers music we do not sell", async ({ page, request }) => {
  /* One design shipped with a "Play Music" button and an <audio> pointing at
     an MP3 on a stranger's Cloudinary account, set to autoplay — left over
     from whoever first wrote that template. Background music is not a thing
     this site sells, the file's licence could not be produced, and the gift
     tried to start playing it the moment it opened. */
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: {
      relationshipId: "partner",
      occasionId: "her",
      content: { to: "Preeti", from: "Sumit", memories: "One line." },
    },
  });
  const order = await (
    await request.post("/api/orders", { data: { draftId: (await d.json()).id, useFree: true } })
  ).json();
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  for (const sub of ["", "/timeline.html", "/wish.html", "/gift.html"]) {
    const html = await (await request.get(`/g/${slug}${sub}`)).text();
    expect(html, `${sub || "/"} has an audio element`).not.toMatch(/<audio\b/i);
    expect(html, `${sub || "/"} offers music`).not.toContain("Play Music");
    expect(html, `${sub || "/"} hotlinks a third-party media host`).not.toContain("res.cloudinary.com");
  }
  await page.goto(`/g/${slug}`);
  await expect(page.locator("#musicControls")).toHaveCount(0);
});

test("a pasted gift link arrives as a card that says it is safe to open", async ({ request }) => {
  /* The problem this solves is not decoration. A gift arrives as a bare URL
     on a domain the recipient has never heard of, followed by twenty-two
     random characters — which looks exactly like a phishing link, and people
     are right not to tap those. The preview card is the only chance to say
     otherwise before they decide. */
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: {
      relationshipId: "partner",
      occasionId: "her",
      content: { to: "Preeti", from: "Sumit", memories: "The day we met." },
    },
  });
  const order = await (
    await request.post("/api/orders", { data: { draftId: (await d.json()).id, useFree: true } })
  ).json();
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  const html = await (await request.get(`/g/${slug}`)).text();
  const meta = (key: string) =>
    new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)?.[1] ?? "";

  // It says what it is, and what to do with it.
  expect(meta("og:title")).toBe("Kisi ne tumhare liye website banayi hai");
  expect(meta("og:description")).toMatch(/click karo/i);
  expect(meta("og:site_name")).toContain("e");
  expect(meta("og:image")).toContain("/og.png");

  /* It gives nothing away. The card shows in the chat list where anyone can
     read it, and the chat app fetches this page to build it — so a name in
     here is a name on a stranger's lock screen and on Meta's servers. */
  for (const tag of ["og:title", "og:description", "og:image:alt", "twitter:title", "twitter:description"]) {
    expect(meta(tag), `${tag} leaks a name`).not.toContain("Preeti");
    expect(meta(tag), `${tag} leaks a name`).not.toContain("Sumit");
  }

  // The image has to be absolute: a chat app resolves it on its own servers.
  const img = meta("og:image");
  expect(img).toMatch(/^https?:\/\//);
  const res = await request.get(img);
  expect(res.status(), "the preview image does not load").toBe(200);
  expect(res.headers()["content-type"]).toContain("image");

  // Presentable when shared on purpose is not the same as listed in search.
  expect(html).toContain('name="robots" content="noindex,nofollow"');
});

test("a festival greeting gets its own card, naming who sent it", async ({ request }) => {
  /* The opposite call from the ordinary gift card, and deliberately so.
     A Dussehra greeting is a broadcast — there is no recipient to protect —
     and the sender's name is the point: a family group seeing "Happy
     Dussehra, Ayush ki or se" knows who it came from before anybody taps. */
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: {
      relationshipId: "festival",
      occasionId: "dussehra",
      content: { from: "Ayush", wishes: "Shubhkamnayein." },
    },
  });
  const order = await (
    await request.post("/api/orders", { data: { draftId: (await d.json()).id, useFree: true } })
  ).json();
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  const html = await (await request.get(`/g/${slug}`)).text();
  const meta = (key: string) =>
    new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)?.[1] ?? "";

  expect(meta("og:title")).toBe("Happy Dussehra, Ayush ki or se");
  expect(meta("twitter:title")).toBe("Happy Dussehra, Ayush ki or se");
  expect(meta("og:description")).toMatch(/click karo/i);

  // Its own picture, not the gift card.
  const img = meta("og:image");
  expect(img).toContain("/og-dussehra.png");
  expect(img).toMatch(/^https?:\/\//);
  const res = await request.get(img);
  expect(res.status(), "the festival card image does not load").toBe(200);
  expect(res.headers()["content-type"]).toContain("image");
});

test("an ordinary gift's card still names nobody", async ({ request }) => {
  /* The festival exception must not have leaked into the designs that ARE
     addressed to one person. Their card shows in a chat list, so a name on
     it is a surprise given away on a lock screen. */
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: {
      relationshipId: "partner",
      occasionId: "her",
      content: { to: "Preeti", from: "Sumit", memories: "The day we met." },
    },
  });
  const order = await (
    await request.post("/api/orders", { data: { draftId: (await d.json()).id, useFree: true } })
  ).json();
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  const html = await (await request.get(`/g/${slug}`)).text();
  const tags = html.match(/<meta (?:property|name)="(?:og|twitter):[^"]*" content="([^"]*)"/g) ?? [];
  expect(tags.length).toBeGreaterThan(5);
  for (const t of tags) {
    expect(t, "a name reached the card").not.toContain("Preeti");
    expect(t, "a name reached the card").not.toContain("Sumit");
  }
});
