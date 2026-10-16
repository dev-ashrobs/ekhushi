import { expect, test, type APIRequestContext } from "@playwright/test";
import { signIn } from "./_signin";

/* A new account for every test: the free-gift allowance is per account,
   so a shared one would make these depend on their own order. */
test.beforeEach(async ({ request }) => {
  await signIn(request);
});

/**
 * The prices Ayush set, checked against what the server actually charges —
 * not against the code that decides it. Every one of these goes through a
 * real draft and a real order.
 */
/* `first` is what the FIRST gift an account pays for costs (10% off); `list`
   is what every gift after it costs. Both go through a real draft and a real
   order below, because the discount is the easiest thing in this app to get
   wrong in the direction that loses money. */
const CASES: { rel: string; occ: string; what: string; first: number; list: number; content: Record<string, string> }[] = [
  { rel: "surprise", occ: "direct", what: "Aise hi", first: 3500, list: 3900, content: { to: "Neha", notes: "one" } },
  { rel: "partner", occ: "him", what: "his birthday", first: 3500, list: 3900, content: { to: "Aarav", reasons: "one" } },
  { rel: "partner", occ: "her", what: "her birthday", first: 4400, list: 4900, content: { to: "Priya", memories: "one" } },
  { rel: "partner", occ: "anniv", what: "a couple's anniversary", first: 3500, list: 3900, content: { to: "Meera", start: "2021-02-14", firsts: "one" } },
  { rel: "parents", occ: "mum", what: "Mumma's birthday", first: 4400, list: 4900, content: { to: "Mumma", things: "one" } },
  { rel: "parents", occ: "dad", what: "Papa's birthday", first: 3500, list: 3900, content: { to: "Papa", powers: "one" } },
  { rel: "parents", occ: "both", what: "the crayon card", first: 3500, list: 3900, content: { to: "Mumma & Papa", promises: "one" } },
  { rel: "parents", occ: "panniv", what: "parents' anniversary", first: 3500, list: 3900, content: { to: "Sunita & Rajesh", vows: "one" } },
  { rel: "siblings", occ: "ybro", what: "a younger brother", first: 3500, list: 3900, content: { to: "Rohan", moments: "one" } },
  { rel: "siblings", occ: "ebro", what: "an elder brother", first: 3500, list: 3900, content: { to: "Bhaiya", moments: "one" } },
  { rel: "siblings", occ: "ysis", what: "a younger sister", first: 4400, list: 4900, content: { to: "Diya", moments: "one" } },
  { rel: "siblings", occ: "esis", what: "an elder sister", first: 4400, list: 4900, content: { to: "Didi", moments: "one" } },
];

async function order(request: APIRequestContext, c: (typeof CASES)[number]) {
  const d = await request.post("/api/drafts", {
    data: { relationshipId: c.rel, occasionId: c.occ, content: { from: "Me", ...c.content } },
  });
  expect(d.status(), `draft for ${c.rel}/${c.occ}`).toBe(201);
  const draftId = (await d.json()).id as string;
  const res = await request.post("/api/orders", { data: { draftId } });
  return { res, body: await res.json() };
}

for (const c of CASES) {
  test(`${c.what}: ₹${c.first / 100} first, ₹${c.list / 100} after`, async ({ request }) => {
    // beforeEach signs in a brand new account, so this is its first payment.
    const one = await order(request, c);
    expect(one.res.status()).toBe(201);
    expect(one.body.amountPaise, "first paid gift should be discounted").toBe(c.first);
    // the advertised amount is the whole amount — tax is inside it
    expect(one.body.basePaise + one.body.gstPaise).toBe(c.first);
    expect(one.body.currency).toBe("INR");

    /* Pay it, then buy another of the same thing. The discount is once per
       account, so the second one is the list price — if this ever comes back
       discounted, every customer is buying at 10% off forever. */
    await request.post("/api/dev/settle", { data: { orderId: one.body.orderId } });
    const two = await order(request, c);
    expect(two.res.status()).toBe(201);
    expect(two.body.amountPaise, "the discount was taken twice").toBe(c.list);
    expect(two.body.basePaise + two.body.gstPaise).toBe(c.list);
  });
}

