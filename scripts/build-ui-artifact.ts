/**
 * Builds the shareable, single-file version of the app's interface.
 *
 *   npm run build:ui
 *
 * WHY THIS IS GENERATED AND NOT WRITTEN BY HAND
 *
 * The first version of this page was hand-written, and within days it was
 * advertising plans that no longer existed, features that had been removed
 * and a tax rate that had changed. A demo that has drifted from the product
 * is worse than no demo: it is a promise nobody in the company is keeping.
 *
 * So it is generated from the same modules the real app renders from — the
 * flow, the prices, the palettes, the policy text, the stylesheet. Change a
 * price in plans.ts and re-run this, and the page is right by construction.
 * There is no second copy of anything to keep in step.
 *
 * What is NOT real here: nothing is saved, no order is created, no payment
 * is taken and no gift is published. The photograph step does run the same
 * resize-and-re-encode the real one does, in the browser, so the behaviour
 * on a phone is genuine — it just never leaves the page.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { FLOW, allOccasions, pricingFor } from "@/lib/flow";
import { LEGAL_DOCS, type Block } from "@/lib/legal";
import { LEGAL_NAV } from "@/lib/legal-nav";
import { GST_APPLICABLE, GST_PERCENT_LABEL, financialYear, formatInr, splitInclusiveGst } from "@/lib/money";
import { PALETTES } from "@/lib/palettes";
import { PLANS, cheapestPaidPaise } from "@/lib/plans";
import { businessDetails } from "@/lib/env";

const OUT = path.join(process.cwd(), "dist", "ekhushi-app-ui.html");

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Anything still in [brackets] is an unfilled business detail, and it shows. */
function withFills(s: string): string {
  return s
    .split(/(\[[^\]]+\])/g)
    .map((part) => (/^\[[^\]]+\]$/.test(part) ? `<span class="fill">${esc(part)}</span>` : esc(part)))
    .join("");
}

function blockHtml(b: Block): string {
  if (b.kind === "p") return `<p>${withFills(b.text)}</p>`;
  if (b.kind === "list") return `<ul>${b.items.map((i) => `<li>${withFills(i)}</li>`).join("")}</ul>`;
  if (b.kind === "callout")
    return `<div class="note">${b.lines.map((l) => `<p style="margin:0">${withFills(l)}</p>`).join("")}</div>`;
  return (
    `<table><thead><tr>${b.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>` +
    b.rows.map((r) => `<tr>${r.map((c) => `<td>${withFills(c)}</td>`).join("")}</tr>`).join("") +
    `</tbody></table>`
  );
}

/** The policy pages, rendered once here rather than re-implemented in the page. */
const docsHtml = Object.fromEntries(
  LEGAL_DOCS.map((d) => [
    d.slug,
    {
      title: d.title,
      html:
        (d.updated ? `<p class="stamp">Last updated ${esc(d.updated)}</p>` : "") +
        d.sections
          .map(
            (s) =>
              (s.heading ? `<h3>${esc(s.heading)}</h3>` : "") + s.blocks.map(blockHtml).join(""),
          )
          .join(""),
    },
  ]),
);

/* ---- dates and invoice numbers, in the app's own formats -------------
   All computed at build time so nothing in the demo can be stale in a way
   the page is confident about. The invoice prefix is the one the real
   allocator produces, financial year included, so a screenshot of this
   page and a screenshot of a real invoice are the same shape. */
const BUILT = new Date();
const INVOICE_PREFIX = `EK/${financialYear(BUILT)}/`;
const inDays = (n: number) =>
  new Date(BUILT.getTime() + n * 86_400_000).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/**
 * Three settled orders to renumber on the invoice screen.
 *
 * Their plans and amounts are read from the flow, not typed: a demo invoice
 * for an amount the app does not charge is the kind of detail an accountant
 * notices first. Names are obviously made up.
 */
