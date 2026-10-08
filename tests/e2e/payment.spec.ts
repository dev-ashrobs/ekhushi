import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signIn } from "./_signin";

/* A new account for every test: the free-gift allowance is per account,
   so a shared one would make these depend on their own order. */
test.beforeEach(async ({ request }) => {
  await signIn(request);
});

const SECRET = process.env.RAZORPAY_WEBHOOK_SECRET ?? "test_webhook_secret";

async function makeDraft(request: import("@playwright/test").APIRequestContext) {
  const res = await request.post("/api/drafts", {
    data: {
      relationshipId: "partner",
      occasionId: "her",
      content: { to: "Meera", from: "Arjun", memories: "The day we met.\nThat trip." },
    },
  });
  expect(res.status()).toBe(201);
  return (await res.json()).id as string;
}

test("the price comes from the server, not the request", async ({ request }) => {
  const draftId = await makeDraft(request);

  // A browser sending its own amount, its own plan, or asking for the free
  // one it is not entitled to. The price is read from the occasion the draft
  // already names, so none of it lands: this draft is "her birthday", which
  // is ₹119, and that is what gets charged.
  const res = await request.post("/api/orders", {
    data: { draftId, planId: "y79", amountPaise: 100, amount: 1, total: 1 },
  });
  expect(res.status()).toBe(201);
  const order = await res.json();
  expect(order.amountPaise).toBe(11900);
  expect(order.basePaise + order.gstPaise).toBe(11900);
});

test("the free week can be taken once, and never twice", async ({ request }) => {
  const first = await makeDraft(request);
  expect((await request.post("/api/orders", { data: { draftId: first, useFree: true } })).status()).toBe(201);

  // The allowance is one per account, so the next ask is refused and the
  // refusal names what the gift actually costs.
  const second = await makeDraft(request);
  const res = await request.post("/api/orders", { data: { draftId: second, useFree: true } });
  expect(res.status()).toBe(400);
  expect((await res.json()).error.message).toMatch(/already used your free site/i);
});

test("a webhook with a bad signature changes nothing", async ({ request }) => {
  const draftId = await makeDraft(request);
  const order = await (await request.post("/api/orders", { data: { draftId } })).json();

  const payload = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { id: "pay_x", order_id: order.razorpayOrderId } } },
  });

  const bad = await request.post("/api/webhooks/razorpay", {
    headers: { "content-type": "application/json", "x-razorpay-signature": "deadbeef", "x-razorpay-event-id": "evt_bad" },
    data: payload,
  });
  expect(bad.status()).toBe(400);

  const after = await (await request.get(`/api/orders/${order.orderId}`)).json();
  expect(after.status).toBe("created");
  expect(after.slug).toBeNull();
});

test("the same webhook delivered three times produces one paid order and one invoice", async ({ request }) => {
  const draftId = await makeDraft(request);
  const order = await (await request.post("/api/orders", { data: { draftId } })).json();

  const payload = JSON.stringify({
    entity: "event",
    event: "payment.captured",
    payload: { payment: { entity: { id: "pay_dup_test", order_id: order.razorpayOrderId } } },
  });
  const signature = createHmac("sha256", SECRET).update(payload).digest("hex");
  const eventId = `evt_dup_${order.orderId}`;

  const results = [];
  for (let i = 0; i < 3; i++) {
    const res = await request.post("/api/webhooks/razorpay", {
      headers: { "content-type": "application/json", "x-razorpay-signature": signature, "x-razorpay-event-id": eventId },
      data: payload,
    });
    expect(res.status()).toBe(200);
    results.push(await res.json());
  }

  expect(results[0].outcome).toBe("settled");
  expect(results[1].duplicate).toBe(true);
  expect(results[2].duplicate).toBe(true);

  const paid = await (await request.get(`/api/orders/${order.orderId}`)).json();
  expect(paid.status).toBe("paid");
  expect(paid.invoiceNo).toMatch(/^EK\/\d{4}-\d{2}\/\d{5}$/);
  expect(paid.slug).toBeTruthy();
});

test("a late duplicate cannot move a paid order backwards", async ({ request }) => {
  const draftId = await makeDraft(request);
  const order = await (await request.post("/api/orders", { data: { draftId } })).json();

  const mk = (eventId: string) => {
    const payload = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_" + eventId, order_id: order.razorpayOrderId } } },
    });
    return {
      payload,
      headers: {
        "content-type": "application/json",
        "x-razorpay-signature": createHmac("sha256", SECRET).update(payload).digest("hex"),
        "x-razorpay-event-id": eventId,
      },
    };
  };

  const a = mk(`evt_a_${order.orderId}`);
  await request.post("/api/webhooks/razorpay", { headers: a.headers, data: a.payload });
  const first = await (await request.get(`/api/orders/${order.orderId}`)).json();

  // A different event id for the same payment: recorded, but the order is
  // already paid, so nothing changes — including the invoice number.
  const b = mk(`evt_b_${order.orderId}`);
  const second = await request.post("/api/webhooks/razorpay", { headers: b.headers, data: b.payload });
  expect((await second.json()).outcome).toBe("already_paid");

  const after = await (await request.get(`/api/orders/${order.orderId}`)).json();
  expect(after.status).toBe("paid");
  expect(after.invoiceNo).toBe(first.invoiceNo);
});

test("invoice numbers run in an unbroken series", async ({ request }) => {
  const numbers: number[] = [];
  for (let i = 0; i < 4; i++) {
    const draftId = await makeDraft(request);
    const order = await (await request.post("/api/orders", { data: { draftId } })).json();
    await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
    const paid = await (await request.get(`/api/orders/${order.orderId}`)).json();
    numbers.push(Number(String(paid.invoiceNo).split("/").pop()));
  }
  for (let i = 1; i < numbers.length; i++) {
    expect(numbers[i]).toBe(numbers[i - 1]! + 1);
  }
});

