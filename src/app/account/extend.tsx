"use client";

import { useState } from "react";

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

type Opened = {
  orderId: string;
  razorpayOrderId?: string;
  keyId?: string | null;
  amountPaise: number;
  ref: string;
  paymentsMode?: string;
};

function loadCheckout(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  const w = window as unknown as { Razorpay?: unknown };
  if (w.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = CHECKOUT_SRC;
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
}

/**
 * Buying a year for a gift that is already out there.
 *
 * The link does not change, which is the whole reason anyone pays this
 * rather than starting again — somebody already sent it. So the wording
 * says that plainly, and the page reloads when the webhook has landed so
 * the new date is the one they see.
 */
export default function ExtendButton({
  slug,
  priceLabel,
  termLabel,
  expired,
}: {
  slug: string;
  priceLabel: string;
  /** What the plan actually sells — "Live for 1 year", "Live till Chhath
      ends (17 Nov)". Printed rather than assumed, because this button is
      now used for both. */
  termLabel: string;
  expired: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [waiting, setWaiting] = useState(false);

  async function poll(orderId: string) {
    for (let i = 0; i < 40; i++) {
      const r = await fetch(`/api/orders/${orderId}`, { cache: "no-store" });
      if (r.ok && (await r.json()).status === "paid") {
        window.location.reload();
        return;
      }
      await new Promise((res) => setTimeout(res, i < 20 ? 500 : 2500));
    }
    setWaiting(false);
    setErr("Payment taken. The bank is still confirming it — refresh this page in a minute.");
  }

  async function start() {
    setErr("");
    setBusy(true);
    try {
      const res = await fetch(`/api/gift/${encodeURIComponent(slug)}/extend`, { method: "POST" });
      const json = (await res.json()) as Opened & { error?: { message?: string } };
      if (!res.ok) throw new Error(json.error?.message ?? "Could not start the payment.");

      if (json.paymentsMode === "mock") {
        await fetch("/api/dev/settle", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ orderId: json.orderId }),
        });
        setWaiting(true);
        await poll(json.orderId);
        return;
      }

      const ready = await loadCheckout();
      const Ctor = (window as unknown as { Razorpay?: new (o: unknown) => { open: () => void; on: (e: string, f: () => void) => void } })
        .Razorpay;
      if (!ready || !Ctor || !json.razorpayOrderId || !json.keyId) {
        setErr("The payment window could not open. Nothing has been charged — try again.");
        return;
      }

      const checkout = new Ctor({
        key: json.keyId,
        order_id: json.razorpayOrderId,
        amount: json.amountPaise,
        currency: "INR",
        name: "e खुशी",
        description: termLabel,
        notes: { ref: json.ref },
        theme: { color: "#C2185B" },
        handler: () => {
          setWaiting(true);
          void poll(json.orderId);
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setErr("Payment cancelled. Nothing has been charged.");
          },
        },
      });
      checkout.on("payment.failed", () => {
        setBusy(false);
        setErr("That payment did not go through. Nothing has been charged.");
      });
      checkout.open();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not start the payment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="ghostbtn keepbtn" type="button" onClick={() => void start()} disabled={busy || waiting}>
        {waiting
          ? "Confirming…"
          : busy
            ? "Opening…"
            : expired
              ? `Bring it back — ${priceLabel}`
              : `Keep it — ${priceLabel}`}
      </button>
      {err ? (
        <span className="keeperr" role="alert">
          {err}
        </span>
      ) : null}
    </>
  );
}
