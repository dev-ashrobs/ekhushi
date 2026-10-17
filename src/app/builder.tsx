"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FLOW, lines, pricingFor, type Field, type Occasion, type Relationship } from "@/lib/flow";
import { PALETTES } from "@/lib/palettes";
import { formatFocus, parseFocus, photoFrame } from "@/lib/photo-frame";
import { formatInr, GST_APPLICABLE, GST_PERCENT_LABEL, splitInclusiveGst } from "@/lib/money";
import { cheapestPaidPaise, getPlan, isFree, priceFor, FIRST_ORDER_DISCOUNT_PCT } from "@/lib/plans";
import type { FestivalWindow } from "@/lib/festival";
import type { Account } from "@/lib/auth";
import { LEGAL_NAV } from "@/lib/legal-nav";
import { TEMPLATES } from "@/templates/registry";
import {
  VOICE_CHOICES,
  VOICE_GENDERS,
  voiceGender,
  voiceLang,
  type VoiceGender,
  type VoiceLang,
} from "@/lib/voice";

type Data = Record<string, string>;
type Saved = {
  relId?: string;
  occId?: string;
  data: Data;
  draftId: string | null;
  step?: number;
  formStep?: number;
  takeFree?: boolean;
};
type Step = 0 | 1 | 2 | 3 | 4;

const STEPS = 5;
const DRAFT_KEY = "ekhushi-draft";

type OrderInfo = {
  orderId: string;
  ref: string;
  free: boolean;
  slug?: string;
  amountPaise: number;
  basePaise: number;
  gstPaise: number;
  paymentsMode: "mock" | "live";
  /** Present on a paid order in live mode; what Checkout is opened against. */
  razorpayOrderId?: string;
  keyId?: string | null;
};

/* ---------------- Razorpay Checkout ----------------
   The gateway's own script, loaded only when somebody actually reaches the
   point of paying. Injected from our bundle rather than shipped in every
   page: the CSP uses 'strict-dynamic', so a script appended by already-
   trusted code is allowed, and nobody browsing templates downloads it. */

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

type RazorpayOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  prefill?: { name?: string; email?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  handler: () => void;
  modal?: { ondismiss?: () => void };
};

type RazorpayInstance = { open: () => void; on: (event: string, cb: () => void) => void };
type RazorpayCtor = new (options: RazorpayOptions) => RazorpayInstance;

function razorpayCtor(): RazorpayCtor | undefined {
  return (globalThis as unknown as { Razorpay?: RazorpayCtor }).Razorpay;
}

function loadCheckout(): Promise<boolean> {
  if (typeof document === "undefined") return Promise.resolve(false);
  if (razorpayCtor()) return Promise.resolve(true);

  return new Promise((resolve) => {
    const done = (ok: boolean) => resolve(ok && Boolean(razorpayCtor()));
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${CHECKOUT_SRC}"]`);
    const el = existing ?? document.createElement("script");
    el.addEventListener("load", () => done(true), { once: true });
    el.addEventListener("error", () => done(false), { once: true });
    if (!existing) {
      el.src = CHECKOUT_SRC;
      el.async = true;
      document.head.appendChild(el);
    }
  });
}

type PaidInfo = {
  ref: string;
  invoiceNo: string | null;
  slug: string;
  amountPaise: number;
  paidAt: string | null;
};