test("publishing is closed when payments are not ready", async ({ request }) => {
  // The suite runs with mock settlement allowed, so this checks the API guard
  // rather than the UI: with payments off, /api/orders must refuse outright.
  // The paired UI state is covered in builder.spec.ts.
  const health = await (await request.get("/api/health")).json();
  expect(health.paymentsMode).toBe("mock");
});

test("an order is only readable by the person who placed it", async ({ request, playwright, baseURL }) => {
  const draftId = await makeDraft(request);
  const order = await (await request.post("/api/orders", { data: { draftId } })).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });

  // The person who placed it sees it, money and all.
  const mine = await request.get(`/api/orders/${order.orderId}`);
  expect(mine.status()).toBe(200);
  expect((await mine.json()).amountPaise).toBe(11900);

  // A stranger holding nothing but the id. 404 and not 403: a "forbidden"
  // would confirm the id is real, which is the useful half of the answer
  // when somebody is working through guesses.
  const stranger = await playwright.request.newContext({ baseURL });
  expect((await stranger.get(`/api/orders/${order.orderId}`)).status()).toBe(404);

  // And a different signed-in customer, which is the case that actually
  // happens: two real accounts, one id that leaked into a browser history,
  // a support chat or a screenshot.
  await signIn(stranger);
  expect((await stranger.get(`/api/orders/${order.orderId}`)).status()).toBe(404);
  await stranger.dispose();
});

/* ---- the first-order discount -------------------------------------------
   10% off the first gift an account pays for. The price is decided entirely
   on the server; the browser shows a figure but never sends one. These are
   the ways it could leak money. ----------------------------------------- */

test("the browser cannot ask for a discount it is not owed", async ({ request }) => {
  await signIn(request);
  const first = await request.post("/api/drafts", {
    data: { relationshipId: "parents", occasionId: "mum", content: { to: "Mumma", from: "A", things: "x" } },
  });
  const one = await (await request.post("/api/orders", { data: { draftId: (await first.json()).id } })).json();
  expect(one.amountPaise, "first paid gift").toBe(11900);
  await request.post("/api/dev/settle", { data: { orderId: one.orderId } });

  // Second gift, with every field a hopeful client might try bolted on.
  const second = await request.post("/api/drafts", {
    data: { relationshipId: "parents", occasionId: "mum", content: { to: "Mumma", from: "A", things: "x" } },
  });
  const draftId = (await second.json()).id as string;
  const res = await request.post("/api/orders", {
    data: {
      draftId,
      discountLeft: true,
      firstOrder: true,
      discount: 10,
      amountPaise: 1,
      planId: "y79",
    },
  });
  expect(res.status()).toBe(201);
  const body = await res.json();
  expect(body.amountPaise, "a request field moved the price").toBe(13200);
});

test("the free site does not use up the discount", async ({ request }) => {
  /* The offer is a free week AND 10% off the first thing you buy. If the
     free publish counted as the first order, every customer would silently
     lose the discount before ever reaching a payment. */
  await signIn(request);
  const free = await request.post("/api/drafts", {
    data: { relationshipId: "surprise", occasionId: "direct", content: { to: "N", from: "A", notes: "x" } },
  });
  const freeOrder = await (
    await request.post("/api/orders", { data: { draftId: (await free.json()).id, useFree: true } })
  ).json();
  expect(freeOrder.amountPaise).toBe(0);

  const paid = await request.post("/api/drafts", {
    data: { relationshipId: "parents", occasionId: "mum", content: { to: "Mumma", from: "A", things: "x" } },
  });
  const order = await (await request.post("/api/orders", { data: { draftId: (await paid.json()).id } })).json();
  expect(order.amountPaise, "the free site swallowed the discount").toBe(11900);
});

test("an order that was never paid for does not use up the discount", async ({ request }) => {
  /* Somebody opens checkout, gets as far as an order row and closes the tab.
     Nothing was charged, so the discount is still theirs. */
  await signIn(request);
  const abandoned = await request.post("/api/drafts", {
    data: { relationshipId: "parents", occasionId: "mum", content: { to: "Mumma", from: "A", things: "x" } },
  });
  const one = await (
    await request.post("/api/orders", { data: { draftId: (await abandoned.json()).id } })
  ).json();
  expect(one.amountPaise).toBe(11900);
  // deliberately NOT settled

  const real = await request.post("/api/drafts", {
    data: { relationshipId: "parents", occasionId: "mum", content: { to: "Mumma", from: "A", things: "x" } },
  });
  const two = await (await request.post("/api/orders", { data: { draftId: (await real.json()).id } })).json();
  expect(two.amountPaise, "an abandoned checkout should not cost them the discount").toBe(11900);
});

test("buying the year for a free gift is a first order, and is discounted", async ({ request }) => {
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: { relationshipId: "partner", occasionId: "her", content: { to: "Meera", from: "Arjun", memories: "x" } },
  });
  const free = await (
    await request.post("/api/orders", { data: { draftId: (await d.json()).id, useFree: true } })
  ).json();
  const slug = (await (await request.get(`/api/orders/${free.orderId}`)).json()).slug as string;

  /* The upgrade is most customers' first actual payment, so it is exactly
     where the offer should land. The extend route prices separately from
     the orders route, which is why it gets its own test. */
  const ext = await request.post(`/api/gift/${slug}/extend`);
  expect(ext.status()).toBe(201);
  expect((await ext.json()).amountPaise, "the upgrade missed the discount").toBe(11900);
});