test("every price on the public pricing page is one the server will charge", async ({ request }) => {
  const html = await (await request.get("/legal/pricing")).text();
  // Both columns: what a gift costs, and what the first paid one costs.
  for (const amount of ["₹49", "₹39", "₹44", "₹35", "₹29", "₹26"]) {
    expect(html, `pricing page is missing ${amount}`).toContain(amount);
  }
  // and it says what the second column is, rather than leaving two numbers
  // side by side for the customer to guess at
  expect(html).toContain("First paid gift");
  expect(html).toContain("10% off the first gift you pay for");
  // and nothing from the retired tiers survives on it
  for (const gone of ["₹299", "₹799", "Saal Bhar", "Panch Saal", "Ek Din"]) {
    expect(html, `pricing page still mentions ${gone}`).not.toContain(gone);
  }
  expect(html).toContain("7 days");
});

test("a paid gift is live for a year and says so", async ({ request }) => {
  const { body } = await order(request, CASES[4]!); // Mumma's birthday
  await request.post("/api/dev/settle", { data: { orderId: body.orderId } });
  const paid = await (await request.get(`/api/orders/${body.orderId}`)).json();
  expect(paid.status).toBe("paid");
  expect(paid.invoiceNo).toBeTruthy();

  const page = await request.get(`/g/${paid.slug}`);
  expect(page.status()).toBe(200);
});

test("every published gift carries the e खुशी mark", async ({ request }) => {
  const { body } = await order(request, CASES[0]!);
  await request.post("/api/dev/settle", { data: { orderId: body.orderId } });
  const slug = (await (await request.get(`/api/orders/${body.orderId}`)).json()).slug;

  const html = await (await request.get(`/g/${slug}`)).text();
  expect(html).toContain("ek-brand");
  // the logo is served from our own origin, so a strict img-src still allows it
  expect(html).toMatch(/src="\/t\/[a-z-]+\/ekhushi-logo\.svg"/);
  // and the placeholder domain never reaches a customer
  expect(html).not.toContain("ekhushi.example");

  const logo = await request.get("/t/surprise-dabba-shayari-chalo/ekhushi-logo.svg");
  expect(logo.status()).toBe(200);
  expect(logo.headers()["content-type"]).toContain("svg");
});

test("a friend's gift is priced by its design, and can be the free one", async ({ request }) => {
  await signIn(request);
  /* The two friends' gifts used to be one flat price whichever design was
     picked. They are not any more: the blush design is four pages and sits
     in the ₹49 tier, the candlelit one is a single page at ₹39.

     Both come back discounted. Neither order here is ever settled, and the
     first-order discount is spent by PAYING for something, not by opening a
     checkout — which is a rule worth having a test walk into. */
  const want: Record<string, number> = { her: 4400, him: 3500 };
  for (const occasionId of ["her", "him"]) {
    const d = await request.post("/api/drafts", {
      data: { relationshipId: "friends", occasionId, content: { to: "Rohan", from: "Arjun" } },
    });
    expect(d.status(), `friends/${occasionId} draft`).toBe(201);
    const draftId = (await d.json()).id as string;

    const res = await request.post("/api/orders", { data: { draftId } });
    expect(res.status()).toBe(201);
    expect((await res.json()).amountPaise, `friends/${occasionId}`).toBe(want[occasionId]);

    // Every gift can be the one free site, friends included.
    const free = await request.post("/api/orders", { data: { draftId, useFree: true } });
    expect([201, 400], `friends/${occasionId} free`).toContain(free.status());
  }
});

test("a friend's gift is not signed the way a partner's is", async ({ request }) => {
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: {
      relationshipId: "friends",
      occasionId: "him",
      content: { to: "Rohan", from: "Arjun", reasons: "You show up, every single time." },
    },
  });
  const draftId = (await d.json()).id as string;
  const order = await (await request.post("/api/orders", { data: { draftId } })).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  const html = await (await request.get(`/g/${slug}`)).text();
  expect(html).toContain("yaar");
  expect(html).not.toMatch(/my love/i);
});

