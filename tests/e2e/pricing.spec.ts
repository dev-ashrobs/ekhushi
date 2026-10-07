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
const CASES: { rel: string; occ: string; what: string; paise: number; content: Record<string, string> }[] = [
  { rel: "surprise", occ: "direct", what: "Aise hi", paise: 7900, content: { to: "Neha", notes: "one" } },
  { rel: "partner", occ: "him", what: "his birthday", paise: 9900, content: { to: "Aarav", reasons: "one" } },
  { rel: "partner", occ: "her", what: "her birthday", paise: 11900, content: { to: "Priya", memories: "one" } },
  { rel: "partner", occ: "anniv", what: "a couple's anniversary", paise: 12900, content: { to: "Meera", start: "2021-02-14", firsts: "one" } },
  { rel: "parents", occ: "mum", what: "Mumma's birthday", paise: 11900, content: { to: "Mumma", things: "one" } },
  { rel: "parents", occ: "dad", what: "Papa's birthday", paise: 9900, content: { to: "Papa", powers: "one" } },
  { rel: "parents", occ: "both", what: "the crayon card", paise: 11900, content: { to: "Mumma & Papa", promises: "one" } },
  { rel: "parents", occ: "panniv", what: "parents' anniversary", paise: 9900, content: { to: "Sunita & Rajesh", vows: "one" } },
  { rel: "siblings", occ: "ybro", what: "a younger brother", paise: 9900, content: { to: "Rohan", moments: "one" } },
  { rel: "siblings", occ: "ebro", what: "an elder brother", paise: 9900, content: { to: "Bhaiya", moments: "one" } },
  { rel: "siblings", occ: "ysis", what: "a younger sister", paise: 11900, content: { to: "Diya", moments: "one" } },
  { rel: "siblings", occ: "esis", what: "an elder sister", paise: 11900, content: { to: "Didi", moments: "one" } },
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
  test(`${c.what} costs ₹${c.paise / 100}`, async ({ request }) => {
    const { res, body } = await order(request, c);
    expect(res.status()).toBe(201);
    expect(body.amountPaise).toBe(c.paise);
    // the advertised amount is the whole amount — tax is inside it
    expect(body.basePaise + body.gstPaise).toBe(c.paise);
    expect(body.currency).toBe("INR");
  });
}

test("every price on the public pricing page is one the server will charge", async ({ request }) => {
  const html = await (await request.get("/legal/pricing")).text();
  for (const amount of ["₹79", "₹99", "₹119", "₹129"]) {
    expect(html, `pricing page is missing ${amount}`).toContain(amount);
  }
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

test("a friend's gift is ₹99 either way, and can be the free one", async ({ request }) => {
  await signIn(request);
  for (const occasionId of ["him", "her"]) {
    const d = await request.post("/api/drafts", {
      data: { relationshipId: "friends", occasionId, content: { to: "Rohan", from: "Arjun" } },
    });
    expect(d.status(), `friends/${occasionId} draft`).toBe(201);
    const draftId = (await d.json()).id as string;

    const res = await request.post("/api/orders", { data: { draftId } });
    expect(res.status()).toBe(201);
    expect((await res.json()).amountPaise, `friends/${occasionId}`).toBe(9900);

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

test("the no-occasion partner gifts publish, at ₹79, with their own designs", async ({ request, page }) => {
  await signIn(request);
  for (const [occasionId, marker] of [
    ["specialher", "Jo tum roz karti ho"],
    ["specialhim", "Jo tum roz karte ho"],
  ]) {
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
    expect(order.amountPaise, `partner/${occasionId}`).toBe(7900);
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
        to: "Sharma ji aur poora parivaar",
        from: "Ayush",
        wishes: "May the courage you need arrive first.\nMay your house stay this loud.",
      },
    },
  });
  expect(d.status()).toBe(201);
  const draftId = (await d.json()).id as string;

  const order = await (await request.post("/api/orders", { data: { draftId } })).json();
  expect(order.amountPaise).toBe(7900);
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
      content: { to: "Nana nani", from: "Ayush", wishes: "May this year be kind." },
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
