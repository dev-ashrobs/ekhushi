import { businessDetails as B } from "./env";
import { allOccasions } from "./flow";
import { FIRST_ORDER_DISCOUNT_PCT, FREE_PLAN_ID, firstOrderPaise, getPlan } from "./plans";
import { formatInr, GST_APPLICABLE, GST_PERCENT_LABEL, splitInclusiveGst } from "./money";

/**
 * The six policy pages Razorpay requires plus About, as data.
 *
 * They are server-rendered at real URLs on purpose: the activation checker
 * fetches these addresses, and a page that only fills in after JavaScript runs
 * can come back empty to it and be rejected while looking fine in a browser.
 *
 * Draft text for a digital gifting business, not legal advice. A lawyer and a
 * CA should read it before it goes live.
 */
export type Block =
  | { kind: "p"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "callout"; lines: string[] }
  | { kind: "table"; head: string[]; rows: string[][] };

export type Section = { heading?: string; blocks: Block[] };
export type LegalDoc = { slug: string; title: string; updated?: string; sections: Section[] };

const UPDATED = "2 October 2026";
const p = (text: string): Block => ({ kind: "p", text });
const list = (items: string[]): Block => ({ kind: "list", items });

/** Without GST registration the tax column would be a claim we cannot make. */
/* Two money columns, not one. The list price is what a second gift costs;
   the other is what the first paid gift costs with the once-per-account
   discount. Showing only the discounted figure would misstate the price
   for a returning customer, and showing only the list price would
   misstate it for a new one. */
const priceHead = GST_APPLICABLE
  ? ["Gift", "Base", `GST ${GST_PERCENT_LABEL}`, "Price", "First paid gift"]
  : ["Gift", "Price", "First paid gift"];

/**
 * One row per gift, not per tier.
 *
 * Built from the same FLOW the app builds its screens from, so this page
 * cannot drift out of step with what checkout actually charges. Occasions
 * that share a price are listed together rather than repeated.
 */
const priceRows = (() => {
  /* Two relationships can name a gift the same thing — "Surprise her" is
     both a partner's and a friend's — at different prices. Listed by label
     alone the table shows the same words in two rows for two amounts, which
     on a pricing page is not a cosmetic problem. Only the labels that
     actually collide are qualified. */
  const seen = new Map<string, Set<string>>();
  for (const { occasion } of allOccasions()) {
    const at = seen.get(occasion.label) ?? new Set<string>();
    at.add(occasion.planId);
    seen.set(occasion.label, at);
  }
  const nameOf = ({ relationship, occasion }: ReturnType<typeof allOccasions>[number]) =>
    (seen.get(occasion.label)?.size ?? 0) > 1
      ? `${occasion.label} (${relationship.name.toLowerCase()})`
      : occasion.label;

  const byPlan = new Map<string, string[]>();
  for (const entry of allOccasions()) {
    const list = byPlan.get(entry.occasion.planId) ?? [];
    const name = nameOf(entry);
    if (!list.includes(name)) list.push(name);
    byPlan.set(entry.occasion.planId, list);
  }
  return [...byPlan.entries()]
    .map(([planId, labels]) => ({ plan: getPlan(planId)!, labels }))
    .filter((r) => r.plan)
    .sort((a, b) => a.plan.amountPaise - b.plan.amountPaise)
    .map(({ plan, labels }) => {
      const s = splitInclusiveGst(plan.amountPaise);
      const first = formatInr(firstOrderPaise(plan.amountPaise));
      const label = `${labels.join(", ")} — ${plan.live.toLowerCase()}`;
      return GST_APPLICABLE
        ? [label, formatInr(s.basePaise), formatInr(s.gstPaise), formatInr(s.totalPaise), first]
        : [label, formatInr(s.totalPaise), first];
    });
})();