export default function Builder({
  paymentsReady,
  testMode,
  supportEmail,
  account,
  signInAvailable,
  freeLeft,
  freeDays,
  discountLeft,
  festivals,
}: {
  paymentsReady: boolean;
  /** True only while settlement is faked. Never true on a live deployment. */
  testMode: boolean;
  supportEmail: string;
  /** Null when nobody is signed in. */
  account: Account | null;
  /** False when Google sign-in has not been configured on this deployment. */
  signInAvailable: boolean;
  /** Whether this person still has their one free site. */
  freeLeft: boolean;
  /** How many days a free site stays up, read from the plan. */
  freeDays: number;
  /**
   * Whether this account still has the 10% off its first paid gift.
   *
   * Decided on the server and only shown here — the browser never sends a
   * price. What matters is that this screen quotes the same number the
   * order endpoint will charge, which is why both call the same function.
   */
  discountLeft: boolean;
  /** Set only while the festival is still coming. Null hides the strip. */
  festivals: FestivalWindow[];
}) {
  const [step, setStep] = useState<Step>(0);
  const [rel, setRel] = useState<Relationship | null>(null);
  const [occ, setOcc] = useState<Occasion | null>(null);
  const [formStep, setFormStep] = useState<0 | 1>(0);
  const [data, setData] = useState<Data>({});
  const [draftId, setDraftId] = useState<string | null>(null);
  /**
   * Whether to take the free one, where a free one exists. This is the whole
   * of the plan choice now — the price itself comes from the occasion.
   */
  const [takeFree, setTakeFree] = useState(true);
  const [agreed, setAgreed] = useState(false);
  const [payErr, setPayErr] = useState<string>("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState<PaidInfo | null>(null);
  /**
   * Paid, but the webhook has not reached us yet — holds the order reference.
   * Deliberately not `payErr`: nothing has gone wrong, and telling someone who
   * has just been charged that there was an error is its own small cruelty.
   */
  const [pending, setPending] = useState<string>("");
  const [savedAt, setSavedAt] = useState<number>(0);

  const agreeRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* The draft id as a ref as well as state. The save path is a debounced
     timeout and a callback that must not be rebuilt on every keystroke, so
     it needs the current id without taking it as a dependency. The same
     goes for the chosen design, and for ensureDraft itself — which is
     declared further down and reached through a ref to keep the callback
     order readable rather than hoisting it above everything it uses. */
  const draftIdRef = useRef<string | null>(null);
  /** The in-flight POST that is creating the draft, so only one ever runs. */
  const makingDraft = useRef<Promise<string> | null>(null);
  const relRef = useRef<Relationship | null>(null);
  const occRef = useRef<Occasion | null>(null);
  const ensureDraftRef = useRef<((r: Relationship, o: Occasion, d: Data) => Promise<string>) | null>(null);

  const palette = occ ? PALETTES[occ.templateKey] : null;

  /* The price follows the gift. Reading it from the same function the server
     uses is what stops the screen ever quoting a number the order refuses. */
  const pricing = useMemo(() => (rel && occ ? pricingFor(rel.id, occ.id) : undefined), [rel, occ]);
  const paidPlan = useMemo(() => (pricing ? getPlan(pricing.planId) : undefined), [pricing]);
  const freePlan = useMemo(
    () => (pricing?.freePlanId ? getPlan(pricing.freePlanId) : undefined),
    [pricing],
  );
  /* freeUsed is only known to the server. The screen offers the free one and
     the order endpoint is the thing that says no — with a sentence naming
     the price, which is then shown here. */
  const useFree = Boolean(freePlan) && takeFree;
  const plan = (useFree ? freePlan : paidPlan) ?? paidPlan;

  /* What each festival in season actually costs and how long its free
     version lasts, read off the flow rather than typed into the strip, so
     the strip cannot drift from what the order endpoint will give. The two
     festivals are sold on different terms — Dussehra is a free fortnight
     then a year, Chhath a free week then a fixed date — and the strip has
     to be able to say so without knowing which is which. */
  const festivalTerms = useMemo(() => {
    const out: Record<string, { freeDays: number | null; paid: string | null }> = {};
    for (const f of festivals) {
      const p = pricingFor("festival", f.occasionId);
      const fp = p?.freePlanId ? getPlan(p.freePlanId) : undefined;
      const pp = p?.planId ? getPlan(p.planId) : undefined;
      out[f.occasionId] = { freeDays: fp?.daysLive ?? null, paid: pp?.live ?? null };
    }
    return out;
  }, [festivals]);
  const free = plan ? isFree(plan) : false;
  const canPublish = free || paymentsReady;
  /* The list price, and what this person actually pays for it.
     `priceFor` is the same function the order endpoint uses, so the figure
     on this screen cannot drift from the figure charged. The discount is
     never applied to a free plan — ten per cent of nothing is nothing, and
     "10% off" beside a free site reads as a trick. */
  const listPaise = plan?.amountPaise ?? 0;
  const payPaise = plan && !isFree(plan) ? priceFor(listPaise, discountLeft) : listPaise;
  const discounted = payPaise !== listPaise;
  const bill = useMemo(() => splitInclusiveGst(payPaise), [payPaise]);

  /* -------- local draft, so a refresh mid-sentence loses nothing -------- */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Saved;
      const r = FLOW.find((x) => x.id === saved.relId);
      const o = r?.occasions.find((x) => x.id === saved.occId);
      if (r && o) {
        setRel(r);
        setOcc(o);
        setData(saved.data ?? {});
        draftIdRef.current = saved.draftId ?? null;
        setDraftId(saved.draftId ?? null);
        if (typeof saved.takeFree === "boolean") setTakeFree(saved.takeFree);
        // Returning from a policy page must land you where you left off, not
        // back at screen one. Step 4 is never restored — a finished gift is
        // not something to re-enter.
        if (typeof saved.step === "number" && saved.step > 0 && saved.step < 4) {
          setStep(saved.step as Step);
          setFormStep(saved.formStep === 1 ? 1 : 0);
        }
      }
    } catch {
      /* private windows and cleared storage both land here; the app still works */
    }
  }, []);

  const persistLocal = useCallback((next: Saved) => {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  /* -------- server autosave, debounced: roughly one write every 2s --------
     This is also where the draft first comes into existence. Nothing is
     created while somebody is only looking at the designs; the first time
     they type, this makes the row and then writes to it. */
  const scheduleSave = useCallback((nextData: Data) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        const r = relRef.current;
        const o = occRef.current;
        if (!r || !o) return;
        const id = await ensureDraftRef.current?.(r, o, nextData);
        if (!id) return;
        const res = await fetch(`/api/drafts/${id}`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ content: nextData }),
        });
        if (res.ok) setSavedAt(Date.now());
      } catch {
        /* Offline, or the draft could not be created. The local copy above
           is still intact and publish tries again — this is a background
           save, and interrupting someone mid-sentence to say it failed
           would be worse than letting them carry on writing. */
      }
    }, 2000);
  }, []);

  /**
   * Writes the draft now instead of in two seconds' time.
   *
   * Without this, someone who types a name and immediately taps through to
   * checkout creates an order against a draft the server still sees as empty,
   * and gets told the gift has no recipient. Any step that hands work to the
   * server flushes first.
   */
  const flushSave = useCallback(async (id: string | null, latest: Data) => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    if (!id) return;
    try {
      const res = await fetch(`/api/drafts/${id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: latest }),
      });
      if (res.ok) setSavedAt(Date.now());
    } catch {
      /* offline: the local copy is still intact */
    }
  }, []);

  const update = useCallback(
    (id: string, value: string) => {
      setData((prev) => {
        const next = { ...prev, [id]: value };
        // The local copy is written by the effect below, which already depends
        // on `data` — doing it here too meant this closure needed step, plan
        // and formStep, and could write stale ones back over good values.
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave],
  );

  /* The save path runs on a timeout and cannot read state, so the current
     design and the creator function are mirrored into refs. */
  useEffect(() => {
    relRef.current = rel;
    occRef.current = occ;
  }, [rel, occ]);
  useEffect(() => {
    if (!rel || !occ || step === 4) return;
    persistLocal({ relId: rel.id, occId: occ.id, data, draftId, step, formStep, takeFree });
  }, [step, formStep, takeFree, rel, occ, data, draftId, persistLocal]);

  /**
   * Makes sure there is a draft on the server, and returns its id.
   *
   * Called from the first save and again from publish, rather than the
   * moment somebody taps a category. Two reasons, and both were real bugs:
   *
   * Browsing used to cost the same as buying. Every tap on a category made a
   * row, so somebody looking through the designs spent the per-hour budget
   * without writing a word, and then could not publish. Now nothing is
   * created until they have actually typed something.
   *
   * And a failure used to be permanent. The old code set the id only `if
   * (res.ok)` and swallowed everything else, so one refused request left the
   * builder with no draft for the rest of the session — the person filled in
   * the whole form and was told at the very end to "give it a second and try
   * again", which could not help, because nothing ever tried again. This is
   * the retry.
   */
  const ensureDraft = useCallback(
    async (r: Relationship, o: Occasion, latest: Data): Promise<string> => {
      if (draftIdRef.current) return draftIdRef.current;
      if (makingDraft.current) return makingDraft.current;

      const attempt = (async () => {
        const res = await fetch("/api/drafts", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ relationshipId: r.id, occasionId: o.id, content: latest }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
          throw new Error(body?.error?.message || "Could not save this draft.");
        }
        const json = (await res.json()) as { id: string };
        draftIdRef.current = json.id;
        setDraftId(json.id);
        persistLocal({ relId: r.id, occId: o.id, data: latest, draftId: json.id, step: 2, formStep: 0, takeFree: true });
        return json.id;
      })();

      /* One in flight at a time. Without this, a fast typist's first few
         keystrokes each start their own POST and leave orphan rows behind,
         and the budget goes four times as fast as it should. */
      makingDraft.current = attempt;
      try {
        return await attempt;
      } finally {
        makingDraft.current = null;
      }
    },
    [persistLocal],
  );

  /* Mirrored for the debounced save, which runs on a timeout and so cannot
     close over a callback that is rebuilt as state changes. */
  useEffect(() => {
    ensureDraftRef.current = ensureDraft;
  }, [ensureDraft]);

  function chooseOccasion(r: Relationship, o: Occasion) {
    /* Forget the previous gift's draft. All three of these, not just the
       stored one.

       This is the bug that served somebody the wrong design. A draft row
       carries its own relationshipId, occasionId and templateKey, and the
       server builds the gift from THOSE — never from what the browser says
       it is showing. So a stale id here does not produce a mismatch error,
       it quietly publishes the previous design with the new words in it: a
       customer wrote a Dussehra greeting, and the gift that came out was a
       father's birthday page.

       Clearing only the localStorage copy, which is what this used to do,
       left the id sitting in state and in the ref the save path reads. */
    draftIdRef.current = null;
    makingDraft.current = null;
    setDraftId(null);
    if (saveTimer.current) {
      // A save still queued against the old draft would write this gift's
      // words into the previous one.
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }

    setRel(r);
    setOcc(o);
    setFormStep(0);
    setStep(2);
    persistLocal({
      relId: r.id,
      occId: o.id,
      data,
      draftId: null,
      step: 2,
      formStep: 0,
      takeFree: true,
    });
  }

  /* -------- payment -------- */
  async function pay() {
    if (!canPublish) return;
    if (!agreed) {
      // Deliberately not a disabled button: a dead control that explains
      // nothing is where people leave. Say why, and move focus to the fix.
      setPayErr(
        "Please tick the box to confirm you agree to the Terms, Refunds policy and Privacy Policy.",
      );
      agreeRef.current?.focus();
      return;
    }
    setPayErr("");
    setPending("");
    setBusy(true);
    try {
      /* Make the draft now if it does not exist yet — which is the normal
         case, since nothing is created while somebody is still writing.

         This replaces a refusal that could not be acted on: the old code
         stopped here with "this draft hasn't saved yet, give it a second
         and try again", and nothing ever tried again, so waiting did
         nothing and the gift could never be published at all. If creating
         it fails now, the reason comes from the server and is shown —
         a per-hour limit says how long to wait, rather than "a second". */
      if (!rel || !occ) {
        setBusy(false);
        setPayErr("Pick who this is for before publishing.");
        return;
      }
      let id: string;
      try {
        id = await ensureDraft(rel, occ, data);
      } catch (e) {
        setBusy(false);
        setPayErr(e instanceof Error ? e.message : "Could not save this draft. Please try again.");
        return;
      }

      await flushSave(id, data);
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        /* `expect` is checked against the draft server-side and the order
           refused if they disagree — see the orders route. It decides
           nothing; it only turns a stale draft id from a silently wrong
           gift into an error. */
        body: JSON.stringify({ draftId: id, useFree, expect: { relationshipId: rel.id, occasionId: occ.id } }),
      });
      const json = await res.json();
      if (res.status === 401) {
        // Not a failure — the one moment we ask for an account. Send them to
        // Google and bring them back here; nothing they wrote is lost.
        setNeedsSignIn(true);
        setPayErr("");
        setBusy(false);
        return;
      }
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not publish this gift.");

      const info = json as OrderInfo;

      // A free plan is already published by the time the response arrives:
      // there was nothing to charge, so there is nothing to wait for.
      if (info.free) {
        setPaid({
          ref: info.ref,
          invoiceNo: null,
          slug: info.slug!,
          amountPaise: 0,
          paidAt: new Date().toISOString(),
        });
        setStep(4);
        try {
          window.localStorage.removeItem(DRAFT_KEY);
        } catch {
          /* ignore */
        }
        return;
      }

      if (info.paymentsMode === "mock") {
        await fetch("/api/dev/settle", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ orderId: info.orderId }),
        });
        await pollUntilPaid(info.orderId, info.ref);
        return;
      }

      /* Live: hand the customer to Razorpay Checkout.
         Nothing here publishes the gift — the signed webhook does that — so
         this only has to present a payment form and then start waiting. */
      const ready = await loadCheckout();
      const Razorpay = razorpayCtor();
      if (!ready || !Razorpay || !info.razorpayOrderId || !info.keyId) {
        setPayErr(
          "The payment window could not open. Nothing has been charged — check your connection and try again.",
        );
        return;
      }

      const checkout = new Razorpay({
        key: info.keyId,
        order_id: info.razorpayOrderId,
        amount: info.amountPaise,
        currency: "INR",
        name: "e खुशी",
        description: occ?.label ?? "Gift site",
        prefill: account ? { name: account.name, email: account.email } : undefined,
        notes: { ref: info.ref },
        theme: { color: "#C2185B" },
        handler: () => {
          // Razorpay says the customer paid. We still ask our own server,
          // which only agrees once the signed webhook has arrived.
          setBusy(true);
          void pollUntilPaid(info.orderId, info.ref);
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setPayErr("Payment cancelled. Your gift is saved and nothing has been charged.");
          },
        },
      });

      checkout.on("payment.failed", () => {
        setBusy(false);
        setPayErr("That payment did not go through. Nothing has been charged — you can try again.");
      });

      checkout.open();
    } catch (e) {
      setPayErr(e instanceof Error ? e.message : "Payment could not be started.");
    } finally {
      setBusy(false);
    }
  }

  /**
   * The browser never decides a payment succeeded. It asks the server, and the
   * server only says "paid" once the signed webhook has said so.
   */
  async function pollUntilPaid(orderId: string, ref: string) {
    /* Quick at first, because the webhook usually lands in a second or two and
       the wait is the worst part of paying. Then slower, out to a minute: a
       webhook delayed by ten seconds is not rare, and giving up at twenty
       turned a normal payment into an alarming message. */
    const waits = [...Array(20).fill(500), ...Array(20).fill(2500)];
    for (const wait of waits) {
      const r = await fetch(`/api/orders/${orderId}`, { cache: "no-store" });
      if (r.ok) {
        const o = await r.json();
        if (o.status === "paid" && o.slug) {
          setPaid({
            ref: o.ref,
            invoiceNo: o.invoiceNo,
            slug: o.slug,
            amountPaise: o.amountPaise,
            paidAt: o.paidAt,
          });
          setStep(4);
          try {
            window.localStorage.removeItem(DRAFT_KEY);
          } catch {
            /* ignore */
          }
          return;
        }
      }
      await new Promise((res) => setTimeout(res, wait));
    }
    /* A minute of asking and the webhook still has not landed. This is
       not a failure and must not be dressed as one: the money has been taken
       and the gift publishes the moment the webhook arrives, with or without
       this tab open. So the customer is given the one thing that is true —
       their reference, and the page that will show the link — rather than a
       promise of an email nobody sends yet. */
    setPending(ref);
  }

  /* -------- navigation -------- */
  function back() {
    if (step === 4) return;
    if (step === 3) {
      setFormStep(1);
      setStep(2);
      return;
    }
    if (step === 2) {
      if (formStep === 1) {
        setFormStep(0);
        return;
      }
      setStep(1);
      return;
    }
    setStep((s) => Math.max(0, s - 1) as Step);
  }

  /* Sign-in comes straight back to the builder. The draft is on the server
     and the step is in localStorage, so someone sent away at checkout lands
     back on checkout with everything they wrote still there. */
  const signInHref = signInAvailable ? "/api/auth/google/start?next=%2F" : "/account";

  const fields: Field[] = occ?.fields ?? [];
  /* Is this design written to one named person?
     Twelve are; the Dussehra greeting is forwarded to a group and asks for
     no recipient at all. Read off the form rather than hard-coded, so the
     next broadcast design needs nothing here. */
  const addressed = fields.some((f) => f.id === "to");
  /* Gates the Next button on the first step. Without the `!addressed` this
     waits for a name the Dussehra form never asks for, and the button stays
     dead with nothing on screen explaining why. */
  const nameOk = !addressed || Boolean((data.to ?? "").trim());
  const basics = fields.filter((f) => f.id === "to" || f.id === "from");
  const rest = fields.filter((f) => f.id !== "to" && f.id !== "from");
  const showing = formStep === 0 ? basics : rest;

  const ctaLabel =
    step === 2
      ? formStep === 0
        ? nameOk
          ? "Aage chalo →"
          : "Naam likho to continue"
        : "Bana do!"
      : step === 3
        ? !account
          ? "Sign in to publish"
          : free
            ? busy
              ? "Publishing…"
              : "Free mein bana do"
            : !paymentsReady
              ? "Publishing opens soon"
              : busy
                ? "Confirming…"
                : `Pay ${formatInr(bill.totalPaise)} securely`
        : "Ek aur banao";

  return (
    <div className="stage">
      <div className="phone-wrap">
        <div className={`phone${step === 4 ? " party" : ""}`} id="phone">
          <header className="appbar">
            <span className="backslot">
              <button
                className="iconbtn"
                type="button"
                aria-label="Go back"
                onClick={back}
                hidden={step === 0}
              >
                ←
              </button>
            </span>
            <div className="appname">
              <span className="mark">
                <span className="e">e</span>
                <span className="word" lang="hi">
                  खुशी
                </span>
              </span>
              {/* Only on the opening screen. Somebody halfway through writing
                  a gift does not need a way off the site, and the appbar is
                  the one piece of chrome that is on every screen. */}
              {step === 0 ? (
                <a
                  className="iglink"
                  href="https://www.instagram.com/ashrobs_tech01"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {/* Drawn rather than an emoji or a hosted image: it has to
                      sit on the baseline next to 11px text, and it costs no
                      request. */}
                  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" focusable="false">
                    <rect
                      x="2.5"
                      y="2.5"
                      width="19"
                      height="19"
                      rx="5.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="2" />
                    <circle cx="17.6" cy="6.4" r="1.4" fill="currentColor" />
                  </svg>
                  @ashrobs_tech01
                </a>
              ) : null}
            </div>
            <span className={`saved${Date.now() - savedAt < 1600 ? " on" : ""}`} role="status">
              {savedAt ? (
                <>
                  <span aria-hidden="true">●</span> Saved
                </>
              ) : null}
            </span>

            {/* Signed in it is their initials and goes to their gifts; signed
                out it is a way in. Either way one button, always in the same
                place, never in the way of the flow. */}
            {account ? (
              <Link
                className="avatar"
                href="/account"
                aria-label={`Your account, ${account.name}`}
                title={account.name}
              >
                <span aria-hidden="true">{account.initials}</span>
              </Link>
            ) : (
              <Link className="avatar avatar-out" href={signInHref} aria-label="Sign in">
                {/* A drawn glyph, not an emoji: emoji render differently on
                    every phone and this one has to sit centred in a circle. */}
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  aria-hidden="true"
                  focusable="false"
                >
                  <circle
                    cx="12"
                    cy="8"
                    r="3.6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                  />
                  <path
                    d="M4.8 20c.9-3.6 3.7-5.6 7.2-5.6s6.3 2 7.2 5.6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                </svg>
              </Link>
            )}
          </header>

          <div
            className="track"
            role="progressbar"
            aria-label="Progress"
            aria-valuemin={0}
            aria-valuemax={STEPS}
            aria-valuenow={step + 1}
          >
            <span style={{ width: `${((step + 1) / STEPS) * 100}%` }} />
          </div>

          <div className="body">
            {/* ---------------- 1. WHO ---------------- */}
            {step === 0 && (
              <section className="screen on" aria-labelledby="h-who">
                <p className="step-label">Step 1 of 5</p>
                <h2 className="q" id="h-who">
                  Kiske liye banana hai?
                </h2>
                <p className="hint">Someone&apos;s about to have a very good day. Pick who.</p>

                {/* The free offer, said out loud where it can be seen — above
                    the cards, not in the small print under them. It is built
                    from what is actually still available to THIS person, so a
                    returning customer who has used both is not promised them
                    again and then refused at checkout. */}
                {freeLeft ? (
                  <div className="freebar">
                    {/* Not a gift box: the "Aise hi" card below already uses
                        one, and two of the same glyph on one screen makes this
                        strip look like a label belonging to that card. */}
                    <span className="freebar-gift" aria-hidden="true">
                      ✨
                    </span>
                    <span>
                      <b>Pehla site bilkul free</b>
                      {/* Dussehra's free version runs longer than the rest,
                          so this says "kam se kam" rather than quoting seven
                          as if it were the whole truth. The exact number for
                          the chosen design is on the checkout screen, read
                          off the plan itself. */}
                      <span className="freebar-sub">
                        Koi bhi design, kam se kam {freeDays} din live. Ek baar.
                      </span>
                    </span>
                  </div>
                ) : null}

                {/* The festival, while it is actually coming. It takes the
                    place the free strip sits in rather than stacking another
                    banner above the choices, and it is shown by a date so it
                    cannot be left up stale after the day. */}
                {festivals.map((f) => (
                  <button
                    key={f.occasionId}
                    type="button"
                    className="festbar"
                    /* Which festival this strip is for. There can be two at
                       once — mid-October 2026 has Dussehra a week out and
                       Chhath a month out — so neither the markup nor a test
                       can assume there is only one. */
                    data-festival={f.occasionId}
                    /* chooseOccasion, not setRel/setOcc/setStep by hand.
                       Those three only move the screen; chooseOccasion is
                       also what creates the draft on the server. Setting
                       the state directly put somebody on the form with no
                       draft behind it, and publishing then failed on "this
                       draft hasn't saved yet" with nothing they could do
                       about it — on the one entry point a festival has. */
                    onClick={() => {
                      const rel = FLOW.find((r) => r.id === "festival");
                      const occasion = rel?.occasions.find((o) => o.id === f.occasionId);
                      if (!rel || !occasion) return;
                      void chooseOccasion(rel, occasion);
                    }}
                  >
                    <span className="festbar-icon" aria-hidden="true">
                      {f.emoji}
                    </span>
                    <span className="festbar-text">
                      <b>{f.title}</b>
                      <span className="festbar-sub">
                        {f.sub}
                        {f.daysLeft > 0 ? ` — ${f.daysLeft} din baaki` : " — aaj hi hai"}
                        {festivalTerms[f.occasionId]?.freeDays
                          ? ` · free mein ${festivalTerms[f.occasionId]!.freeDays} din live`
                          : ""}
                      </span>
                    </span>
                    <span className="festbar-go" aria-hidden="true">
                      ›
                    </span>
                  </button>
                ))}

                <div className="choices">
                  {/* The festival is not a relationship, and listing it here
                      as well as in the strip above shows it twice. It is
                      reached through the strip, which appears only while the
                      festival is coming — so the whole thing arrives and
                      leaves together rather than leaving a dead row behind. */}
                  {FLOW.filter((r) => r.id !== "festival").map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className="choice"
                      onClick={() => {
                        setRel(r);
                        if (r.occasions.length === 1) void chooseOccasion(r, r.occasions[0]!);
                        else setStep(1);
                      }}
                    >
                      <span className="choice-emoji" aria-hidden="true">
                        {r.emoji}
                      </span>
                      <span className="choice-txt">
                        <span className="choice-name">{r.name}</span>
                        <span className="choice-sub">{r.sub}</span>
                      </span>
                      <span className="choice-go" aria-hidden="true">
                        ›
                      </span>
                    </button>
                  ))}
                </div>
                {/* The price is stated before any effort is asked for. */}
                <p className="hint" style={{ marginTop: "var(--s4)" }}>
                  Sites start at <b>{formatInr(cheapestPaidPaise())}</b>, all taxes included. Banao
                  free mein, pay only when you publish.{" "}
                  <Link className="legal-link" href="/legal/pricing" style={{ paddingLeft: 0 }}>
                    See all plans
                  </Link>
                </p>
              </section>
            )}

            {/* ---------------- 2. OCCASION ---------------- */}
            {step === 1 && rel && (
              <section className="screen on" aria-labelledby="h-occ">
                <p className="step-label">Step 2 of 5</p>
                <span className="crumb">
                  <span aria-hidden="true">{rel.emoji}</span> {rel.name}
                </span>
                <h2 className="q" id="h-occ">
                  {rel.title}
                </h2>
                <p className="hint">
                  Each one builds a completely different site. Those colours are the real thing.
                </p>
                <div className="choices">
                  {rel.occasions.map((o) => {
                    const pal = PALETTES[o.templateKey];
                    return (
                      <button
                        key={o.id}
                        type="button"
                        className="choice"
                        onClick={() => void chooseOccasion(rel, o)}
                      >
                        <span className="swatch" aria-hidden="true">
                          <i style={{ background: pal.pal[0] }} />
                          <i style={{ background: pal.pal[1] }} />
                          <u style={{ background: pal.pal[2], color: pal.pal[0] }}>{pal.label}</u>
                        </span>
                        <span className="choice-txt">
                          <span className="choice-name">{o.label}</span>
                          <span className="choice-sub">{o.sub}</span>
                        </span>
                        <span className="choice-go" aria-hidden="true">
                          ›
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ---------------- 3. FORM ---------------- */}
            {step === 2 && occ && palette && (
              <section className="screen on" aria-labelledby="h-form">
                <p className="step-label">Step 3 of 5 · {formStep + 1} of 2</p>
                <span className="crumb">
                  <span aria-hidden="true">{rel?.emoji}</span> {occ.label}
                </span>
                <h2 className="q" id="h-form">
                  {formStep === 0
                    ? addressed
                      ? "Naam bata do"
                      : "Apna naam bata do"
                    : data.to
                      ? `Ab ${data.to} ke baare mein`
                      : "Ab the personal part"}
                </h2>
                <p className="hint">
                  {formStep === 0
                    ? addressed
                      ? "Bas do naam. That's all for now."
                      : // One name, because this one goes to a whole group.
                        "Bas tumhara naam. That's all for now."
                    : "Sab optional hai. Tap a line to use it, then change it however you want."}
                </p>

                {formStep === 1 && (
                  <div className="privacy">
                    <span aria-hidden="true">🔒</span>
                    <span>Sirf tum dekh sakte ho — nothing is live until you publish it.</span>
                  </div>
                )}

                {formStep === 0 && <Preview data={data} templateKey={occ.templateKey} />}

                <div>
                  {showing.map((f) => (
                    <FieldView
                      key={f.id}
                      field={f}
                      value={data[f.id] ?? ""}
                      onChange={(v) => update(f.id, v)}
                    />
                  ))}
                </div>

                {formStep === 1 && (
                  <PhotoField
                    photoId={data.photoId ?? ""}
                    focus={data.photoFocus ?? ""}
                    templateKey={occ.templateKey}
                    draftId={draftId}
                    toName={(data.to ?? "").trim()}
                    onChange={(id) => update("photoId", id)}
                    onFocusChange={(f) => update("photoFocus", f)}
                  />
                )}

                {formStep === 1 && TEMPLATES[occ.templateKey].voice ? (
                  <VoiceField
                    value={voiceLang(data.voice)}
                    gender={voiceGender(data.voiceGender)}
                    toName={(data.to ?? "").trim()}
                    onChange={(v) => update("voice", v)}
                    onGenderChange={(g) => update("voiceGender", g)}
                  />
                ) : null}

                {formStep === 1 && <Preview data={data} templateKey={occ.templateKey} />}
              </section>
            )}

            {/* ---------------- 4. REVIEW & PAY ---------------- */}
            {step === 3 && occ && (
              <section className="screen on" aria-labelledby="h-pay">
                <p className="step-label">Step 4 of 5</p>
                <span className="crumb">
                  <span aria-hidden="true">{rel?.emoji}</span> {occ.label}
                </span>
                <h2 className="q" id="h-pay">
                  {free ? "Free mein bana do" : "Bas itna"}
                </h2>
                <p className="hint">
                  Site ban gayi.{" "}
                  {freePlan
                    ? "Take the free one, or publish it for a year."
                    : "One price, one time. Nothing renews and no card is kept."}
                </p>

                {/* One price, decided by the gift itself. The only choice
                    here is free-or-paid, and only where a free one exists. */}
                {freePlan && paidPlan ? (
                  <div role="group" aria-label="Free or a full year">
                    {[freePlan, paidPlan].map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        className="plan"
                        aria-pressed={takeFree === isFree(pl)}
                        onClick={() => setTakeFree(isFree(pl))}
                      >
                        <span className="plan-tick" aria-hidden="true">
                          ✓
                        </span>
                        <span className="plan-top">
                          <span className="plan-name">
                            {isFree(pl) ? "Try it free" : "Publish it"}
                          </span>
                          {/* The list price struck through beside what they
                              actually pay. Both shown, because a single
                              discounted number with no reference tells them
                              nothing, and a struck-through price that is
                              never charged to anyone would be a misleading
                              advertisement — this one is what the second
                              gift costs. */}
                          {/* Worked out from `pl`, the option being drawn —
                              NOT from the selected plan. Reading it off the
                              selection meant that while "Try it free" was
                              chosen the paid option showed its undiscounted
                              list price, because the selected plan was the
                              free one and free plans are never discounted.
                              Each row prices itself. */}
                          <span className="plan-price">
                            {isFree(pl) ? (
                              "Free"
                            ) : priceFor(pl.amountPaise, discountLeft) !== pl.amountPaise ? (
                              <>
                                <s className="plan-was">
                                  {formatInr(pl.amountPaise).replace(".00", "")}
                                </s>{" "}
                                {formatInr(priceFor(pl.amountPaise, discountLeft)).replace(".00", "")}
                              </>
                            ) : (
                              formatInr(pl.amountPaise).replace(".00", "")
                            )}
                          </span>
                        </span>
                        <span className="plan-live">
                          {pl.live}
                          {isFree(pl)
                            ? " · no card needed, one per person"
                            : ` · one-time${GST_APPLICABLE ? ", incl. GST" : ""}`}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="onlyprice">
                    <span className="onlyprice-amt">
                      {formatInr(bill.totalPaise).replace(".00", "")}
                    </span>
                    <span className="onlyprice-what">
                      {occ.label} · live for a year
                      {GST_APPLICABLE ? ", GST included" : ""}
                    </span>
                  </div>
                )}

                <div className="bill">
                  <h3>{free ? "What this costs" : "What you'll be charged"}</h3>
                  {/* The arithmetic has to work going down the column.
                      With a discount that means the first line is the LIST
                      price and the discount takes it down to the total —
                      showing the already-discounted figure and then
                      subtracting again gave "₹119, less ₹13, total ₹119",
                      which is the sort of bill nobody trusts. */}
                  <div className="bill-row">
                    <span>
                      {occ.label} — {(plan?.live ?? "").toLowerCase()}
                    </span>
                    <span>{formatInr(discounted ? listPaise : bill.basePaise)}</span>
                  </div>
                  {discounted ? (
                    <div className="bill-row sub">
                      <span>
                        Pehli baar — {FIRST_ORDER_DISCOUNT_PCT}% off
                      </span>
                      <span>−{formatInr(listPaise - payPaise)}</span>
                    </div>
                  ) : null}
                  {GST_APPLICABLE ? (
                    <div className="bill-row sub">
                      <span>
                        {discounted ? "of which GST" : "GST"} @ {GST_PERCENT_LABEL}
                      </span>
                      <span>{formatInr(bill.gstPaise)}</span>
                    </div>
                  ) : null}
                  <div className="bill-total">
                    <span>{free ? "Total" : "Total payable"}</span>
                    <span>{free ? "Free" : formatInr(bill.totalPaise)}</span>
                  </div>
                  <p className="bill-note">
                    {free
                      ? "Nothing is charged, now or later. No card is asked for and nothing renews."
                      : "All amounts in Indian Rupees (INR). This is the final amount — no delivery charge, no setup fee, and nothing renews automatically."}
                    {!free &&
                      (GST_APPLICABLE
                        ? " GST is included in the price shown."
                        : " No GST is charged on this sale.")}
                  </p>
                </div>

                <div
                  className="paymodes"
                  role="group"
                  aria-label="Accepted payment methods"
                  hidden={free}
                >
                  <span className="paymode">UPI</span>
                  <span className="paymode">Cards</span>
                  <span className="paymode">Net banking</span>
                  <span className="paymode">Wallets</span>
                </div>

                {!account ? (
                  <div className="signin-gate">
                    <p>
                      <b>
                        {needsSignIn
                          ? "Almost there — sign in to publish"
                          : "You'll sign in to publish"}
                      </b>
                    </p>
                    <p>
                      Your gift is saved. Signing in is what puts your name on it, keeps it in one
                      place you can come back to, and lets us send the receipt.
                    </p>
                    <a className="btn btn-primary" href={signInHref}>
                      Continue with Google
                    </a>
                    {!signInAvailable ? (
                      <p className="helper">Signing in is not switched on yet on this site.</p>
                    ) : null}
                  </div>
                ) : null}

                <p className="err" role="alert" hidden={!canPublish}>
                  {payErr ? (
                    <>
                      <span aria-hidden="true">⚠</span> {payErr}
                    </>
                  ) : null}
                </p>

                {pending ? (
                  <div className="note paywait" role="status">
                    <b>Your payment has gone through.</b> The bank is still confirming it with us, which
                    occasionally takes a few minutes. Nothing more is needed from you — the gift publishes on
                    its own, whether or not you keep this page open.
                    <br />
                    Your order reference is <code>{pending}</code>.{" "}
                    <a href="/account">Open your account</a> to find the link; it appears there as soon as the
                    gift is live. If it has not appeared within an hour, write to us with that reference.
                  </div>
                ) : null}

                <div className={`consent${payErr && !agreed ? " bad" : ""}`} hidden={!canPublish}>
                  <input
                    type="checkbox"
                    id="agree"
                    ref={agreeRef}
                    checked={agreed}
                    onChange={(e) => {
                      setAgreed(e.target.checked);
                      if (e.target.checked) setPayErr("");
                    }}
                  />
                  <div>
                    {/* The links sit beside the label, never inside it: a button
                        inside a <label> forwards its click to the checkbox, so
                        opening the Terms would silently tick "I agree". */}
                    <label htmlFor="agree">
                      I have read and agree to the Terms &amp; Conditions, the Cancellation &amp;
                      Refunds policy and the Privacy Policy.
                    </label>
                    <div className="consent-links">
                      {/* New tab on purpose: reading a policy must not cost
                          someone their place in checkout. The footer links
                          below stay in-tab — nobody is mid-task there. */}
                      {(
                        [
                          ["terms", "Read Terms"],
                          ["refunds", "Read Refunds"],
                          ["privacy", "Read Privacy"],
                        ] as const
                      ).map(([slug, label]) => (
                        <a
                          key={slug}
                          className="legal-link"
                          href={`/legal/${slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {label}
                          <span className="vh"> (opens in a new tab)</span>
                        </a>
                      ))}
                    </div>
                  </div>
                </div>

                {!paymentsReady && !free ? (
                  <div className="demo">
                    <span aria-hidden="true">🔒</span>
                    <span>
                      <b>Paid plans aren&apos;t open yet.</b> We&apos;re finishing payment setup —
                      but the free option above works right now. Write to {supportEmail} and
                      we&apos;ll tell you the day the rest opens.
                    </span>
                  </div>
                ) : free || !testMode ? null : (
                  <div className="demo">
                    <span aria-hidden="true">⚠</span>
                    <span>
                      <b>Test mode.</b> No gateway is called and no money moves. The payment is
                      settled through the real signed-webhook path so the rest of the flow is
                      exactly what runs live.
                    </span>
                  </div>
                )}
              </section>
            )}

            {/* ---------------- 5. DONE ---------------- */}
            {step === 4 && paid && (
              <section className="screen on" aria-labelledby="h-done">
                <div className="party-wrap">
                  <span className="big-emoji" aria-hidden="true">
                    🎉
                  </span>
                  <p className="step-label" style={{ color: "var(--mint-br)" }}>
                    Ho gaya!
                  </p>
                  {/* "It's ready for Meera" on a letter. A greeting with no
                      recipient would leave that heading dangling over an
                      empty line, so it says what is ready instead. */}
                  <h2 className="q" id="h-done">
                    {addressed ? "It's ready for" : "It's ready to send"}
                  </h2>
                  {addressed ? <p className="party-name">{data.to}</p> : null}
                  {/* Where the link lives afterwards, said at the one moment
                      it is needed. Without this line the only copy is the one
                      in their clipboard, and closing the tab feels like losing
                      the thing they just paid for. */}
                  <p className="hint">
                    Nobody has seen it but you. Open it once to check, then send it. It is saved to{" "}
                    <Link href="/account" style={{ color: "var(--mint-br)", fontWeight: 600 }}>
                      your account
                    </Link>{" "}
                    — come back for it whenever you like.
                  </p>

                  <div className="linkbox">
                    <code>{`${typeof window !== "undefined" ? window.location.origin : ""}/g/${paid.slug}`}</code>
                    <button
                      className="copy"
                      type="button"
                      onClick={() => {
                        void navigator.clipboard
                          .writeText(`${window.location.origin}/g/${paid.slug}`)
                          .catch(() => undefined);
                      }}
                    >
                      Copy
                    </button>
                  </div>

                  <div className="sendrow">
                    <a
                      className="sendbtn"
                      href={`/g/${paid.slug}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <span aria-hidden="true">👀</span>
                      <span>
                        Open it yourself first
                        <small>Check it before anyone else sees it</small>
                      </span>
                    </a>
                    <a
                      className="sendbtn"
                      href={`https://wa.me/?text=${encodeURIComponent(`${typeof window !== "undefined" ? window.location.origin : ""}/g/${paid.slug}`)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <span aria-hidden="true">💬</span>
                      <span>
                        Send on WhatsApp
                        <small>Opens with the link ready</small>
                      </span>
                    </a>
                  </div>

                  <div className="receipt">
                    <div className="receipt-row">
                      <span>Order</span>
                      <b>{paid.ref}</b>
                    </div>
                    <div className="receipt-row">
                      <span>Invoice</span>
                      <b>{paid.invoiceNo ?? "—"}</b>
                    </div>
                    <div className="receipt-row">
                      <span>Paid</span>
                      <b>{formatInr(paid.amountPaise)}</b>
                    </div>
                  </div>
                </div>
              </section>
            )}

            <footer className="legal">
              {LEGAL_NAV.map((n) => (
                <Link key={n.slug} className="legal-link" href={`/legal/${n.slug}`}>
                  {n.title}
                </Link>
              ))}
            </footer>
          </div>

          {/* No dock on the occasion screen: picking an occasion IS the action,
              so a Continue button there was enabled and did nothing when
              pressed — a dead control, which is worse than no control. */}
          {step > 1 && step < 4 ? (
            <div className="dock">
              <button
                className="btn btn-primary"
                type="button"
                disabled={
                  (step === 2 && formStep === 0 && !nameOk) || busy || (step === 3 && !canPublish)
                }
                onClick={() => {
                  if (step === 2) {
                    if (formStep === 0) {
                      setFormStep(1);
                    } else {
                      void flushSave(draftId, data);
                      setStep(3);
                    }
                    return;
                  }
                  if (step === 3) void pay();
                }}
              >
                {ctaLabel}
              </button>
              {step === 2 && formStep === 1 ? (
                <button
                  className="skip"
                  type="button"
                  onClick={() => {
                    void flushSave(draftId, data);
                    setStep(3);
                  }}
                >
                  Baad mein likhunga — skip for now
                </button>
              ) : null}
            </div>
          ) : null}

          {step === 4 ? (
            <div className="dock">
              <button
                className="btn btn-gold"
                type="button"
                onClick={() => {
                  setStep(0);
                  setRel(null);
                  setOcc(null);
                  setData({});
                  draftIdRef.current = null;
                  setDraftId(null);
                  setPaid(null);
                  setPending("");
                  setAgreed(false);
                  setFormStep(0);
                }}
              >
                Ek aur banao
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

/**
 * Which language the gift speaks in.
 *
 * Not whether — every gift speaks now, and the person who opens it hears
 * the first line without having to find anything. So this is a choice of
 * two, with no way to skip it: a blank here would be a gift that talks in
 * whichever language the default happens to be, chosen by nobody.
 */
function VoiceField({
  value,
  gender,
  toName,
  onChange,
  onGenderChange,
}: {
  value: VoiceLang;
  gender: VoiceGender;
  toName: string;
  onChange: (v: VoiceLang) => void;
  onGenderChange: (g: VoiceGender) => void;
}) {
  const who = toName || "they";
  const Who = who === "they" ? "They" : who;
  return (
    <div className="field">
      <label id="voice-label">Awaaz kis bhasha mein?</label>
      <div className="chips" role="group" aria-labelledby="voice-label">
        {VOICE_CHOICES.map((c) => (
          <button
            key={c.id}
            type="button"
            className="chip"
            aria-pressed={value === c.id}
            onClick={() => onChange(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <label id="voice-gender-label" style={{ marginTop: "var(--s4)" }}>
        Aur kis aawaz mein?
      </label>
      <div className="chips" role="group" aria-labelledby="voice-gender-label">
        {VOICE_GENDERS.map((c) => (
          <button
            key={c.id}
            type="button"
            className="chip"
            aria-pressed={gender === c.id}
            onClick={() => onGenderChange(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <p className="helper">
        The gift reads itself out — what to tap, the cards, the candles, the
        parcel. It starts on its own when {who === "they" ? "they" : who} open{who === "they" ? "" : "s"} the
        link. {Who} can mute it with the speaker button, or switch language, at
        any time.
      </p>
      {/* Said plainly rather than discovered. The voices belong to the
          phone that opens the gift — we cannot send one with it — so this
          leans the choice rather than guaranteeing it, and a phone with
          only one Hindi voice installed will use that one. Promising a
          man's voice and delivering a woman's is a complaint; saying so
          here is not. */}
      <p className="helper">
        Aawaz unke phone ki hoti hai, isliye yeh ek preference hai — jis phone
        mein sirf ek hi awaaz ho, wahi bolegi.
      </p>
    </div>
  );
}

/**
 * A glimpse of the gift, in the design's own colours.
 *
 * It was called "Live preview", which it is not: it shows no layout and none
 * of the pages, so people went looking for their gift here, did not find it,
 * and concluded the thing was broken. A box that promises a preview and shows
 * a colour swatch is worse than one that promises a glimpse and shows a
 * glimpse, so it now says what it is and shows rather more — the names, the
 * lines they have written, and the photograph in its real frame.
 */
function Preview({ data, templateKey }: { data: Data; templateKey: keyof typeof PALETTES }) {
  const pal = PALETTES[templateKey];
  const to = (data.to ?? "").trim();
  const from = (data.from ?? "").trim();

  /* Each design repeats a different field — memories, vows, powers, notes.
     Reading the name from the registry keeps this working for an eleventh
     template without a second list to maintain. */
  const written = lines(data[TEMPLATES[templateKey].listField]);
  const shown = written.slice(0, 3);

  const photoId = (data.photoId ?? "").trim();
  const frame = photoFrame(templateKey);
  const spot = parseFocus(data.photoFocus);

  return (
    <div className="preview">
      <div className="preview-top">
        <span className="dot3" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>{" "}
        Ek jhalak
      </div>
      <div className="preview-body" style={{ background: pal.pal[0] }} aria-live="polite">
        {photoId ? (
          <div
            className={`preview-photo${frame.round ? " round" : ""}`}
            style={{ aspectRatio: frame.aspect, borderColor: pal.pal[2] }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/p/${photoId}`} alt="" style={{ objectPosition: `${spot.x}% ${spot.y}%` }} />
          </div>
        ) : null}
        <div className="preview-eyebrow" style={{ color: pal.pal[2] }}>
          {pal.label}
        </div>
        {/* "Meera ke liye" on a letter. A broadcast has nobody to name, and
            "Unke liye" over a greeting meant for a whole group reads as a
            blank somebody forgot to fill in — so it shows the greeting. */}
        <div className="preview-title" style={{ color: pal.pal[1] }}>
          {TEMPLATES[templateKey].toName ? (to ? `${to} ke liye` : "Unke liye") : "Sabke liye"}
        </div>
        <div className="preview-sub" style={{ color: pal.ink }}>
          {from ? `— ${from}` : "building as you type…"}
        </div>
        {shown.length ? (
          <ul className="preview-lines" style={{ color: pal.ink }}>
            {shown.map((line, i) => (
              <li key={i} style={{ borderColor: pal.pal[2] }}>
                {line}
              </li>
            ))}
            {written.length > shown.length ? (
              <li className="more" style={{ borderColor: "transparent" }}>
                + {written.length - shown.length} more
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
      {/* Said plainly, because the old label implied otherwise and people
          went hunting for a full site that was never there. */}
      <p className="preview-foot">Colours, naam aur photo. The whole site opens once you publish it.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** The longest edge anything is uploaded at. Matches MAX_EDGE_PX on the server. */
const MAX_EDGE = 1600;
const MAX_BYTES = 3 * 1024 * 1024;

/**
 * Decodes a chosen file into something canvas can draw.
 *
 * `imageOrientation: "from-image"` is the part that matters. A photo taken
 * holding the phone sideways is stored the wrong way up with an EXIF tag
 * saying "rotate this" — and the server throws that tag away with the rest
 * of the metadata. So the rotation has to be baked into the pixels here, or
 * a portrait photo arrives on its side with nothing left to explain why.
 */
async function decodeImage(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      /* Safari has been late to the option; fall through to the <img> path,
         where the browser applies EXIF orientation by default anyway. */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("decode"));
      img.src = url;
    });
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

/**
 * Redraws the photo at a sane size and re-encodes it as a JPEG.
 *
 * Drawing to a canvas and reading it back produces a brand new file built
 * only from pixels: no EXIF, no GPS, no camera model, no timestamp, nothing
 * the original carried. The server strips metadata again on arrival because
 * it cannot trust this ran — but doing it here means the coordinates never
 * leave the phone in the first place, which is the better place to stop them.
 */
async function shrinkToJpeg(file: File): Promise<Blob> {
  const src = await decodeImage(file);
  const w = "width" in src ? src.width : 0;
  const h = "height" in src ? src.height : 0;
  if (!w || !h) throw new Error("That file isn't an image we can read.");

  const scale = Math.min(1, MAX_EDGE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn't process that photo.");
  ctx.drawImage(src as CanvasImageSource, 0, 0, canvas.width, canvas.height);
  if ("close" in src) src.close();

  for (const quality of [0.82, 0.7, 0.58]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob) throw new Error("Your browser couldn't process that photo.");
    if (blob.size <= MAX_BYTES) return blob;
  }
  throw new Error("That photo is too detailed to upload. Try a smaller one.");
}

/**
 * The one optional photograph.
 *
 * Optional is the whole design: leave it alone and every template renders
 * exactly as it did before photos existed. There is one slot, not a gallery,
 * because one picture is what these designs have room for — and because one
 * per gift is a number a person can actually look at if someone reports it.
 */
function PhotoField({
  photoId,
  focus,
  templateKey,
  draftId,
  toName,
  onChange,
  onFocusChange,
}: {
  photoId: string;
  /** "x y" as percentages, or empty for the default. */
  focus: string;
  templateKey: string;
  draftId: string | null;
  toName: string;
  onChange: (id: string) => void;
  onFocusChange: (focus: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [localSrc, setLocalSrc] = useState<string>("");
  const [dragging, setDragging] = useState(false);

  const src = localSrc || (photoId ? `/p/${photoId}` : "");
  const frame = photoFrame(templateKey);
  const spot = parseFocus(focus);

  /**
   * Dragging moves the photograph behind a fixed window, so the gesture is
   * the opposite of moving a cursor: pulling the picture down has to reveal
   * what was above it. Movement is scaled to the frame, which keeps a small
   * phone-sized frame from feeling twitchy.
   */
  function moveBy(dx: number, dy: number) {
    const box = frameRef.current?.getBoundingClientRect();
    if (!box) return;
    const nx = spot.x - (dx / box.width) * 100;
    const ny = spot.y - (dy / box.height) * 100;
    onFocusChange(formatFocus(nx, ny));
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!src) return;
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDragging(true);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    e.preventDefault();
    moveBy(e.movementX, e.movementY);
  }

  function endDrag(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    (e.target as Element).releasePointerCapture?.(e.pointerId);
    setDragging(false);
  }

  /** Arrow keys do the same job for anyone not using a pointer. */
  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? 10 : 2;
    const moves: Record<string, [number, number]> = {
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
    };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    onFocusChange(formatFocus(spot.x - m[0], spot.y - m[1]));
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    setErr("");
    setBusy(true);
    const previous = photoId;
    try {
      const blob = await shrinkToJpeg(file);
      const res = await fetch(`/api/photos${draftId ? `?draftId=${draftId}` : ""}`, {
        method: "POST",
        headers: { "content-type": "image/jpeg" },
        body: blob,
      });
      const json = (await res.json()) as { id?: string; error?: { message?: string } };
      if (!res.ok || !json.id)
        throw new Error(json.error?.message ?? "That didn't upload. Try again.");

      setLocalSrc(URL.createObjectURL(blob));
      onChange(json.id);
      // Only once the replacement is safely stored. Deleting first would
      // lose the old photo if the upload failed halfway.
      if (previous) void fetch(`/api/photos/${previous}`, { method: "DELETE" }).catch(() => {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : "That didn't upload. Try again.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function remove() {
    const id = photoId;
    setLocalSrc("");
    onChange("");
    setErr("");
    if (id) void fetch(`/api/photos/${id}`, { method: "DELETE" }).catch(() => {});
  }

  return (
    <div className="field">
      <label htmlFor="f_photo">
        Ek photo bhi?<span className="opt"> · optional</span>
      </label>

      <input
        id="f_photo"
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/*"
        className="vh"
        onChange={(e) => void pick(e.target.files?.[0])}
      />

      {src ? (
        <div className="photo-picked">
          {/* The real frame this design uses — same proportions, same oval
              where there is one. Anything smaller or squarer would show a
              crop that is not the one that gets published. */}
          <div
            ref={frameRef}
            className={`photo-frame${frame.round ? " round" : ""}${dragging ? " dragging" : ""}`}
            style={{ aspectRatio: frame.aspect }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={onKeyDown}
            role="slider"
            tabIndex={0}
            aria-label="Drag to choose which part of the photo shows"
            aria-valuetext={`Showing ${spot.x} percent across, ${spot.y} percent down`}
            aria-valuenow={spot.y}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={toName ? `The photo you chose for ${toName}` : "The photo you chose"}
              style={{ objectPosition: `${spot.x}% ${spot.y}%` }}
              draggable={false}
            />
          </div>
          <div className="photo-side">
            <b>This is how it will look</b>
            <span>Drag the photo to choose what shows. This is the exact frame this design uses.</span>
            <div className="photo-acts">
              <button
                type="button"
                className="ghostbtn"
                onClick={() => inputRef.current?.click()}
                disabled={busy}
              >
                {busy ? "Working…" : "Change"}
              </button>
              <button type="button" className="ghostbtn danger" onClick={remove} disabled={busy}>
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="photo-drop"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          <span aria-hidden="true">📷</span>
          <span>
            <b>{busy ? "Working…" : "Add one photo"}</b>
            <span>
              {toName ? `One picture of ${toName}, ` : "One picture, "}
              placed where this design has room for it.
            </span>
          </span>
        </button>
      )}

      <p className="err" role="alert" hidden={!err}>
        {err ? (
          <>
            <span aria-hidden="true">⚠</span> {err}
          </>
        ) : null}
      </p>

      <p className="helper">
        Just one, and only if you want one — skip it and the site looks exactly as it should. We
        resize it on your phone and remove the location, date and camera details before it ever
        reaches us.
      </p>
    </div>
  );
}

function FieldView({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: string;
  onChange: (v: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = `f_${field.id}`;
  /* Which register the suggestions are in. Plain by default, always: the
     looser set is an option somebody reaches for, never one they have to
     delete. Per field, and not remembered between gifts — the same person
     writes to a mate one day and their mother the next. */
  const [masti, setMasti] = useState(false);
  const hasMasti = Boolean(field.mastiStarters?.length);
  const starters = (masti && hasMasti ? field.mastiStarters : field.starters) ?? [];

  if (field.kind === "chips") {
    return (
      <div className="field">
        <label>{field.label}</label>
        <div className="chips" role="group" aria-label={field.label}>
          {(field.options ?? []).map((opt) => (
            <button
              key={opt}
              type="button"
              className="chip"
              aria-pressed={value === opt}
              onClick={() => onChange(opt)}
            >
              {opt}
            </button>
          ))}
        </div>
        {field.help ? <p className="helper">{field.help}</p> : null}
      </div>
    );
  }

  return (
    <div className="field">
      <label htmlFor={id}>
        {field.label}
        {field.required ? null : <span className="opt"> · optional</span>}
      </label>

      {field.kind === "long" ? (
        <textarea
          id={id}
          ref={ref}
          value={value}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          id={id}
          type={field.kind === "date" ? "date" : "text"}
          value={value}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}

      {field.help ? <p className="helper">{field.help}</p> : null}

      {field.starters ? (
        <div className="starters">
          <p>Samajh nahi aa raha kya likhein? Tap one to use it:</p>

          {/* Two registers, on the designs where the reader is a peer. Not
              offered at all on the ones written to a parent or an elder
              sibling — see mastiStarters in flow.ts. */}
          {hasMasti ? (
            <div className="tones" role="group" aria-label="Kis tarah ka?">
              <button
                type="button"
                className="tone"
                aria-pressed={!masti}
                onClick={() => setMasti(false)}
              >
                Seedha
              </button>
              <button
                type="button"
                className="tone"
                aria-pressed={masti}
                onClick={() => setMasti(true)}
              >
                Masti
              </button>
            </div>
          ) : null}

          {starters.map((line) => (
            <button
              key={line}
              type="button"
              className="starter"
              onClick={() => {
                const cur = value.trim();
                onChange(cur ? `${cur}\n${line}` : line);
                ref.current?.focus();
              }}
            >
              <b>+</b> {line}
            </button>
          ))}
        </div>
      ) : null}

      {field.kind === "long" && lines(value).length > 0 ? (
        <p className="helper">
          {lines(value).length} {lines(value).length === 1 ? "line" : "lines"} so far — each one
          becomes its own moment on the site.
        </p>
      ) : null}
    </div>
  );
}