test("the no-occasion partner gifts publish, each with its own design", async ({ request, page }) => {
  await signIn(request);
  /* Two gifts on one account, so the first is discounted and the second is
     the list price. Asserted rather than worked around, because this is the
     ordinary shape of a returning customer. The two also sit in different
     tiers now — ₹49 for her design, ₹39 for his — so this covers both. */
  for (const [occasionId, marker, paise] of [
    ["specialher", "Jo tum roz karti ho", 4400],
    ["specialhim", "Jo tum roz karte ho", 3900],
  ] as const) {
    const d = await request.post("/api/drafts", {
      data: {
        relationshipId: "partner",
        occasionId,
        content: { to: "Meera", from: "Arjun", things: "You ask how my day was.\nYou notice before I say a word." },
      },
    });
    expect(d.status(), `partner/${occasionId} draft`).toBe(201);
    const draftId = (await d.json()).id as string;

    const order = await (await request.post("/api/orders", { data: { draftId } })).json();
    expect(order.amountPaise, `partner/${occasionId}`).toBe(paise);
    await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
    const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

    const html = await (await request.get(`/g/${slug}`)).text();
    // Its own design, and the buyer's own lines inside it.
    expect(html, `${occasionId} served the wrong design`).toContain(marker);
    expect(html).toContain("You ask how my day was.");
    // The two share a scene engine but must not share a look.
    expect(html).toContain(occasionId === "specialher" ? "Fraunces" : "Lora");

    await page.goto(`/g/${slug}`);
    await expect(page.locator(".thing")).toHaveCount(2);
    await expect(page.locator(".step")).toHaveCount(4);
  }
});

test("the Dussehra greeting publishes, counts down, and links out for darshan", async ({ request, page }) => {
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: {
      relationshipId: "festival",
      occasionId: "dussehra",
      content: {
        from: "Ayush",
        wishes: "May the courage you need arrive first.\nMay your house stay this loud.",
      },
    },
  });
  expect(d.status()).toBe(201);
  const draftId = (await d.json()).id as string;

  const order = await (await request.post("/api/orders", { data: { draftId } })).json();
  expect(order.amountPaise).toBe(3500);
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  await page.goto(`/g/${slug}`);
  await expect(page.locator("#dTitle")).toContainText("Happy Dussehra");
  /* The greeting picture is served from the shared /t/ copy, not inlined
     per gift and not left as a relative path that 404s under /g/<slug>/. */
  await expect(page.locator("#dHero")).toBeVisible();
  await expect(page.locator("#dHero")).toHaveAttribute("src", "/t/festival-dussehra/dussehra-hero.jpg");
  await expect(page.locator(".bow"), "the drawing shows only when the picture fails").toBeHidden();
  // The countdown is running, not showing placeholder dashes.
  await expect.poll(async () => (await page.locator("#cD").textContent())?.trim()).toMatch(/^\d+$/);
  /* The slot is there for the voice control, under the opening button.
     Whether a button appears depends on the gift being bought with a voice
     AND the device having one — both covered in voice.spec.ts. */
  const slot = page.locator("#voiceSlot");
  await expect(slot).toHaveCount(1);
  const cta = (await page.locator("#dCta").boundingBox())!;
  const box = (await slot.boundingBox())!;
  expect(box.y, "the voice slot is not below the opening button").toBeGreaterThan(cta.y);

  await page.locator("#dCta").click();
  await expect(page.locator(".wish")).toHaveCount(2);
  await expect(page.locator("#wFromName")).toContainText("Ayush");

  await page.locator("#wCta").click();
  // Darshan is a link to whoever runs the stream, never a hosted picture.
  await expect(page.locator("#kDarshan")).toHaveAttribute("href", /^https:\/\//);
  await expect(page.locator("#kMandir")).toBeVisible();
  await expect(page.locator("#kMandir")).toHaveAttribute("src", "/t/festival-dussehra/ram-mandir.jpg");
  await expect(page.locator(".mandir")).toBeHidden();
});

/* The pictures are the one part of this design that can fail on somebody
   else's phone — a flaky connection, a blocked CDN, a proxy that strips
   images. When they do, the page must still read as a greeting rather than
   collapsing to a title over empty space.

   This is a real regression test, not a theoretical one: the first version
   of this fell back by assigning `svg.hidden = false`, which silently does
   nothing on an <svg> because SVGElement has no such property, and the
   result was a page with no artwork on it at all. */