/** How long the ordinary free site stays up, read from the plan rather than written twice. */
const freeDays = getPlan(FREE_PLAN_ID)?.daysLive ?? 7;
/** True only while every gift really does have a free version to offer. */
const everythingHasAFreeVersion = allOccasions().every(({ occasion }) => occasion.freePlanId);

/**
 * Designs whose free version does NOT last the usual number of days, named
 * so the pricing page can say so rather than quoting one figure for all.
 *
 * Built from the flow, so adding another exception updates this page by
 * itself. A pricing page that quotes a duration the server does not honour
 * is the kind of thing a payment gateway's review reads as misleading, and
 * it is the reason this is computed instead of typed.
 */
const freeExceptions = allOccasions()
  .map(({ occasion }) => ({
    label: occasion.label,
    days: occasion.freePlanId ? (getPlan(occasion.freePlanId)?.daysLive ?? freeDays) : freeDays,
  }))
  .filter((o) => o.days !== freeDays);

const freeDurationSentence = freeExceptions.length
  ? `A free site is live for ${freeDays} days and then comes down — except ${freeExceptions
      .map((o) => `${o.label}, which is live for ${o.days} days`)
      .join(", and ")}.`
  : `A free site is live for ${freeDays} days and then comes down.`;

const gstIntro = GST_APPLICABLE
  ? `All prices are in Indian Rupees (INR) and include GST at ${GST_PERCENT_LABEL}. The amount shown is the amount charged. There is no setup fee, no delivery charge and no automatic renewal.`
  : "All prices are in Indian Rupees (INR). The amount shown is the amount charged. No GST is charged on this sale, there is no setup fee, no delivery charge and no automatic renewal.";

const taxSection: Section = GST_APPLICABLE
  ? {
      heading: "Taxes",
      blocks: [
        p(`GST is charged at ${GST_PERCENT_LABEL} under SAC 998439 (on-line content services). A tax invoice carrying ${B.entity} and GSTIN ${B.gstin} is issued for every payment and shown on your account page.`),
      ],
    }
  : {
      heading: "Taxes",
      blocks: [
        p(`${B.entity} is not currently registered under GST, so no GST is charged and none is collected from you. A receipt is issued for every payment and shown on your account page. If that changes, prices and this page will be updated before it takes effect.`),
      ],
    };

