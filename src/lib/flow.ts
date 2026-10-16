/**
 * The contract between the builder UI and the back end.
 *
 * Each occasion names the template it builds and the fields it collects. The
 * form renders from this list, the server validates against this list, and the
 * template adapter reads the same field ids. Adding an eleventh template is one
 * entry here plus one entry in the template registry — not UI work.
 */

export type FieldKind = "text" | "date" | "long" | "chips";

export type Field = {
  id: string;
  kind: FieldKind;
  label: string;
  required?: boolean;
  placeholder?: string;
  help?: string;
  options?: string[];
  /** Tappable half-sentences. A blank textarea is where people quit. */
  starters?: string[];
  /**
   * The same suggestions in a looser register, offered beside the plain ones
   * rather than instead of them.
   *
   * Short, lowercase, observational — the voice of an Indian food-delivery
   * billboard rather than imported internet slang. That is a deliberate
   * choice about shelf life: a line built on a joke about everyday life
   * still works next year, and a line built on whichever word was funny in
   * October does not. These pages stay up for twelve months.
   *
   * ONLY on designs whose reader is a peer — friends, a younger sibling, a
   * partner, an aise-hi surprise. Deliberately absent from Mumma, Papa,
   * both parents, bade bhaiya, badi didi, the parents' anniversary and the
   * festival greetings: the reader there is usually a generation up, the
   * tone lands badly, and the sender cannot take it back once the link has
   * gone. There is a test that fails if one appears on any of those.
   */
  mastiStarters?: string[];
};

export type Occasion = {
  id: string;
  label: string;
  sub: string;
  templateKey: TemplateKey;
  address?: string;
  /**
   * What the link is called when the design is not addressed to anybody.
   *
   * Only used by a design with no `toName` — the Dussehra greeting, which is
   * forwarded to a group rather than written to a person, so there is no
   * recipient to title it after. It is the greeting itself ("Happy
   * Dussehra"), not `label`: that one is written for somebody browsing the
   * catalogue, and "Dussehra greetings" is an odd thing to see arrive in a
   * family group chat. Falls back to `label` if left out.
   */
  shareTitle?: string;
  /**
   * The link-preview card image for this occasion, as a path under public/.
   * Only a design with its own `shareTitle` needs one — a festival greeting
   * that should arrive looking like a festival rather than like a gift.
   * Everything else gets the ordinary gift card.
   */
  shareImage?: string;
  /**
   * What this gift costs, as a plan id from src/lib/plans.ts.
   *
   * The price belongs to the occasion rather than to a tier the customer
   * picks, so "Mumma's birthday" simply is ₹49 and there is no cheaper
   * version of it to choose. The server reads this from the draft; the
   * browser never sends a price or a plan id.
   */
  planId: string;
  /**
   * The free version of this gift. Every occasion carries it — the offer is
   * one free site per account, whichever design they pick, so the allowance
   * is counted on the account rather than here.
   */
  freePlanId?: string;
  /**
   * Lines of the template's own copy this occasion replaces, by dotted path.
   *
   * Two occasions can share a design and still not share its words. The
   * friend versions reuse the partner templates, which say things like
   * "my love" — true of a partner and wrong for a friend. Overriding the few
   * lines that assume a romance is what lets one design serve both without a
   * second copy of the folder to keep in step.
   */
  configOverrides?: Record<string, unknown>;
  fields: Field[];
};

export type Relationship = {
  id: string;
  emoji: string;
  name: string;
  sub: string;
  title: string;
  occasions: Occasion[];
};

export type TemplateKey =
  | "her_birthday_blush"
  | "his_birthday_candlelit"
  | "couple_anniversary"
  | "mum_garden"
  | "dad_comic"
  | "both_parents_crayon"
  | "parents_anniversary"
  | "brother_gully"
  | "sister_mehendi"
  | "festival_dussehra"
  | "festival_chhath"
  | "special_her_subah"
  | "special_him_chhat"
  | "surprise_dabba";