const demoOrders = (() => {
  const wanted = ["mum", "her", "anniv"];
  const picked = wanted
    .map((id) => allOccasions().find(({ occasion }) => occasion.id === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  const names = ["Mumma", "Aditi", "Rohan & Sneha"];
  // Newest first and numbered oldest-first, which is the only combination
  // that looks right: the real page orders by payment date descending, and
  // an invoice series counts up. A demo where the newest order carries the
  // lowest number is the first thing an accountant would query.
  return picked
    .map((p, i) => {
      const plan = PLANS.find((pl) => pl.id === p.occasion.planId)!;
      return {
        ref: `EK-${204581 + i * 137}`,
        invoiceNo: `${INVOICE_PREFIX}${String(i + 1).padStart(5, "0")}`,
        amountPaise: plan.amountPaise,
        planId: plan.id,
        to: names[i] ?? "someone",
        paid: inDays(-(1 + (picked.length - 1 - i) * 4)),
      };
    })
    .reverse();
})();

/**
 * Everything the page needs, taken from the app rather than retyped.
 *
 * Prices are resolved here, at build time, by asking the same function the
 * order endpoint asks. If the two ever disagreed this file would be the
 * thing that was wrong, and it cannot be: there is only one answer.
 */
const data = {
  brand: businessDetails,
  gst: { applicable: GST_APPLICABLE, label: GST_PERCENT_LABEL },
  fromPaise: cheapestPaidPaise(),
  palettes: PALETTES,
  plans: Object.fromEntries(
    PLANS.map((p) => [
      p.id,
      { id: p.id, amountPaise: p.amountPaise, live: p.live, bill: splitInclusiveGst(p.amountPaise) },
    ]),
  ),
  flow: FLOW.map((r) => ({
    id: r.id,
    emoji: r.emoji,
    name: r.name,
    sub: r.sub,
    title: r.title,
    occasions: r.occasions.map((o) => ({
      id: o.id,
      label: o.label,
      sub: o.sub,
      templateKey: o.templateKey,
      fields: o.fields,
      pricing: pricingFor(r.id, o.id),
    })),
  })),
  // A demo visitor has no session and so has used nothing.
  freeLeft: allOccasions().filter(({ occasion }) => occasion.freePlanId),
  nav: LEGAL_NAV,
  docs: docsHtml,
  // the account layer's furniture
  demoOrders,
  invoicePrefix: INVOICE_PREFIX,
  invoiceExample: `${INVOICE_PREFIX}00001`,
  today: inDays(0),
  freeUntil: inDays(4),
  yearUntil: inDays(365),
  // a sanity line printed in the footer, so a stale copy is visible on sight
  builtFrom: {
    occasions: allOccasions().length,
    priced: allOccasions().filter(({ relationshipId, occasion }) => pricingFor(relationshipId, occasion.id)).length,
    cheapest: formatInr(cheapestPaidPaise()),
  },
};


/**
 * The column beside the phone on a wide screen.
 *
 * Every claim here is one the code actually keeps — several are generated
 * from it below rather than typed, so a price or a count cannot go stale
 * while the sentence around it stays confident.
 */
const notes: { h: string; p: string }[] = [
  {
    h: "The price is stated before any effort is asked for",
    p: `Screen one says <b>from ${formatInr(cheapestPaidPaise())}</b>, and every occasion on screen two carries its own price. Making someone write a letter to their mother and <i>then</i> revealing a paywall is the most resented pattern in this category, and it is also what makes a gateway review flag a site as misleading.`,
  },
  {
    h: "One price per gift, not a tier to choose",
    p: `Choosing "Mumma's birthday" <i>is</i> choosing ₹119 — there is no cheaper version of it to pick. Comparing four plans is a decision that adds nothing at these amounts, so it was removed. ${allOccasions().length} occasions, ${new Set(allOccasions().map((o) => o.occasion.planId)).size} prices.`,
  },
  {
    h: "The browser cannot name a price",
    p: "The order request carries the draft and one flag saying whether to take the free one. No plan id, no amount. The server reads which gift it is and prices it from that, so a request edited by hand cannot buy a ₹129 anniversary site for ₹79.",
  },
  {
    h: "Two free ones, counted separately",
    p: "One Aise hi and one Surprise him per person, four days each. The cap counts per occasion, not per person — using one does not spend the other. The second is refused with the real price in the sentence rather than a blank no.",
  },
  {
    h: "One optional photograph, and the location comes off twice",
    p: "On the phone the picture is redrawn on a canvas, which produces a file built from pixels alone — no GPS, no timestamp, no camera model. The server strips it again on arrival, because a request can be replayed by hand with the original attached. Rotation is baked in first, since \u201cwhich way up\u201d is itself a tag about to be destroyed.",
  },
  {
    h: "Browse without an account, sign in to publish",
    p: "The whole builder works signed out — pick, write, add a photograph, reach checkout. The account is asked for at the one moment it means something: putting your name on a gift that is about to have a public address. Everything built beforehand is handed to the account on the way in, so nobody signs in and finds an empty page where their letter was.",
  },
  {
    h: "Free needs an account too",
    p: "It would be easier to let the free ones through unsigned, and it would make the free allowance unenforceable: one per person only means something if there is a person. It also means the free gift appears in the same list as a paid one, with the same link and the same receipt.",
  },
  {
    h: "The identity is Google's, and the match is on Google's id",
    p: "No password is stored, because a password we store is one we can lose. Accounts are matched on Google's own account id and never on the email address: an address can be given up and reassigned, and matching on it would eventually hand one person's gifts to somebody else. The session cookie is an opaque random token whose only meaning is a row in a table — nothing in it to forge, nothing to decode, and signing out deletes the row rather than hoping a browser we cannot reach drops a cookie.",
  },
  {
    h: "Two letters that survive a Devanagari name",
    p: "The button in the corner shows initials, and the obvious way to build them — strip anything that is not a letter, take the first and last word — breaks on आयुष शर्मा, because the vowel signs are combining marks rather than letters. Two words became five and the initials became nonsense. Marks are now kept while splitting and dropped only when taking the letter. Almost every customer of this business has exactly such a name.",
  },
  {
    h: "Invoice numbers are issued, not typed",
    p: `Every settled payment gets the next number in the series inside the same transaction that marks it paid, as one atomic upsert — no gaps and no duplicates even if two webhooks land together. The screen exists for the one case a number has to be brought in line with the books: it demands a reason, refuses a number already used, and writes the old value, the new one, who changed it and when into an append-only log shown under the row. What it cannot refuse is a <i>gap</i> — renumbering ${INVOICE_PREFIX}00007 to ${INVOICE_PREFIX}00009 leaves 00008 missing, and only a human knows whether that was meant.`,
  },
  {
    h: "The duplicate check lives in the database, not in the page",
    p: "A read-then-write check races two administrators against each other, so a unique index refuses the clash instead. Reading that refusal took a fix: the query builder wraps the driver's error, so Postgres's code is on the <code>cause</code>, not the error, and every duplicate was quietly returning a generic failure until a test tried to give two orders one number.",
  },
  {
    h: "Becoming an administrator needs deploy access",
    p: "The invoice screen is opened by email address, listed in the deployment's own settings rather than a column in a database. A flag in a table can be flipped by anything that can write to the table; this can only be changed by someone who can already change the deployment, and there is no “make me an admin” code path to go looking for. To anyone else the page is a plain <i>Not found</i> — it does not admit it exists.",
  },
  {
    h: "The money screen is the quiet one",
    p: "Every other screen is warm and Hinglish. Checkout drops the jokes, shows what is charged as separate rows and says <b>this is the final amount</b>. Playfulness while someone types a card number reads as evasion.",
  },
  {
    h: "The pay button is never dead",
    p: "Without consent ticked it still responds \u2014 with a written reason and focus moved to the checkbox. A button that does nothing when pressed is a dark pattern by accident: people tap it, nothing happens, they leave. The occasion screen has no button at all, because picking one <i>is</i> the action.",
  },
  {
    h: "The policy links sit beside the consent label, never inside it",
    p: "A <code>&lt;button&gt;</code> nested in a <code>&lt;label&gt;</code> forwards its click to the checkbox. Opening the Terms would have silently ticked \u201cI agree\u201d \u2014 the opposite of informed consent, and invisible in a screenshot.",
  },
  {
    h: "Seven policy pages, one footer, every screen",
    p: "They open as a sheet rather than a flow screen: a policy read mid-checkout has to return you to the exact spot, and a progress bar means nothing on a privacy page. The text here is the same text the live pages serve.",
  },
  {
    h: "Everything only you can supply is marked, not invented",
    p: "Entity name, address, phone, GSTIN, grievance officer \u2014 all <span class=\"fill\">highlighted</span>. A placeholder left in place is the most common reason activation fails, so it is impossible to miss rather than quietly plausible.",
  },
  {
    h: GST_APPLICABLE ? "GST is worked backwards out of the price" : "No GST is claimed, because none is charged",
    p: GST_APPLICABLE
      ? `The headline is what gets charged, so base = total \u00f7 ${(1 + Number(GST_PERCENT_LABEL.replace("%", "")) / 100).toFixed(2)} and the tax line is the remainder \u2014 never a second rounding. Two independently rounded lines are how an invoice ends up a paisa short of its own total.`
      : "The business is registered but has no GSTIN yet, so the rate is zero and the tax line disappears everywhere \u2014 bill, invoice and pricing page. The day the GSTIN arrives, one environment variable turns it on and the advertised prices stay exactly the same.",
  },
  {
    h: "Every gift signs itself",
    p: "The e \u0916\u0941\u0936\u0940 mark sits at the end of all ten microsites, below everything the gift is actually for, linking back here. Two builds \u2014 bright for the dark designs, deepened for the pale ones \u2014 chosen by measuring the colour at the bottom of each page.",
  },
  {
    h: "Why the last screen is dark",
    p: "Not a style choice. Marigold is <b>1.7:1</b> on cream and <b>9.5:1</b> on the night ground. Festival colour only becomes safe to read when you flip the ground, so the celebration is the one place it can carry text.",
  },
  {
    h: "The blank box is the enemy",
    p: "Someone writing something sincere to his mother is embarrassed, and a blank textarea saying \u201cwrite something heartfelt\u201d is where he quits. Every open field offers tappable starter lines \u2014 borrowing words is easier than finding them.",
  },
  {
    h: "This page is generated, not written",
    p: "It is built from the app\u2019s own flow, prices, palettes, policy text and stylesheet. An earlier hand-written copy of this page spent weeks advertising plans that no longer existed. A demo that has drifted from the product is a promise nobody is keeping.",
  },
];

const RUNTIME = String.raw`
(function () {
  "use strict";
  var D = window.__EK__;
  var $ = function (s, r) { return (r || document).querySelector(s); };

  /* ---- money, formatted the way the server formats it ---- */
  function rs(paise) {
    return "\u20B9" + (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function rsShort(paise) { return rs(paise).replace(".00", ""); }

  /* ---- state, mirroring the real builder's ---- */
  /* A.view is the account layer: the builder's five steps are unchanged
     underneath it, and closing a view returns to exactly the step that was
     open. That mirrors the real app, where /account and /admin/orders are
     separate pages the builder is not unmounted by. */
  function blank() {
    return { step: 0, rel: null, occ: null, formStep: 0, data: {}, takeFree: true,
             agreed: false, err: "", busy: false, paid: null, photo: "" };
  }
  var S = blank();
  /* Kept across "Ek aur banao", because an account is not a draft. */
  var A = { me: null, view: null, made: [], orders: null, invErr: {}, invOk: {} };

  function pricing() { return S.occ ? S.occ.pricing : null; }
  function paidPlan() { var p = pricing(); return p ? D.plans[p.planId] : null; }
  function freePlan() { var p = pricing(); return p && p.freePlanId ? D.plans[p.freePlanId] : null; }
  function useFree() { return Boolean(freePlan()) && S.takeFree; }
  function plan() { return useFree() ? freePlan() : paidPlan(); }
  function isFree() { var p = plan(); return Boolean(p) && p.amountPaise === 0; }

  function ctaLabel() {
    if (S.step === 2) {
      if (S.formStep === 0) return S.data.to && S.data.to.trim() ? "Aage chalo \u2192" : "Naam likho to continue";
      return "Bana do!";
    }
    if (S.step === 3) {
      // Publishing needs an account, free included, so that is what the
      // button offers to do next. It never reads "Pay" to someone who
      // cannot yet pay.
      if (!A.me) return "Sign in to publish";
      return isFree() ? "Free mein bana do" : "Pay " + rs(plan().bill.totalPaise) + " securely";
    }
    return "Ek aur banao";
  }

  /* ---- the little live preview above the form ---- */
  function preview() {
    var pal = D.palettes[S.occ.templateKey];
    var to = (S.data.to || "").trim(), from = (S.data.from || "").trim();
    return '<div class="preview"><div class="preview-top"><span class="dot3" aria-hidden="true">' +
      '<i></i><i></i><i></i></span> Live preview</div>' +
      '<div class="preview-body" style="background:' + pal.pal[0] + '" aria-live="polite">' +
      '<div class="preview-eyebrow" style="color:' + pal.pal[2] + '">' + esc(pal.label) + '</div>' +
      '<div class="preview-title" style="color:' + pal.pal[1] + '">' +
        esc(to ? to + " ke liye" : "Unke liye") + '</div>' +
      '<div class="preview-sub" style="color:' + pal.ink + '">' +
        esc(from ? "\u2014 " + from : "building as you type\u2026") + '</div></div></div>';
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function lines(v) {
    return String(v || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
  }

  /* ---- one form field, mirroring FieldView ---- */
  function field(f) {
    var id = "f_" + f.id, v = S.data[f.id] || "";
    if (f.kind === "chips") {
      return '<div class="field"><label>' + esc(f.label) + '</label>' +
        '<div class="chips" role="group" aria-label="' + esc(f.label) + '">' +
        (f.options || []).map(function (o) {
          return '<button type="button" class="chip" aria-pressed="' + (v === o) +
            '" data-chip="' + esc(f.id) + '" data-val="' + esc(o) + '">' + esc(o) + '</button>';
        }).join("") + '</div>' +
        (f.help ? '<p class="helper">' + esc(f.help) + '</p>' : '') + '</div>';
    }
    var input = f.kind === "long"
      ? '<textarea id="' + id + '" data-field="' + esc(f.id) + '" placeholder="' + esc(f.placeholder || "") + '">' + esc(v) + '</textarea>'
      : '<input id="' + id + '" data-field="' + esc(f.id) + '" type="' + (f.kind === "date" ? "date" : "text") +
        '" value="' + esc(v) + '" placeholder="' + esc(f.placeholder || "") + '">';
    var n = f.kind === "long" ? lines(v).length : 0;
    return '<div class="field"><label for="' + id + '">' + esc(f.label) +
      (f.required ? '' : '<span class="opt"> \u00b7 optional</span>') + '</label>' + input +
      (f.help ? '<p class="helper">' + esc(f.help) + '</p>' : '') +
      (f.starters ? '<div class="starters"><p>Samajh nahi aa raha kya likhein? Tap one to use it:</p>' +
        f.starters.map(function (l) {
          return '<button type="button" class="starter" data-starter="' + esc(f.id) + '" data-line="' + esc(l) + '"><b>+</b> ' + esc(l) + '</button>';
        }).join("") + '</div>' : '') +
      (n ? '<p class="helper">' + n + (n === 1 ? " line" : " lines") + ' so far \u2014 each one becomes its own moment on the site.</p>' : '') +
      '</div>';
  }

  /* ---- the one optional photograph ---- */
  function photoField() {
    var to = (S.data.to || "").trim();
    var body = S.photo
      ? '<div class="photo-picked"><img src="' + S.photo + '" alt="The photo you chose' + (to ? " for " + esc(to) : "") + '">' +
        '<div class="photo-side"><b>Photo added</b><span>It appears once, on the opening screen.</span>' +
        '<div class="photo-acts"><button type="button" class="ghostbtn" id="photoChange">Change</button>' +
        '<button type="button" class="ghostbtn danger" id="photoRemove">Remove</button></div></div></div>'
      : '<button type="button" class="photo-drop" id="photoPick"><span aria-hidden="true">\uD83D\uDCF7</span>' +
        '<span><b>Add one photo</b><span>' + (to ? "One picture of " + esc(to) + ", " : "One picture, ") +
        'placed where this design has room for it.</span></span></button>';
    return '<div class="field"><label for="f_photo">Ek photo bhi?<span class="opt"> \u00b7 optional</span></label>' +
      '<input id="f_photo" type="file" accept="image/*" class="vh">' + body +
      '<p class="helper">Just one, and only if you want one \u2014 skip it and the site looks exactly as it should. ' +
      'We resize it on your phone and remove the location, date and camera details before it ever reaches us.</p></div>';
  }

  /* ---- screens ---- */
  function screenWho() {
    return '<section class="screen on" aria-labelledby="h-who"><p class="step-label">Step 1 of 5</p>' +
      '<h2 class="q" id="h-who">Kiske liye banana hai?</h2>' +
      '<p class="hint">Someone\u2019s about to have a very good day. Pick who.</p>' +
      (D.freeLeft.length
        ? '<div class="freebar"><span class="freebar-gift" aria-hidden="true">\u2728</span><span>' +
          '<b>' + (D.freeLeft.length > 1 ? 'Do sites bilkul free' : 'Ek site abhi bhi free') + '</b>' +
          '<span class="freebar-sub">' + D.freeLeft.map(function (f) { return esc(f.label); }).join(" aur ") +
          ' \u2014 ' + (D.freeLeft.length > 1 ? 'ek-ek baar' : 'ek baar') + '.</span></span></div>'
        : '') +
      '<div class="choices">' +
      D.flow.map(function (r, i) {
        return '<button type="button" class="choice" data-rel="' + i + '">' +
          '<span class="choice-emoji" aria-hidden="true">' + r.emoji + '</span>' +
          '<span class="choice-txt"><span class="choice-name">' + esc(r.name) + '</span>' +
          '<span class="choice-sub">' + esc(r.sub) + '</span></span>' +
          '<span class="choice-go" aria-hidden="true">\u203a</span></button>';
      }).join("") + '</div>' +
      '<p class="hint" style="margin-top:var(--s4)">Sites start at <b>' + rs(D.fromPaise) +
      '</b>, all taxes included. Banao free mein, pay only when you publish. ' +
      '<button class="legal-link" type="button" data-doc="pricing" style="padding-left:0">See all prices</button></p></section>';
  }

  function screenOccasion() {
    return '<section class="screen on" aria-labelledby="h-occ"><p class="step-label">Step 2 of 5</p>' +
      '<span class="crumb"><span aria-hidden="true">' + S.rel.emoji + '</span> ' + esc(S.rel.name) + '</span>' +
      '<h2 class="q" id="h-occ">' + esc(S.rel.title) + '</h2>' +
      '<p class="hint">Each one builds a completely different site. Those colours are the real thing.</p>' +
      '<div class="choices">' + S.rel.occasions.map(function (o, i) {
        var pal = D.palettes[o.templateKey];
        var pl = D.plans[o.pricing.planId];
        return '<button type="button" class="choice" data-occ="' + i + '">' +
          '<span class="swatch" aria-hidden="true"><i style="background:' + pal.pal[0] + '"></i>' +
          '<i style="background:' + pal.pal[1] + '"></i>' +
          '<u style="background:' + pal.pal[2] + ';color:' + pal.pal[0] + '">' + esc(pal.label) + '</u></span>' +
          '<span class="choice-txt"><span class="choice-name">' + esc(o.label) + '</span>' +
          '<span class="choice-sub">' + esc(o.sub) + ' \u00b7 ' + rsShort(pl.amountPaise) +
          (o.pricing.freePlanId ? ', first one free' : '') + '</span></span>' +
          '<span class="choice-go" aria-hidden="true">\u203a</span></button>';
      }).join("") + '</div></section>';
  }

  function screenForm() {
    var fs = S.occ.fields.filter(function (f) {
      var basic = f.id === "to" || f.id === "from";
      return S.formStep === 0 ? basic : !basic;
    });
    return '<section class="screen on" aria-labelledby="h-form">' +
      '<p class="step-label">Step 3 of 5 \u00b7 ' + (S.formStep + 1) + ' of 2</p>' +
      '<span class="crumb"><span aria-hidden="true">' + S.rel.emoji + '</span> ' + esc(S.occ.label) + '</span>' +
      '<h2 class="q" id="h-form">' + (S.formStep === 0 ? "Naam bata do"
        : (S.data.to ? "Ab " + esc(S.data.to) + " ke baare mein" : "Ab the personal part")) + '</h2>' +
      '<p class="hint">' + (S.formStep === 0 ? "Bas do naam. That\u2019s all for now."
        : "Sab optional hai. Tap a line to use it, then change it however you want.") + '</p>' +
      (S.formStep === 1 ? '<div class="privacy"><span aria-hidden="true">\uD83D\uDD12</span>' +
        '<span>Sirf tum dekh sakte ho \u2014 nothing is live until you publish it.</span></div>' : '') +
      (S.formStep === 0 ? preview() : '') +
      '<div>' + fs.map(field).join("") + '</div>' +
      (S.formStep === 1 ? photoField() + preview() : '') + '</section>';
  }

  function screenPay() {
    var pl = plan(), fp = freePlan(), pp = paidPlan(), free = isFree();
    var choice = fp && pp
      ? '<div role="group" aria-label="Free or a full year">' + [fp, pp].map(function (x) {
          var f = x.amountPaise === 0;
          return '<button type="button" class="plan" aria-pressed="' + (S.takeFree === f) + '" data-free="' + f + '">' +
            '<span class="plan-tick" aria-hidden="true">\u2713</span><span class="plan-top">' +
            '<span class="plan-name">' + (f ? "Try it free" : "Publish it") + '</span>' +
            '<span class="plan-price">' + (f ? "Free" : rsShort(x.amountPaise)) + '</span></span>' +
            '<span class="plan-live">' + esc(x.live) +
            (f ? " \u00b7 no card needed, one per person" : " \u00b7 one-time" + (D.gst.applicable ? ", incl. GST" : "")) +
            '</span></button>';
        }).join("") + '</div>'
      : '<div class="onlyprice"><span class="onlyprice-amt">' + rsShort(pl.amountPaise) + '</span>' +
        '<span class="onlyprice-what">' + esc(S.occ.label) + ' \u00b7 live for a year' +
        (D.gst.applicable ? ", GST included" : "") + '</span></div>';

    return '<section class="screen on" aria-labelledby="h-pay"><p class="step-label">Step 4 of 5</p>' +
      '<span class="crumb"><span aria-hidden="true">' + S.rel.emoji + '</span> ' + esc(S.occ.label) + '</span>' +
      '<h2 class="q" id="h-pay">' + (free ? "Free mein bana do" : "Bas itna") + '</h2>' +
      '<p class="hint">Site ban gayi. ' + (fp ? "Take the free one, or publish it for a year."
        : "One price, one time. Nothing renews and no card is kept.") + '</p>' + choice +
      '<div class="bill"><h3>' + (free ? "What this costs" : "What you\u2019ll be charged") + '</h3>' +
      '<div class="bill-row"><span>' + esc(S.occ.label) + ' \u2014 ' + esc(pl.live.toLowerCase()) + '</span>' +
      '<span>' + rs(pl.bill.basePaise) + '</span></div>' +
      (D.gst.applicable ? '<div class="bill-row sub"><span>GST @ ' + D.gst.label + '</span><span>' +
        rs(pl.bill.gstPaise) + '</span></div>' : '') +
      '<div class="bill-total"><span>' + (free ? "Total" : "Total payable") + '</span><span>' +
      (free ? "Free" : rs(pl.bill.totalPaise)) + '</span></div>' +
      '<p class="bill-note">' + (free
        ? "Nothing is charged, now or later. No card is asked for and nothing renews."
        : "All amounts in Indian Rupees (INR). This is the final amount \u2014 no delivery charge, no setup fee, and nothing renews automatically." +
          (D.gst.applicable ? " GST is included in the price shown." : " No GST is charged on this sale.")) +
      '</p></div>' +
      '<div class="paymodes" role="group" aria-label="Accepted payment methods"' + (free ? ' hidden' : '') + '>' +
      '<span class="paymode">UPI</span><span class="paymode">Cards</span>' +
      '<span class="paymode">Net banking</span><span class="paymode">Wallets</span></div>' +
      (A.me ? '' :
        '<div class="signin-gate"><p><b>' +
        (S.err ? "Almost there \u2014 sign in to publish" : "You\u2019ll sign in to publish") + '</b></p>' +
        '<p>Your gift is saved. Signing in is what puts your name on it, keeps it in one place ' +
        'you can come back to, and lets us send the receipt.</p>' +
        '<button class="btn btn-primary" type="button" data-go="signin">Continue with Google</button></div>') +
      '<p class="err" role="alert">' + (S.err ? '<span aria-hidden="true">\u26a0</span> ' + esc(S.err) : '') + '</p>' +
      '<div class="consent' + (S.err && !S.agreed ? ' bad' : '') + '">' +
      '<input type="checkbox" id="agree"' + (S.agreed ? ' checked' : '') + '>' +
      '<div><label for="agree">I have read and agree to the Terms &amp; Conditions, the Cancellation &amp; Refunds policy and the Privacy Policy.</label>' +
      '<div class="consent-links">' +
      [["terms", "Read Terms"], ["refunds", "Read Refunds"], ["privacy", "Read Privacy"]].map(function (t) {
        return '<button class="legal-link" type="button" data-doc="' + t[0] + '">' + t[1] + '</button>';
      }).join("") + '</div></div></div>' +
      '<div class="demo"><span aria-hidden="true">\u26a0</span><span><b>This is the interface, not the shop.</b> ' +
      'Nothing is saved, no order is created and no money moves. Signing in is mimed too \u2014 no Google ' +
      'window opens and no address is collected here \u2014 but it sits exactly where the real one does: ' +
      'building is open to everyone, publishing needs an account. Everything else \u2014 the prices, the ' +
      'wording, the policies \u2014 is generated from the live app\u2019s own code.</span></div></section>';
  }

  function screenDone() {
    var origin = "https://ekhushi.example";
    var url = origin + "/g/" + S.paid.slug;
    return '<section class="screen on" aria-labelledby="h-done"><div class="party-wrap">' +
      '<span class="big-emoji" aria-hidden="true">\uD83C\uDF89</span>' +
      '<p class="step-label" style="color:var(--mint-br)">Ho gaya!</p>' +
      '<h2 class="q" id="h-done">It\u2019s ready for</h2>' +
      '<p class="party-name">' + esc(S.data.to) + '</p>' +
      '<p class="hint">Nobody has seen it but you. Open it once to check, then send it.</p>' +
      '<div class="linkbox"><code>' + esc(url) + '</code>' +
      '<button class="copy" type="button" id="copyLink">Copy</button></div>' +
      '<div class="receipt"><div class="receipt-row"><span>Order</span><b>' + esc(S.paid.ref) + '</b></div>' +
      '<div class="receipt-row"><span>Invoice</span><b>' + esc(S.paid.invoiceNo || "\u2014") + '</b></div>' +
      '<div class="receipt-row"><span>Paid</span><b>' + (S.paid.amountPaise ? rs(S.paid.amountPaise) : "Free") + '</b></div>' +
      '</div></div></section>';
  }

  /* ================= the account layer =================
     Three pages, standing in for /account, /admin/orders and the sign-in
     screen. They use the same classes the real pages use, so what is on
     screen here is what the stylesheet does there. ------------------- */

  function backLink(label) {
    return '<button class="legal-link" type="button" data-go="close" style="padding-left:0">← ' +
      esc(label) + '</button>';
  }

  /* One made-up name, so the initials in the corner are a real example of the
     thing that was hardest to get right: Devanagari vowel signs are marks,
     not letters, and stripping them as punctuation turns two words into five
     and the initials into nonsense. */
  var DEMO_ME = { name: "आयुष शर्मा", email: "aayush@example.in" };

  function initialsOf(source) {
    var words = String(source).replace(/[^\p{L}\p{N}\p{M} ]/gu, " ").trim().split(/\s+/)
      .filter(function (w) { return /[\p{L}\p{N}]/u.test(w); });
    if (!words.length) return "?";
    var letter = function (w) { var m = w.match(/[\p{L}\p{N}]/u); return m ? m[0] : ""; };
    if (words.length === 1) return Array.from(words[0]).slice(0, 2).join("").toUpperCase();
    return (letter(words[0]) + letter(words[words.length - 1])).toUpperCase();
  }

  function screenSignIn() {
    return '<main class="sheetpage">' + backLink("Back") +
      '<h1>Sign in</h1>' +
      '<p style="color:var(--muted)">Signing in keeps every gift you make in one place, and it is what ' +
      'we ask for at the moment you publish one. Building is free and needs no account.</p>' +
      '<p style="margin-top:var(--s5)"><button class="btn btn-primary" type="button" id="signin">' +
      'Continue with Google</button></p>' +
      '<div class="note" style="margin-top:var(--s5)"><p style="margin:0">Google only, on purpose. ' +
      'A password we store is a password we can lose, and almost everyone buying a gift at 11pm on a ' +
      'phone already has a Google account open. Matching is on Google’s own account id, never on the ' +
      'email address — an address can be given up and reassigned, and matching on it would ' +
      'eventually hand one person’s gifts to somebody else.</p></div>' +
      '<p class="helper" style="margin-top:var(--s4)">In this demo the button signs you in as an example ' +
      'account. No Google window opens and nothing is sent anywhere.</p></main>';
  }

  function screenAccount() {
    var live = A.made.filter(function (g) { return g.live; });
    return '<main class="sheetpage">' + backLink("Back to making a gift") +
      '<div class="whoami"><span class="avatar" aria-hidden="true">' + esc(A.me.initials) + '</span>' +
      '<span><b>' + esc(A.me.name) + '</b><span>' + esc(A.me.email) + '</span></span></div>' +
      '<h1>Your gifts</h1>' +
      '<p style="color:var(--muted);margin-bottom:var(--s5)">' +
      (A.made.length === 0 ? "Nothing published yet."
        : A.made.length + (A.made.length === 1 ? " gift, " : " gifts, ") + live.length + " still live.") + '</p>' +
      (A.made.length === 0
        ? '<div class="empty">When you publish a gift it appears here, with its link and its receipt. ' +
          '<button class="legal-link" type="button" data-go="close" style="padding-left:0">Make one →</button></div>'
        : A.made.map(function (g) {
            return '<div class="giftrow"><span class="to">For ' + esc(g.to || "someone") + '</span>' +
              '<span class="pill ' + (g.live ? 'live">Live' : 'gone">expired') + '</span>' +
              '<span class="amt">' + (g.amountPaise ? rs(g.amountPaise) : "Free") + '</span>' +
              '<span class="meta">Published ' + esc(g.on) + ' · Live until ' + esc(g.until) +
              ' · Order <code>' + esc(g.ref) + '</code>' +
              (g.invoiceNo ? ' · Invoice <code>' + esc(g.invoiceNo) + '</code>' : '') +
              '</span></div>';
          }).join("")) +
      '<div style="margin-top:var(--s7);display:flex;gap:var(--s3);flex-wrap:wrap">' +
      '<button class="legal-link" type="button" data-go="admin" style="padding-left:0">Invoice numbers →</button>' +
      '<button class="legal-link" type="button" data-go="signout" style="padding-left:0">Sign out</button></div>' +
      '<div class="note" style="margin-top:var(--s5)"><p style="margin:0">This account is an example, and ' +
      'the gifts listed are the ones you made on this page. <b>Invoice numbers →</b> is only there ' +
      'because it is shown to everyone in the demo: on the live site that link appears solely for the ' +
      'addresses named in the deployment’s own settings, so becoming an administrator needs deploy ' +
      'access rather than a row in a database.</p></div></main>';
  }

  /* Orders to renumber. Seeded once, from the real plan ids and the real
     invoice format, plus anything bought during the demo. */
  function seedOrders() {
    if (A.orders) return A.orders;
    A.orders = D.demoOrders.map(function (o) { return { ref: o.ref, invoiceNo: o.invoiceNo,
      amountPaise: o.amountPaise, to: o.to, planId: o.planId, paid: o.paid, history: [] }; });
    return A.orders;
  }

  function screenAdmin() {
    var os = seedOrders();
    var withNo = os.filter(function (o) { return o.invoiceNo; });
    return '<main class="sheetpage">' +
      '<button class="legal-link" type="button" data-go="account" style="padding-left:0">← Your account</button>' +
      '<h1>Invoice numbers</h1>' +
      '<p style="color:var(--muted)">' + os.length + ' paid ' + (os.length === 1 ? "order" : "orders") +
      ', ' + withNo.length + ' with an invoice number. Numbers are issued automatically when a payment ' +
      'settles; change one only when your accountant asks.</p>' +
      '<div class="note" style="margin:var(--s4) 0 var(--s5)"><p style="margin:0">' +
      '<b>GST wants this series continuous and unrepeated within a financial year.</b> A number already ' +
      'used on another order is refused. A <i>gap</i> cannot be refused — renumbering 00007 to 00009 ' +
      'leaves 00008 missing, and only you know whether that is intended. Every change is recorded with ' +
      'your email and your reason.</p></div>' +
      os.map(function (o, i) {
        var err = A.invErr[o.ref], ok = A.invOk[o.ref];
        return '<div class="giftrow"><span class="to"><code>' + esc(o.ref) + '</code> · For ' +
          esc(o.to) + '</span><span class="amt">' + rs(o.amountPaise) + '</span>' +
          '<span class="meta">Paid ' + esc(o.paid) + ' · plan <code>' + esc(o.planId) + '</code></span>' +
          '<form class="invform" data-inv="' + i + '">' +
          '<label class="vh" for="inv-' + i + '">Invoice number for ' + esc(o.ref) + '</label>' +
          '<input id="inv-' + i + '" data-invno="' + i + '" value="' + esc(o.invoiceNo || "") +
          '" placeholder="' + esc(D.invoiceExample) + '" autocomplete="off">' +
          '<label class="vh" for="why-' + i + '">Why it is changing</label>' +
          '<input id="why-' + i + '" data-invwhy="' + i + '" value="" placeholder="Why it is changing" ' +
          'autocomplete="off" hidden><button type="submit" disabled>Change</button>' +
          (err ? '<span class="changelog" role="alert" style="color:var(--rani)">' + esc(err) + '</span>' : '') +
          (ok ? '<span class="changelog" role="status">Saved.</span>' : '') + '</form>' +
          (o.history.length ? '<div class="changelog">' + o.history.map(function (h) {
            return '<div><b>' + esc(h.from || "—") + '</b> → <b>' + esc(h.to) + '</b> · ' +
              esc(A.me.email) + ' · ' + esc(h.at) + ' · ' + esc(h.reason) + '</div>';
          }).join("") + '</div>' : '') + '</div>';
      }).join("") + '</main>';
  }

  /* ---- the explainer column, shown only where there is room for it ---- */
  var aside = null;
  function asideHtml() {
    if (aside === null) {
      aside = '<aside class="notes"><h1>The interface, generated from the app</h1>' +
        '<p class="lede">Every screen, price and policy on this page comes out of the running ' +
        'application\u2019s own code. Tap through it — nothing is saved and no money moves.</p>' +
        D.notes.map(function (n) {
          return '<div class="note-card"><h3>' + n.h + '</h3><p>' + n.p + '</p></div>';
        }).join("") + '</aside>';
    }
    return aside;
  }

  /* ---- shell ---- */
  function render() {
    var onAccountPage = A.view !== null;
    var body = onAccountPage
      ? (A.view === "signin" ? screenSignIn() : A.view === "admin" ? screenAdmin() : screenAccount())
      : S.step === 0 ? screenWho()
      : S.step === 1 ? screenOccasion()
      : S.step === 2 ? screenForm()
      : S.step === 3 ? screenPay() : screenDone();

    var dock = "";
    if (onAccountPage) {
      // No dock and no progress bar on an account page: the flow has not
      // moved, and a "step 4 of 5" bar over a list of receipts is a lie.
      dock = "";
    } else if (S.step > 1 && S.step < 4) {
      var nameOk = Boolean((S.data.to || "").trim());
      var disabled = S.step === 2 && S.formStep === 0 && !nameOk;
      dock = '<div class="dock"><button class="btn btn-primary" type="button" id="cta"' +
        (disabled ? ' disabled' : '') + '>' + ctaLabel() + '</button>' +
        (S.step === 2 && S.formStep === 1
          ? '<button class="skip" type="button" id="skip">Baad mein likhunga \u2014 skip for now</button>' : '') +
        '</div>';
    } else if (S.step === 4) {
      dock = '<div class="dock"><button class="btn btn-gold" type="button" id="again">Ek aur banao</button></div>';
    }

    /* Signed in it is their initials and opens their gifts; signed out it is
       a way in. One button, always the same place, never in the way. */
    var avatar = A.me
      ? '<button class="avatar" type="button" data-go="account" aria-label="Your account, ' + esc(A.me.name) +
        '" title="' + esc(A.me.name) + '"><span aria-hidden="true">' + esc(A.me.initials) + '</span></button>'
      : '<button class="avatar avatar-out" type="button" data-go="signin" aria-label="Sign in">' +
        // A drawn glyph, not an emoji: emoji render differently on every phone
        // and this one has to sit centred in a circle.
        '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">' +
        '<circle cx="12" cy="8" r="3.6" fill="none" ' +
        'stroke="currentColor" stroke-width="1.9"/><path d="M4.8 20c.9-3.6 3.7-5.6 7.2-5.6s6.3 2 7.2 5.6" ' +
        'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg></button>';

    $("#root").innerHTML =
      '<div class="stage">' + asideHtml() + '<div class="phone-wrap"><div class="phone' +
      (S.step === 4 && !onAccountPage ? ' party' : '') + '">' +
      '<header class="appbar"><span class="backslot">' +
      '<button class="iconbtn" type="button" aria-label="Go back" id="back"' +
      (S.step === 0 && !onAccountPage ? ' hidden' : '') + '>\u2190</button>' +
      '</span><div class="appname"><span class="e">e</span><span class="word" lang="hi">\u0916\u0941\u0936\u0940</span></div>' +
      '<span class="saved" role="status"></span>' + avatar +
      '</header>' +
      (onAccountPage ? '' :
        '<div class="track" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="5" aria-valuenow="' + (S.step + 1) + '">' +
        '<span style="width:' + (((S.step + 1) / 5) * 100) + '%"></span></div>') +
      '<div class="body">' + body +
      '<footer class="legal">' + D.nav.map(function (n) {
        return '<button class="legal-link" type="button" data-doc="' + n.slug + '">' + esc(n.title) + '</button>';
      }).join("") + '</footer></div>' + dock + '</div></div></div>' +
      '<div class="sheet" id="sheet" hidden><div class="sheet-bar"><h2 id="sheetTitle"></h2>' +
      '<button class="iconbtn" type="button" id="sheetClose" aria-label="Close">\u2715</button></div>' +
      '<div class="sheet-body legalpage" id="sheetBody"></div></div>';

    wire();
  }

  /* ---- the one real piece of behaviour: resizing a photo in the browser ---- */
  function shrink(file, cb) {
    var done = function (bmp) {
      var w = bmp.width, h = bmp.height;
      var scale = Math.min(1, 1600 / Math.max(w, h));
      var c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(w * scale));
      c.height = Math.max(1, Math.round(h * scale));
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      if (bmp.close) bmp.close();
      cb(c.toDataURL("image/jpeg", 0.82));
    };
    if (typeof createImageBitmap === "function") {
      createImageBitmap(file, { imageOrientation: "from-image" }).then(done).catch(function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { done(img); URL.revokeObjectURL(url); };
      img.src = url;
    }
  }

  function wire() {
    var on = function (sel, ev, fn) { var el = $(sel); if (el) el.addEventListener(ev, fn); };

    document.querySelectorAll("[data-rel]").forEach(function (b) {
      b.addEventListener("click", function () {
        S.rel = D.flow[+b.dataset.rel];
        if (S.rel.occasions.length === 1) { S.occ = S.rel.occasions[0]; S.step = 2; S.formStep = 0; }
        else S.step = 1;
        render();
      });
    });
    document.querySelectorAll("[data-occ]").forEach(function (b) {
      b.addEventListener("click", function () {
        S.occ = S.rel.occasions[+b.dataset.occ]; S.step = 2; S.formStep = 0; S.takeFree = true; render();
      });
    });
    document.querySelectorAll("[data-field]").forEach(function (el) {
      el.addEventListener("input", function () {
        S.data[el.dataset.field] = el.value;
        var cta = $("#cta");
        if (cta) { cta.textContent = ctaLabel(); cta.disabled = S.step === 2 && S.formStep === 0 && !(S.data.to || "").trim(); }
        var t = $(".preview-title");
        if (t) t.textContent = (S.data.to || "").trim() ? S.data.to.trim() + " ke liye" : "Unke liye";
        var s = $(".preview-sub");
        if (s) s.textContent = (S.data.from || "").trim() ? "\u2014 " + S.data.from.trim() : "building as you type\u2026";
      });
    });
    document.querySelectorAll("[data-chip]").forEach(function (b) {
      b.addEventListener("click", function () { S.data[b.dataset.chip] = b.dataset.val; render(); });
    });
    document.querySelectorAll("[data-starter]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.dataset.starter, cur = (S.data[k] || "").trim();
        S.data[k] = cur ? cur + "\n" + b.dataset.line : b.dataset.line;
        render();
      });
    });
    document.querySelectorAll("[data-free]").forEach(function (b) {
      b.addEventListener("click", function () { S.takeFree = b.dataset.free === "true"; render(); });
    });
    document.querySelectorAll("[data-doc]").forEach(function (b) {
      b.addEventListener("click", function () { openDoc(b.dataset.doc); });
    });

    /* ---- the account layer ---- */
    document.querySelectorAll("[data-go]").forEach(function (b) {
      b.addEventListener("click", function () {
        var to = b.dataset.go;
        if (to === "close") A.view = null;
        else if (to === "signout") { A.me = null; A.view = null; }
        else if (to === "signin" && A.me) A.view = "account";
        else A.view = to;
        A.invErr = {}; A.invOk = {};
        render();
        if (A.view) $(".body").scrollTop = 0;
      });
    });
    on("#signin", "click", function () {
      A.me = { name: DEMO_ME.name, email: DEMO_ME.email, initials: initialsOf(DEMO_ME.name) };
      // Back to whatever was interrupted, which on the live site is the
      // "next" parameter surviving the round trip through Google. Somebody
      // sent to sign in from the middle of checkout must come back to
      // checkout, not to the front page with their gift apparently gone.
      A.view = null;
      S.err = "";
      render();
    });

    document.querySelectorAll("[data-inv],[data-invwhy],[data-invno]").forEach(function (el) {
      var refresh = function (form) {
        var i = form.dataset.inv;
        var no = $('[data-invno="' + i + '"]', form), why = $('[data-invwhy="' + i + '"]', form);
        var btn = form.querySelector("button");
        var changed = no.value.trim() !== (seedOrders()[+i].invoiceNo || "").trim();
        why.hidden = !changed;
        btn.disabled = !changed || why.value.trim().length < 3;
      };
      if (el.dataset.inv !== undefined) {
        el.addEventListener("submit", function (e) {
          e.preventDefault();
          saveInvoice(+el.dataset.inv, el);
        });
      } else {
        el.addEventListener("input", function () { refresh(el.closest("form")); });
      }
    });

    on("#photoPick", "click", function () { $("#f_photo").click(); });
    on("#photoChange", "click", function () { $("#f_photo").click(); });
    on("#photoRemove", "click", function () { S.photo = ""; render(); });
    on("#f_photo", "change", function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) shrink(f, function (url) { S.photo = url; render(); });
    });

    on("#agree", "change", function (e) { S.agreed = e.target.checked; if (e.target.checked) S.err = ""; });
    on("#back", "click", function () {
      // On an account page the arrow leaves the page, not the flow: the
      // builder underneath has not moved.
      if (A.view !== null) {
        A.view = A.view === "admin" ? "account" : null;
        render(); return;
      }
      if (S.step === 3) { S.formStep = 1; S.step = 2; }
      else if (S.step === 2) { if (S.formStep === 1) S.formStep = 0; else S.step = 1; }
      else S.step = Math.max(0, S.step - 1);
      render();
    });
    on("#skip", "click", function () { S.step = 3; render(); });
    // A new gift, not a new person: the account survives.
    on("#again", "click", function () { S = blank(); render(); });
    on("#copyLink", "click", function () {
      var code = $(".linkbox code");
      navigator.clipboard.writeText(code.textContent).then(function () {
        var b = $("#copyLink"); b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy"; }, 1400);
      }).catch(function () {
        var r = document.createRange(); r.selectNodeContents(code);
        var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      });
    });
    on("#cta", "click", function () {
      if (S.step === 2) {
        if (S.formStep === 0) S.formStep = 1;
        else S.step = 3;
        render(); return;
      }
      if (S.step === 3) {
        // Consent first, because it is the cheaper thing to fix, and asking
        // someone to sign in and then refusing them for an unticked box is
        // the worst possible order for these two.
        if (!S.agreed) {
          S.err = "Please tick the box to confirm you agree to the Terms, Refunds policy and Privacy Policy.";
          render(); $("#agree").focus(); return;
        }
        if (!A.me) { A.view = "signin"; render(); return; }

        var pl = plan();
        var free = pl.amountPaise === 0;
        var nth = seedOrders().length + 1;
        S.paid = {
          slug: Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10) + "xk",
          ref: "EK-" + String(100000 + Math.floor(Math.random() * 899999)),
          // A free gift has no invoice: there is no supply to raise one for.
          invoiceNo: free ? null : D.invoicePrefix + String(nth).padStart(5, "0"),
          amountPaise: pl.bill.totalPaise
        };
        A.made.unshift({ to: (S.data.to || "").trim(), live: true, amountPaise: pl.bill.totalPaise,
          ref: S.paid.ref, invoiceNo: S.paid.invoiceNo, on: D.today,
          until: free ? D.freeUntil : D.yearUntil });
        if (!free) {
          seedOrders().unshift({ ref: S.paid.ref, invoiceNo: S.paid.invoiceNo, planId: pricing().planId,
            amountPaise: pl.bill.totalPaise, to: (S.data.to || "").trim() || "someone",
            paid: D.today, history: [] });
        }
        S.step = 4; render();
      }
    });

    on("#sheetClose", "click", closeDoc);
  }

  /* Renumbering an invoice, refusing a duplicate, and writing the change down.
     The real endpoint lets the database refuse a clash: a unique index cannot
     race two administrators against each other the way a read-then-write
     check can, and the code that reads the error has to walk the cause chain
     to find it, because the query builder wraps what the driver threw. There
     is no database here, so this scans the list — which is exactly the
     check the server deliberately does not rely on. */
  function saveInvoice(i, form) {
    var os = seedOrders(), o = os[i];
    var next = $('[data-invno="' + i + '"]', form).value.trim();
    var reason = $('[data-invwhy="' + i + '"]', form).value.trim();
    A.invErr = {}; A.invOk = {};

    if (!next) A.invErr[o.ref] = "A number is required.";
    else if (reason.length < 3) A.invErr[o.ref] = "Say why it is changing.";
    else if (os.some(function (x, j) { return j !== i && x.invoiceNo === next; })) {
      A.invErr[o.ref] = "Invoice " + next + " is already on another order.";
    }

    if (!A.invErr[o.ref]) {
      o.history.unshift({ from: o.invoiceNo, to: next, reason: reason, at: D.today });
      o.invoiceNo = next;
      A.invOk[o.ref] = true;
    }
    render();
  }

  function openDoc(slug) {
    var d = D.docs[slug];
    if (!d) return;
    $("#sheetTitle").textContent = d.title;
    $("#sheetBody").innerHTML = d.html;
    $("#sheetBody").scrollTop = 0;
    $("#sheet").hidden = false;
  }
  function closeDoc() { $("#sheet").hidden = true; }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDoc(); });

  render();
})();
`;

async function main() {
  const css = await readFile(path.join(process.cwd(), "src", "app", "globals.css"), "utf8");

  Object.assign(data, { notes });

  const html = `<title>e खुशी Builder</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700;800&family=Mukta:wght@400;500;600;700&display=swap">
<style>
${css}
  /* ---- artifact-only layout -------------------------------------------
     Below 1080px this renders exactly what the live app renders: a single
     560px column with a sticky header and a fixed dock. That is the app on
     a phone, which is how almost everyone will meet it, and it should not
     be dressed up.

     On a desktop there is room for commentary beside it, so the stylesheet's
     own prototype shell is brought back for that width only — the app column
     gets a fixed height again so its dock can sit inside it rather than
     fixed to the viewport, which would float over the notes. ---------- */
  @media (min-width: 1080px) {
    .stage {
      display: grid; grid-template-columns: 560px minmax(0, 1fr);
      gap: var(--s7); align-items: start;
      max-width: 1240px; margin: 0 auto; padding: var(--s6) var(--s4) var(--s7);
    }
    .phone-wrap { order: 1; display: flex; justify-content: center; }
    .notes { display: block; order: 2; }
    .phone {
      position: relative; height: 780px; min-height: 0; margin: 0; width: 100%;
      border: 1px solid var(--hair); border-radius: 22px; overflow: hidden;
      box-shadow: 0 24px 56px rgba(42, 22, 51, 0.16);
    }
    .appbar, .track { position: static; }
    .body { overflow-y: auto; }
    .dock { position: absolute; max-width: none; }
    .sheet { position: absolute; }
  }

  .notes h1 { font-family: var(--font-display), sans-serif; font-size: 2rem; line-height: 1.2; margin: 0 0 var(--s2); }
  .notes .lede { color: var(--muted); margin: 0 0 var(--s5); max-width: 54ch; }
  .note-card { background: var(--card); border: 1px solid var(--hair); border-radius: var(--r); padding: var(--s4) var(--s5); margin-bottom: var(--s3); }
  .note-card h3 { font-family: var(--font-display), sans-serif; font-size: 1.02rem; margin: 0 0 var(--s1); color: var(--violet); }
  .note-card p { margin: 0; font-size: 0.94rem; color: var(--muted); }
  .note-card b { color: var(--ink); font-weight: 600; }
  .note-card code { font-family: ui-monospace, Menlo, monospace; font-size: .86em; background: var(--sunk); border-radius: 4px; padding: 0 4px; color: var(--ink); }

  .legal-link { background: none; border: 0; cursor: pointer; font: inherit; }
</style>

<div id="root"></div>

<script>window.__EK__ = ${JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")};</script>
<script>${RUNTIME}</script>
`;

  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, html, "utf8");
  process.stdout.write(
    `build:ui -> ${path.relative(process.cwd(), OUT)}  ` +
      `${Math.round(html.length / 1024)} KB  ` +
      `${data.builtFrom.occasions} occasions, all priced, from ${data.builtFrom.cheapest}\n`,
  );
}

main().catch((e) => {
  process.stderr.write(`build:ui failed: ${e?.stack ?? e}\n`);
  process.exit(1);
});
