import type { TemplateKey } from "@/lib/flow";

/**
 * How a stored gift becomes a template's config object.
 *
 * The ten microsites are shipped as they were designed — their own HTML, CSS
 * and JS, each reading one global config object. Nothing is re-implemented in
 * React, so the audited contrast work and the behaviour they were tested with
 * survive intact, and an eleventh template is a folder plus an entry here.
 *
 * `listKey` is a dotted path to the array a template repeats, and `textKey` is
 * the field inside each item that the person's own sentence goes into. Items
 * keep every other field from the template's defaults, so the icons, dates and
 * flourishes that make each design work are still there when someone writes
 * three lines and stops.
 */
export type TemplateSpec = {
  dir: string;
  /** The global the template's own scripts read. Each one differs. */
  configGlobal: string;
  /** First entry is the entry point. */
  pages: string[];
  /**
   * The config field that holds the person this gift is addressed to, or
   * absent when the design is not addressed to anybody.
   *
   * Twelve of the thirteen designs are a letter: written to one named person
   * and meaningless without them, which is why the order endpoint refuses to
   * publish one with the name left blank. The Dussehra greeting is the other
   * kind — a broadcast, forwarded to a family group the way a message is,
   * with no "Dear ___" at the top. Leaving this out is how a design says so,
   * and everything that labels a gift by its recipient checks for it.
   */
  toName?: string;
  fromName: string;
  /** Which builder field supplies the repeated list. */
  listField: string;
  listKey: string;
  textKey: string;
  /**
   * The config field this template's own script reads for its one optional
   * photograph. Every template shipped so far uses `coverPhoto`; it is per
   * template rather than a constant so an eleventh can name it differently,
   * or leave it out entirely and take no photo at all.
   */
  photoKey?: string;
  /**
   * This design ships spoken guidance in its config.js, so the builder offers
   * the choice. Rolled out one template at a time rather than all ten at
   * once: the lines have to be written for each design's own scenes, and a
   * voice reading the wrong instructions is worse than no voice.
   */
  voice?: true;
  extra?: (content: Record<string, unknown>) => Record<string, unknown>;
};

export const TEMPLATES: Record<TemplateKey, TemplateSpec> = {
  her_birthday_blush: {
    dir: "her-birthday-blush",
    configGlobal: "VALENTINE_CONFIG",
    pages: ["index.html", "timeline.html", "wish.html", "gift.html"],
    toName: "herName",
    fromName: "yourName",
    listField: "memories",
    listKey: "timeline",
    textKey: "text",
    photoKey: "coverPhoto",
    voice: true,
  },
  his_birthday_candlelit: {
    dir: "his-birthday-candlelit",
    configGlobal: "MICROSITE_CONFIG",
    pages: ["index.html"],
    toName: "hisName",
    fromName: "herName",
    listField: "reasons",
    listKey: "reasons.items",
    textKey: "text",
    photoKey: "coverPhoto",
    voice: true,
  },
  couple_anniversary: {
    dir: "anniversary-couple-counted",
    configGlobal: "COUPLE_CONFIG",
    pages: ["index.html"],
    toName: "partnerName",
    fromName: "yourName",
    listField: "firsts",
    listKey: "firsts.items",
    textKey: "what",
    photoKey: "coverPhoto",
    extra: (c) => (typeof c.start === "string" && c.start ? { startDate: c.start } : {}),
    voice: true,
  },
  mum_garden: {
    dir: "for-mum-garden",
    configGlobal: "MUM_CONFIG",
    pages: ["index.html"],
    toName: "mumName",
    fromName: "childName",
    listField: "things",
    listKey: "things.items",
    textKey: "text",
    photoKey: "coverPhoto",
    voice: true,
  },
  dad_comic: {
    dir: "for-dad-superhero-comic",
    configGlobal: "DAD_CONFIG",
    pages: ["index.html"],
    toName: "dadName",
    fromName: "childName",
    listField: "powers",
    listKey: "powers.items",
    // The comic panel keeps its short power name and icon; the sentence the
    // person wrote is the reveal underneath it.
    textKey: "say",
    photoKey: "coverPhoto",
    voice: true,
  },
  both_parents_crayon: {
    dir: "for-both-parents-crayon",
    configGlobal: "PARENTS_CONFIG",
    pages: ["index.html"],
    toName: "parents",
    fromName: "childName",
    listField: "promises",
    listKey: "coupons.items",
    textKey: "text",
    photoKey: "coverPhoto",
    voice: true,
  },
  parents_anniversary: {
    dir: "anniversary-parents-saat-phere",
    configGlobal: "ANNIV_CONFIG",
    pages: ["index.html"],
    toName: "parentNames",
    fromName: "childName",
    listField: "vows",
    listKey: "phere.vows",
    textKey: "kept",
    photoKey: "coverPhoto",
    extra: (c) => (typeof c.years === "string" && c.years ? { years: c.years } : {}),
    voice: true,
  },
  brother_gully: {
    dir: "for-brother-gully-cricket",
    configGlobal: "BRO_CONFIG",
    pages: ["index.html"],
    toName: "broName",
    fromName: "yourName",
    listField: "moments",
    listKey: "highlights.items",
    textKey: "what",
    photoKey: "coverPhoto",
    voice: true,
  },
  sister_mehendi: {
    dir: "for-sister-mehendi",
    configGlobal: "SIS_CONFIG",
    pages: ["index.html"],
    toName: "sisName",
    fromName: "yourName",
    listField: "moments",
    listKey: "palm.items",
    textKey: "what",
    photoKey: "coverPhoto",
    voice: true,
  },
  special_her_subah: {
    dir: "special-her-subah",
    configGlobal: "SUBAH_CONFIG",
    pages: ["index.html"],
    toName: "herName",
    fromName: "yourName",
    listField: "things",
    listKey: "roz.items",
    textKey: "text",
    photoKey: "coverPhoto",
    voice: true,
  },
  special_him_chhat: {
    dir: "special-him-chhat",
    configGlobal: "CHHAT_CONFIG",
    pages: ["index.html"],
    toName: "hisName",
    fromName: "yourName",
    listField: "things",
    listKey: "roz.items",
    textKey: "text",
    photoKey: "coverPhoto",
    voice: true,
  },
  festival_dussehra: {
    dir: "festival-dussehra",
    configGlobal: "DUSSEHRA_CONFIG",
    pages: ["index.html"],
    // No toName: a Dussehra greeting goes to a group, not to a person.
    fromName: "fromName",
    listField: "wishes",
    listKey: "wishes.items",
    textKey: "text",
    photoKey: "coverPhoto",
    voice: true,
  },
  festival_chhath: {
    dir: "festival-chhath",
    configGlobal: "CHHATH_CONFIG",
    pages: ["index.html"],
    // No toName: Chhath wishes go to a group, not to a person.
    fromName: "fromName",
    listField: "wishes",
    listKey: "wishes.items",
    textKey: "text",
    photoKey: "coverPhoto",
    voice: true,
  },
  surprise_dabba: {
    dir: "surprise-dabba-shayari-chalo",
    configGlobal: "DABBA_CONFIG",
    pages: ["index.html"],
    toName: "toName",
    fromName: "fromName",
    listField: "notes",
    listKey: "dabba.notes",
    textKey: "text",
    photoKey: "coverPhoto",
    voice: true,
  },
};

export function templateSpec(key: string): TemplateSpec | undefined {
  return TEMPLATES[key as TemplateKey];
}

export const TEMPLATE_KEYS = Object.keys(TEMPLATES) as TemplateKey[];