const NAMES: Field[] = [
  {
    id: "to",
    kind: "text",
    label: "What do you actually call them?",
    required: true,
    placeholder: "Not their full name — the name you use",
    help: "Nicknames welcome. This is what the whole site says.",
  },
  { id: "from", kind: "text", label: "And you are?", placeholder: "How you want to sign off" },
];

const siblingFields = (bro: boolean, address: string): Field[] => [
  ...NAMES,
  {
    id: "call",
    kind: "chips",
    label: "Tum unhe kya bulate ho?",
    options: address === "by name" ? ["Naam se", bro ? "Bhai" : "Behen"] : [address, "Naam se"],
    help: "Bade ya chhote sirf address badalta hai — design dono ke liye same hai.",
  },
  {
    id: "moments",
    kind: "long",
    label: bro ? "Match highlights" : "Memories for the mehendi",
    placeholder: bro
      ? "One per line — the window, the alibi, the last gulab jamun."
      : "One per line. Each one stains part of the design in.",
    starters: bro
      ? [
          "The window incident, and who actually took the blame.",
          "He has never once told on me. Not once.",
          "Maggi at 2am, both of us standing in the kitchen.",
        ]
      : [
          "Sharing one dupatta because I forgot mine. Again.",
          "Every secret I gave her is still with her.",
          "She taught me how to answer relatives.",
        ],
    /* Only for the younger two. `address` is "by name" for chhota bhai and
       chhoti behen and the elder's own title for bade bhaiya and badi didi,
       which is the one thing already in scope here that tells them apart —
       and an elder sibling is exactly the reader this register is wrong
       for. */
    mastiStarters:
      address !== "by name"
        ? undefined
        : bro
          ? [
              "khidki tooti thi. ilzaam kis par aaya, woh alag kahani hai.",
              "aaj tak ghar pe nahi bataya. ek baar bhi nahi.",
              "raat ke do baje maggi, dono kitchen mein khade.",
            ]
          : [
              "ek dupatta, dono. kyunki main phir bhool gayi thi.",
              "jo bhi bataya, aaj tak uske paas hai. leak zero.",
              "rishtedaaron ko jawab dena isi ne sikhaya.",
            ],
  },
];