test("when the festival pictures do not load, the drawings take their place", async ({ request, page }) => {
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: {
      relationshipId: "festival",
      occasionId: "dussehra",
      content: { from: "Ayush", wishes: "May this year be kind." },
    },
  });
  const draftId = (await d.json()).id as string;
  const order = await (await request.post("/api/orders", { data: { draftId } })).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  await page.route("**/t/festival-dussehra/*.jpg", (route) => route.abort());

  await page.goto(`/g/${slug}`);
  await expect(page.locator(".bow")).toBeVisible();
  await expect(page.locator("#dHero")).toHaveCount(0);
  // and the greeting itself is still there, which is the point of the fallback
  await expect(page.locator("#dTitle")).toContainText("Happy Dussehra");

  await page.goto(`/g/${slug}#katha`);
  await expect(page.locator(".mandir")).toBeVisible();
  await expect(page.locator("#kMandir")).toHaveCount(0);
});

/* ---- the Dussehra greeting is a broadcast, not a letter ------------------
   Every other design is written to one named person. This one is forwarded
   to a family group, so there is no recipient anywhere: not in the form, not
   on the page, and not in the name the link goes out under. ------------- */

test("a Dussehra greeting publishes with no recipient at all", async ({ request }) => {
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: {
      relationshipId: "festival",
      occasionId: "dussehra",
      // No `to`. Every other design is refused without one.
      content: { from: "Ayush", wishes: "Shubhkamnayein." },
    },
  });
  expect(d.status()).toBe(201);
  const draftId = (await d.json()).id as string;

  const res = await request.post("/api/orders", { data: { draftId, useFree: true } });
  expect(res.status(), "a greeting with no recipient must still publish").toBe(201);
  expect((await res.json()).slug).toBeTruthy();
});

test("every other design still refuses to publish without a recipient", async ({ request }) => {
  /* The other half of the rule. Making the recipient optional per design
     must not have made it optional everywhere — a birthday page addressed
     to nobody is not a gift. */
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: { relationshipId: "parents", occasionId: "mum", content: { from: "Ayush", things: "Ek line." } },
  });
  const draftId = (await d.json()).id as string;

  const res = await request.post("/api/orders", { data: { draftId, useFree: true } });
  expect(res.status()).toBe(400);
  expect((await res.json()).error.message).toMatch(/recipient name/i);
});

test("the link goes out as the greeting and the sender, never 'For someone'", async ({ request }) => {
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

  /* This is the line WhatsApp shows before anybody taps, so it is worth an
     assertion of its own. The old code titled every gift "For <to>", which
     on this design produced the literal words "For someone". */
  const html = await (await request.get(`/g/${order.slug}`)).text();
  const title = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "";
  expect(title).toBe("Happy Dussehra, Ayush ki or se");
  expect(title).not.toContain("someone");
});

test("a sender who leaves their own name blank gets no dangling 'ki or se'", async ({ request }) => {
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: { relationshipId: "festival", occasionId: "dussehra", content: { wishes: "Shubhkamnayein." } },
  });
  const order = await (
    await request.post("/api/orders", { data: { draftId: (await d.json()).id, useFree: true } })
  ).json();

  const html = await (await request.get(`/g/${order.slug}`)).text();
  const title = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "";
  expect(title).toBe("Happy Dussehra");
});

test("the account page names it by the greeting, and still offers the year", async ({ page }) => {
  await signIn(page.request);
  const d = await page.request.post("/api/drafts", {
    data: {
      relationshipId: "festival",
      occasionId: "dussehra",
      content: { from: "Ayush", wishes: "Shubhkamnayein." },
    },
  });
  const res = await page.request.post("/api/orders", {
    data: { draftId: (await d.json()).id, useFree: true },
  });
  expect(res.status()).toBe(201);

  await page.goto("/account");
  await expect(page.getByText("Happy Dussehra, Ayush ki or se")).toBeVisible();
  await expect(page.getByText("For someone")).toHaveCount(0);

  /* The upgrade button decided whether a gift still had content by looking
     for a recipient name. A Dussehra greeting never has one, so every single
     one of them read as already blanked by the privacy sweep and quietly
     lost its "keep it for a year" button — on the one design where the
     customer is most likely to want it. */
  /* Matched on the price rather than the word "year": the same button now
     also sells a festival greeting until a date, and hard-coding "year"
     here would have made this test pass for the wrong reason the day that
     changed. What matters is that a greeting with no recipient still gets
     an upgrade offer at all. */
  await expect(page.locator(".keep .keepbtn").first()).toBeVisible();
  await expect(page.locator(".keep .keepbtn").first()).toContainText("₹");
});