export const LEGAL_DOCS: LegalDoc[] = [
  {
    slug: "about",
    title: "About us",
    sections: [
      {
        blocks: [
          p("e खुशी makes small, personal websites that people give to each other — a birthday site for a partner, an anniversary site for parents, a scorecard for a brother. You answer a few questions, the site builds itself as you type, and you get a link to send."),
        ],
      },
      {
        heading: "Why it exists",
        blocks: [
          p("Gifting in India runs on effort, not price. A cake and a card cost more than a website and say less. The hard part was never the money — it is sitting down to write something honest, which is why most of this app is built around helping with the words."),
        ],
      },
      {
        heading: "Who runs it",
        blocks: [
          p(`e खुशी is operated by ${B.entity}, registered at ${B.address}. We are a digital service only: there is nothing to ship and nothing to install.`),
          p(`Reach us at ${B.email} · ${B.phone} · Monday to Friday, 10:00–18:00 IST.`),
        ],
      },
    ],
  },
  {
    slug: "contact",
    title: "Contact us",
    sections: [
      {
        blocks: [
          { kind: "callout", lines: [B.entity, "Trading as e खुशी", B.address, `Email: ${B.email}`, `Phone: ${B.phone}`, "Hours: Monday to Friday, 10:00–18:00 IST"] },
        ],
      },
      {
        heading: "How fast we reply",
        blocks: [p("Email is answered within one working day. If a gift is due today, say so in the subject line and it goes to the front of the queue — most of what we get is urgent for a reason.")],
      },
      {
        heading: "Grievance Redressal Officer",
        blocks: [
          p("Appointed under the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 and the Consumer Protection (E-Commerce) Rules, 2020."),
          { kind: "callout", lines: [B.officer, `Email: ${B.officerEmail}`, B.address] },
          p("Complaints are acknowledged within 24 hours and resolved within 15 days of receipt, as the IT Rules require. Content that is obscene, invades someone's privacy, impersonates a person or endangers a child is acted on faster — within 72 hours, and within 24 hours for sexually explicit material or impersonation. Please include your order number or the gift link."),
          ...(GST_APPLICABLE ? [p(`GSTIN: ${B.gstin}`)] : []),
        ],
      },
    ],
  },
  {
    slug: "pricing",
    title: "Pricing",
    sections: [
      {
        blocks: [
          p(gstIntro),
          { kind: "table", head: priceHead, rows: priceRows },
        ],
      },
      {
        heading: "What you are paying for",
        blocks: [
          p("A private web address that hosts the gift you built, kept online for one year, viewable by anyone you give the link to. Building a site is always free; payment is taken only when you publish."),
          p("There is one price per gift and no tiers to compare. What it costs depends on which gift you are making, and the amount is shown before you pay."),
        ],
      },
      {
        heading: "Your first site is free",
        blocks: [
          p(
            `${everythingHasAFreeVersion ? "Any gift on this site" : "Some gifts"} can be made once without paying. ${freeDurationSentence} The allowance is one per account, whichever gift you choose — everything after it is priced as above.`,
          ),
          p(
            `A free site can be kept online for a full year at any point, at the price listed above for that gift, and it keeps the same web address — so a link you have already sent carries on working. This also works after it has come down: we hold your content for 30 days after a site ends, and paying inside that window brings the same page back.`,
          ),
        ],
      },
      {
        heading: `${FIRST_ORDER_DISCOUNT_PCT}% off the first gift you pay for`,
        blocks: [
          p(
            `The first time you pay for a gift, whichever one it is, ${FIRST_ORDER_DISCOUNT_PCT}% comes off the price in the table above, rounded to the nearest rupee. The "first paid gift" column is what you are charged. The discount is applied automatically at checkout — there is no code to enter.`,
          ),
          p(
            `It is once per account, and it is counted on gifts that cost money: taking your free site does not use it up. Every gift after your first paid one is charged the price in the Price column. Both amounts are shown before you pay.`,
          ),
        ],
      },
      {
        heading: "What happens after a year",
        blocks: [p("The site stops being reachable on the last day. Nothing renews on its own and no card is kept on file. You can publish it again at the same price, and your content is held for 30 days after it ends in case you want to.")],
      },
      taxSection,
    ],
  },
  {
    slug: "terms",
    title: "Terms & Conditions",
    updated: UPDATED,
    sections: [
      { blocks: [p(`These terms govern your use of e खुशी, operated by ${B.entity}. By building or publishing a gift site you agree to them.`)] },
      {
        heading: "Who can use it",
        blocks: [p("You must be 18 or older to pay for a gift site. If you are between 13 and 18 you may build one, but a parent or guardian must make the payment and agree to these terms on your behalf. We do not knowingly take payment from a minor.")],
      },
      {
        heading: "What the service is",
        blocks: [p("We host a web page built from the words and photos you give us, at a private link, for one year from the day you publish it. Building is free. Nothing is public until you publish it.")],
      },
      {
        heading: "Your content",
        blocks: [
          p("What you write and upload stays yours. You give us permission to store and display it for the sole purpose of running your gift site. You confirm that you have the right to use any photo you upload — including photos of other people."),
          p("You must not upload anything unlawful, obscene, defamatory, hateful, or intended to harass, impersonate or intimidate the recipient. We remove sites that do, without refund, and cooperate with lawful requests from authorities."),
        ],
      },
      {
        heading: "Availability",
        blocks: [p("We aim for the site to be reachable at all times but do not promise uninterrupted service. Planned maintenance is done between 02:00 and 05:00 IST. If your site is unreachable for more than 24 continuous hours, the Cancellation & Refunds policy applies.")],
      },
      {
        heading: "Payment",
        blocks: [
          p(
            GST_APPLICABLE
              ? "Payments are processed by Razorpay. We do not receive or store your card number, UPI PIN or netbanking credentials. Prices include GST and are shown in full before you pay."
              : "Payments are processed by Razorpay. We do not receive or store your card number, UPI PIN or netbanking credentials. Prices are shown in full before you pay.",
          ),
        ],
      },
      {
        heading: "Liability",
        blocks: [p("Our total liability for any claim is limited to the amount you paid for that gift site. We are not liable for a gift not being seen in time, for a link shared with the wrong person, or for anything arising from the content you chose to publish.")],
      },
      {
        heading: "Governing law",
        blocks: [p(`These terms are governed by Indian law. Courts at ${B.city}, ${B.state} have exclusive jurisdiction.`)],
      },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    updated: UPDATED,
    sections: [
      {
        heading: "What we collect",
        blocks: [
          list([
            "What you type into the gift: the recipient's name, your name, your messages, dates and any photos you add.",
            "Your email address and phone number, to send the link and the tax invoice.",
            "Payment status and a payment reference from Razorpay — never your card, UPI PIN or banking credentials, which are entered on Razorpay's own page and never reach us.",
            "Basic usage data: device type, approximate region, and which screens were used, to fix what breaks.",
          ]),
        ],
      },
      {
        heading: "Why we collect it",
        blocks: [p("To build and host your gift site, to deliver the link, to issue a GST invoice as the law requires, and to answer you when you write in. We do not sell your data and we do not use the contents of a gift for advertising.")],
      },
      {
        heading: "Photographs",
        blocks: [
          p("A gift can carry one photograph, and only if you choose to add one. It is optional everywhere — skip it and nothing about your gift changes."),
          p("Before a photo leaves your phone we resize it and rebuild it from the picture alone. That removes the information cameras attach to a file without showing it to you: the GPS coordinates of where the photo was taken, the date and time, and the device it was taken on. Our servers strip that information again on arrival, and the file as you chose it is never stored. What we keep is the picture and nothing else."),
          p("Your photo is hosted by us rather than linked from elsewhere, so it keeps working for as long as your gift does. It is reachable only through a long random address, the same way the gift itself is. It is deleted when the gift's content is deleted, and you can remove it yourself at any time before you publish."),
          p("Please only upload photos you have the right to use. If a photo of you has been published without your agreement, write to us using the link at the bottom of the page and we will take it down."),
        ],
      },
      {
        heading: "Who can see a gift site",
        blocks: [p("Anyone holding the link. Links are long and random so they cannot be guessed, and they are not listed on search engines, but a link is a key — whoever you send it to can pass it on. Only send it to people you mean to see it.")],
      },
      {
        heading: "Who else sees your data",
        blocks: [p("Our hosting provider, Razorpay for payment, and our email and messaging providers for delivery. Each receives only what that job needs. We do not share anything else.")],
      },
      {
        heading: "How long we keep it",
        blocks: [p("Your gift site and its contents, including any photograph, are kept for the year you paid for, then deleted 30 days after it ends. Receipts and payment records are kept for eight years, as tax law requires. Drafts you never published are deleted after 90 days of inactivity, and so is a photo uploaded to a gift that was never published.")],
      },
      {
        heading: "Your choices",
        blocks: [p(`Write to ${B.email} to see a copy of your data, correct it, or have it deleted. Deletion requests are completed within 30 days. Deleting a published site makes its link stop working immediately.`)],
      },
      {
        heading: "Cookies",
        blocks: [p("We use a session cookie to keep your draft while you work, and privacy-respecting analytics that do not follow you across other websites. Your unfinished draft is also stored in your own browser so you do not lose it.")],
      },
      {
        heading: "Children",
        blocks: [p(`The service is not directed at children under 13 and we do not knowingly collect their data. If you believe a child has given us data, write to ${B.email} and we will delete it.`)],
      },
      { heading: "Contact", blocks: [p(`${B.entity}, ${B.address} · ${B.email}`)] },
    ],
  },
  {
    slug: "refunds",
    title: "Cancellation & Refunds",
    updated: UPDATED,
    sections: [
      { blocks: [p("A gift site is a digital product delivered the moment it is paid for, so the rules below are written around when the link was shared rather than around a return window.")] },
      { heading: "Before you pay", blocks: [p("Nothing is charged while you are building. Abandon a draft at any point and you owe nothing; drafts are deleted after 90 days of inactivity.")] },
      {
        heading: "Within 24 hours of payment, link not yet shared",
        blocks: [p(`Full refund, no questions asked. Write to ${B.email} with your order number. The site is taken offline when the refund is approved.`)],
      },
      { heading: "After the link has been opened by anyone", blocks: [p("No refund. The gift has been delivered and seen, and it cannot be returned. This is the same principle as any digital download.")] },
      {
        heading: "If something went wrong at our end",
        blocks: [p("Full refund regardless of timing if the site never loaded, the wrong content was published through our error, or the site was unreachable for more than 24 continuous hours while it should have been live and we could not fix it. We would rather refund this than argue about it.")],
      },
      { heading: "If we take a site down", blocks: [p("If we remove a site for breaking the Terms, no refund is due. If we remove one in error, you get a full refund and an apology.")] },
      {
        heading: "How long a refund takes",
        blocks: [
          list([
            "We decide within 2 working days of your email and tell you either way.",
            "Approved refunds are initiated within 3 working days of that decision.",
            "The money reaches the original payment method in 5–7 working days after that, depending on your bank. We cannot make a bank move faster.",
          ]),
          p("Refunds always go back to the method you paid with. We cannot redirect them to a different account, and we do not issue credit notes in place of money."),
        ],
      },
      { heading: "How to reach us", blocks: [p(`${B.email} · ${B.phone} · Monday to Friday, 10:00–18:00 IST.`)] },
    ],
  },
  {
    slug: "delivery",
    title: "Delivery",
    updated: UPDATED,
    sections: [
      {
        blocks: [
          { kind: "callout", lines: ["Nothing is shipped. e खुशी delivers a web link.", "There is no courier, no packaging, no tracking number and no delivery charge — anywhere in India or outside it."] },
        ],
      },
      { heading: "When it arrives", blocks: [p("Your gift site goes live and the link appears on screen the moment payment succeeds. The link, your order number and your receipt stay on your account page, so you can come back for them whenever you need to.")] },
      { heading: "You choose the moment", blocks: [p("We never contact the recipient. The link is yours to send: on WhatsApp at midnight, printed inside a card, or read out over the phone. Nothing reaches them until you decide it does.")] },
      { heading: "Where it works", blocks: [p("Any device with a browser and an internet connection, anywhere in the world. No app download is needed at either end.")] },
      { heading: "If something goes wrong", blocks: [p(`If a payment has gone through but no link appeared, open your account page first — every gift you have paid for is listed there with its link. If it is missing, write to ${B.email} with your order number and we will publish it or refund you in full under the Cancellation & Refunds policy.`)] },
    ],
  },
];

export function legalDoc(slug: string): LegalDoc | undefined {
  return LEGAL_DOCS.find((d) => d.slug === slug);
}

/**
 * The server pages use this; the browser uses legal-nav.ts. This assertion is
 * what stops the two drifting apart silently.
 */
export function assertNavMatchesDocs(nav: readonly { slug: string }[]): void {
  const docs = LEGAL_DOCS.map((d) => d.slug).sort().join(",");
  const listed = [...nav].map((n) => n.slug).sort().join(",");
  if (docs !== listed) throw new Error(`legal-nav.ts is out of step with legal.ts: ${listed} vs ${docs}`);
}