export const FLOW: Relationship[] = [
  {
    id: "partner",
    emoji: "\u{1F49B}",
    name: "Partner",
    sub: "Girlfriend, boyfriend, husband, wife",
    title: "Kya celebrate kar rahe ho?",
    occasions: [
      {
        id: "him",
        label: "Surprise him",
        sub: "His birthday",
        templateKey: "his_birthday_candlelit",
        planId: "yr_simple",
        freePlanId: "free7",
        fields: [
          ...NAMES,
          {
            id: "reasons",
            kind: "long",
            label: "Things you'd never say out loud",
            placeholder: "One per line. He opens them one at a time.",
            starters: [
              "The way you explain things you love — I could listen for hours.",
              "You are unbelievably steady when everything else isn't.",
              "You make me braver than I actually am.",
            ],
            mastiStarters: [
              "tum ek cheez samjhane lagte ho aur mera pura din theek ho jaata hai.",
              "sab log drama kar rahe hote hain, tum bas chai bana rahe hote ho.",
              "mujhse zyada confidence tumhe mujh par hai. weird, par chalega.",
            ],
          },
        ],
      },
      {
        id: "her",
        label: "Surprise her",
        sub: "Her birthday",
        templateKey: "her_birthday_blush",
        planId: "yr_detailed",
        freePlanId: "free7",
        fields: [
          ...NAMES,
          {
            id: "memories",
            kind: "long",
            label: "Moments for the timeline",
            placeholder: "One per line — the ones she'd remember too.",
            starters: [
              "The day we met, and how badly I played it.",
              "That trip where nothing went to plan and it was still the best week.",
              "The ordinary Tuesday I realised this was it.",
            ],
            mastiStarters: [
              "pehli baar mile the. maine socha smooth tha. nahi tha.",
              "woh trip jahan kuch plan ke hisaab se nahi hua. best week.",
              "ek normal mangalwar, bina kuch special ke. wahi din tha.",
            ],
          },
        ],
      },
      {
        id: "specialher",
        label: "Special her",
        sub: "No occasion — just because",
        templateKey: "special_her_subah",
        freePlanId: "free7",
        planId: "yr_detailed",
        fields: [
          ...NAMES,
          {
            id: "things",
            kind: "long",
            label: "Small things she does every day",
            placeholder: "One per line. She opens them one at a time.",
            help: "The ordinary ones work best here — this gift is not for a big day.",
            starters: [
              "You ask how my day was, and then you actually listen.",
              "You notice something is off before I say a word.",
              "You let me be completely unimpressive and still want me around.",
            ],
            mastiStarters: [
              "poochti ho din kaisa tha, aur phir sach mein sunti ho. rare.",
              "mere bolne se pehle pata chal jaata hai. kaise, abhi tak nahi samjha.",
              "main bilkul boring ho sakta hoon tumhare saamne. yeh bada deal hai.",
            ],
          },
        ],
      },
      {
        id: "specialhim",
        label: "Special him",
        sub: "No occasion — just because",
        templateKey: "special_him_chhat",
        freePlanId: "free7",
        planId: "yr_simple",
        fields: [
          ...NAMES,
          {
            id: "things",
            kind: "long",
            label: "Small things he does every day",
            placeholder: "One per line. He opens them one at a time.",
            help: "The ordinary ones work best here — this gift is not for a big day.",
            starters: [
              "You handle things without making them anyone else's problem.",
              "You take me seriously when I am not sure I should be.",
              "You are steady on the days when I am not.",
            ],
            mastiStarters: [
              "sab sambhal lete ho aur kisi ko batate bhi nahi. har baar.",
              "jis din mujhe khud par shaq hota hai, us din tum normal behave karte ho. kaafi hai.",
              "shor mein bhi tum wahi rehte ho. steady. boring. perfect.",
            ],
          },
        ],
      },
      {
        id: "anniv",
        label: "Your anniversary",
        sub: "Monthly or yearly",
        templateKey: "couple_anniversary",
        planId: "yr_simple",
        freePlanId: "free7",
        fields: [
          ...NAMES,
          {
            id: "start",
            kind: "date",
            label: "The day you count from",
            required: true,
            help: "Everything on the site counts itself from this — days together, months, the countdown.",
          },
          { id: "cadence", kind: "chips", label: "You mark it", options: ["Har mahina", "Har saal"] },
          {
            id: "firsts",
            kind: "long",
            label: "Your firsts",
            placeholder: "First message, first date… one per line.",
            starters: [
              "The first message — and how long I took to send it.",
              "First time I met your friends and survived it.",
              "The first time I said it and meant it.",
            ],
            mastiStarters: [
              "pehla message. draft mein chalees minute pada tha.",
              "pehli baar tumhare doston se mila. survive kiya.",
              "pehli baar kaha tha, aur sach mein mtlb tha.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "friends",
    emoji: "\u{1F91D}",
    name: "Friends",
    sub: "The ones you picked yourself",
    title: "Kiska birthday hai?",
    occasions: [
      {
        id: "him",
        label: "Surprise him",
        sub: "His birthday",
        templateKey: "his_birthday_candlelit",
        planId: "yr_simple",
        freePlanId: "free7",
        /* The same design the partner version uses, with the handful of lines
           that assume a romance written again for a friend. */
        configOverrides: {
          "cover.lede": "A card did not feel like it covered it this year. So I built you a small, glowing corner of the internet instead, and put a few things in it.",
          "reasons.title": "Things about you I think about a lot",
          "reasons.intro": "Tap each one to light it up.",
          "cake.wish": "Whatever you just wished for, I hope this is the year it happens. And if it needs a second pair of hands, you know where I am.",
          "gift.letter": "Some people you are related to and some people you just pick, and picking you was easily one of my better decisions. Thank you for being exactly who you are. Here is to another year of it.",
          "gift.signature": "Happy birthday, yaar. — {her}",
        },
        fields: [
          ...NAMES,
          {
            id: "reasons",
            kind: "long",
            label: "Things you'd never say to his face",
            placeholder: "One per line. He opens them one at a time.",
            starters: [
              "You show up. Every single time, without being asked.",
              "You are the one person I can say anything to and it stays there.",
              "Half my best stories have you in them.",
            ],
            mastiStarters: [
              "bulana nahi padta. bas aa jaata hai. har baar.",
              "meri aadhi best stories mein tu hai. baaki aadhi teri wajah se hain.",
              "jo tujhe bataya, wahin ruk gaya. aaj tak.",
            ],
          },
        ],
      },
      {
        id: "her",
        label: "Surprise her",
        sub: "Her birthday",
        templateKey: "her_birthday_blush",
        planId: "yr_detailed",
        freePlanId: "free7",
        configOverrides: {
          "landing.tagline": "I put a little something together for you. It only takes a few minutes to go through — I promise it's worth it. 💛",
          "landing.fromText": "— {you}",
          "navLabels": ["Start", "Our Story", "Make A Wish", "Your Gift"],
          "timeline.title": "A Few Of My Favourite Memories With You",
          "timeline.intro": "Every one of these made me smile all over again while I was putting this together.",
        },
        fields: [
          ...NAMES,
          {
            id: "memories",
            kind: "long",
            label: "Moments for the timeline",
            placeholder: "One per line — the ones she'd remember too.",
            starters: [
              "The day we became friends, which neither of us planned.",
              "That trip where nothing went right and we laughed the whole way.",
              "The night you picked up the phone when nobody else would have.",
            ],
            mastiStarters: [
              "dost kab bane pata hi nahi chala. plan to bilkul nahi tha.",
              "woh trip jahan sab kuch galat gaya aur hum hanste rahe.",
              "us raat tune phone uthaya tha. aur kisi ne nahi uthaya hota.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "parents",
    emoji: "\u{1FA94}",
    name: "Parents",
    sub: "Mumma, Papa, ya dono",
    title: "Kiska din special hai?",
    occasions: [
      {
        id: "mum",
        label: "Mumma's birthday",
        sub: "A garden that grows as she reads",
        templateKey: "mum_garden",
        planId: "yr_detailed",
        freePlanId: "free7",
        fields: [
          ...NAMES,
          {
            id: "things",
            kind: "long",
            label: "Things she does that you never thanked her for",
            placeholder: "One per line. Each one plants a flower.",
            starters: [
              "She knows something's wrong before I say a word.",
              "My favourite food just appears on bad days.",
              "She listens to the whole story, even the boring middle.",
            ],
          },
        ],
      },
      {
        id: "dad",
        label: "Papa's birthday",
        sub: "He's the hero of issue #1",
        templateKey: "dad_comic",
        planId: "yr_simple",
        freePlanId: "free7",
        fields: [
          ...NAMES,
          {
            id: "powers",
            kind: "long",
            label: "His superpowers",
            placeholder: "One per line — what he's unreasonably good at.",
            starters: [
              "Anything that breaks, he stares at it and it works again.",
              "He has never once been late to pick me up.",
              "His jokes are so bad they loop back around to good.",
            ],
          },
        ],
      },
      {
        id: "both",
        label: "Dono ke liye",
        sub: "Crayon on paper, from the kids",
        templateKey: "both_parents_crayon",
        planId: "yr_simple",
        freePlanId: "free7",
        fields: [
          ...NAMES,
          {
            id: "promises",
            kind: "long",
            label: "Your promises to them",
            placeholder: "One per line. They become tear-off coupons.",
            starters: [
              "One enormous hug, any time you ask.",
              "I'll tidy my room without being told. Once.",
              "One full hour of whatever you want to watch.",
            ],
          },
        ],
      },
      {
        id: "panniv",
        label: "Their anniversary",
        sub: "The seven vows, and how they kept them",
        templateKey: "parents_anniversary",
        planId: "yr_simple",
        freePlanId: "free7",
        fields: [
          ...NAMES,
          { id: "years", kind: "text", label: "How many years", placeholder: "30" },
          {
            id: "vows",
            kind: "long",
            label: "What each vow actually looked like at home",
            placeholder: "Up to seven lines. Skip and we'll leave gentle placeholders.",
            starters: [
              "Papa still won't eat until Ma has sat down.",
              "That whole year in and out of hospital, and neither of them said a word about it.",
              "Every relative who needed a place to stay got one.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "siblings",
    emoji: "\u{1F3CF}",
    name: "Siblings",
    sub: "Bhai ya behen, bade ya chhote",
    title: "Kaun hai — aur bade ya chhote?",
    occasions: [
      { id: "ybro", label: "Chhota bhai", sub: "Gully cricket scorecard", templateKey: "brother_gully", freePlanId: "free7", planId: "yr_simple", address: "by name", fields: siblingFields(true, "by name") },
      { id: "ebro", label: "Bade bhaiya", sub: "Gully cricket scorecard", templateKey: "brother_gully", freePlanId: "free7", planId: "yr_simple", address: "Bhaiya", fields: siblingFields(true, "Bhaiya") },
      { id: "ysis", label: "Chhoti behen", sub: "A mehendi night", templateKey: "sister_mehendi", freePlanId: "free7", planId: "yr_detailed", address: "by name", fields: siblingFields(false, "by name") },
      { id: "esis", label: "Badi didi", sub: "A mehendi night", templateKey: "sister_mehendi", freePlanId: "free7", planId: "yr_detailed", address: "Didi", fields: siblingFields(false, "Didi") },
    ],
  },
  {
    id: "festival",
    emoji: "\u{1F3F9}",
    name: "Tyohar",
    sub: "Shubhkamnayein — ghar aur doston ke liye",
    /* Not "kiske liye", the way every other category asks. One link goes to
       everybody, so the question is what is being sent, not who to. */
    title: "Kya bhej rahe ho?",
    occasions: [
      {
        id: "dussehra",
        label: "Dussehra greetings",
        sub: "Ek link, poore group ke liye",
        shareTitle: "Happy Dussehra",
        shareImage: "/og-dussehra.png",
        templateKey: "festival_dussehra",
        /* The only design on a different free plan: twenty days rather than
           seven, because a greeting sent a fortnight early would otherwise
           come down before the festival it is for. Paid is a year, same as
           everything else. */
        freePlanId: "free20",
        planId: "yr_simple",
        /* No "who is it for". Every other design here is a letter to one
           named person; this one is a greeting you forward to a family
           group, and there is no "Dear ___" at the top of it. Asking for a
           name would be collecting something the page never shows. */
        fields: [
          {
            id: "from",
            kind: "text",
            label: "Who is it from?",
            placeholder: "Your name",
            help: "The only name on it. Everyone you send it to sees the same page.",
          },
          {
            id: "wishes",
            kind: "long",
            label: "Your wishes",
            placeholder: "One per line.",
            help: "Four or five short lines read best. They appear one under the other.",
            starters: [
              "May the courage you need always arrive before the trouble does.",
              "May every Ravana in your year go up exactly as cleanly.",
              "May your house stay as full and as loud as it is today.",
            ],
          },
        ],
      },
      {
        id: "chhath",
        label: "Chhath Puja greetings",
        sub: "Chaar din ki vidhi, ek link mein",
        shareTitle: "Happy Chhath Puja",
        shareImage: "/og-chhath.png",
        templateKey: "festival_chhath",
        /* The ordinary free week, and then ₹29 — not a year.
           Chhath is four days in November and a greeting for it is worth
           nothing in March, so selling a year of hosting for it would be
           selling eleven months nobody wants. `chhath29` is priced and
           dated for exactly what it is: the link stays up until the
           festival ends, whenever it was bought. See plans.ts. */
        freePlanId: "free7",
        planId: "chhath29",
        /* No "who is it for", same as Dussehra. Chhath wishes go to a
           family group — one link, the same page for everybody — and there
           is no "Dear ___" at the top of it. */
        fields: [
          {
            id: "from",
            kind: "text",
            label: "Who is it from?",
            placeholder: "Your name",
            help: "The only name on it. Everyone you send it to sees the same page.",
          },
          {
            id: "wishes",
            kind: "long",
            label: "Your wishes",
            placeholder: "One per line.",
            help: "Four or five short lines read best. They appear one under the other.",
            starters: [
              "Suraj dev ki tarah aapka ghar roz ujala ho — bina naage, bina shor.",
              "Jo vrat aap rakhti hain, uska phal poore parivaar ko mile.",
              "Aur agle Chhath par hum sab phir isi tarah ikatthe hon.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "surprise",
    emoji: "\u{1F381}",
    name: "Aise hi",
    sub: "No occasion at all — bas surprise",
    title: "Kiske liye?",
    occasions: [
      {
        id: "direct",
        label: "Aise hi",
        sub: "Dabba, shayari, chalo",
        templateKey: "surprise_dabba",
        planId: "yr_simple",
        freePlanId: "free7",
        fields: [
          ...NAMES,
          {
            id: "notes",
            kind: "long",
            label: "The notes to pack in the dabba",
            placeholder: "One per line. They come out one at a time and never repeat.",
            starters: [
              "Kuch khaas baat nahin. Bas tumhara naam lena tha.",
              "Chai banate waqt do cup nikal liye. Phir yaad aaya tum yahan nahin ho.",
              "Aaj ke liye bas itna kaafi hai. You've done enough.",
            ],
            mastiStarters: [
              "koi kaam nahi tha. bas naam lena tha.",
              "chai banate waqt do cup nikal liye. phir yaad aaya.",
              "aaj ke liye itna kaafi hai. seriously, bas karo ab.",
            ],
          },
          { id: "moods", kind: "chips", label: "Group them by mood?", options: ["Haan, unhe chunne do", "Rakho random"] },
        ],
      },
    ],
  },
];

export function findOccasion(relationshipId: string, occasionId: string): Occasion | undefined {
  return FLOW.find((r) => r.id === relationshipId)?.occasions.find((o) => o.id === occasionId);
}

export function fieldsFor(relationshipId: string, occasionId: string): Field[] {
  return findOccasion(relationshipId, occasionId)?.fields ?? [];
}

/** Every occasion, flattened, with the relationship it sits under. */
export function allOccasions(): { relationshipId: string; relationship: Relationship; occasion: Occasion }[] {
  return FLOW.flatMap((r) => r.occasions.map((o) => ({ relationshipId: r.id, relationship: r, occasion: o })));
}

/**
 * The plan a gift is sold at, and the free one if a first is free.
 *
 * The single place the two are decided. Both the checkout screen and the
 * order endpoint call this with the draft's own relationship and occasion,
 * so there is no way for the browser to be quoted one price and charged
 * another — the same function answers for both.
 */
export function pricingFor(
  relationshipId: string,
  occasionId: string,
): { planId: string; freePlanId?: string } | undefined {
  const occasion = findOccasion(relationshipId, occasionId);
  if (!occasion) return undefined;
  return occasion.freePlanId
    ? { planId: occasion.planId, freePlanId: occasion.freePlanId }
    : { planId: occasion.planId };
}

/** Splits a textarea into non-empty lines. The whole list-field convention. */
export function lines(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}
