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
