import { describe, expect, it } from "vitest";
import { allOccasions, FLOW } from "@/lib/flow";

/**
 * The two registers of starter suggestions.
 *
 * The plain set is on every design. The loose one — short, lowercase,
 * Hinglish — is only on the designs whose reader is a peer, and that is the
 * part worth a test: it is a content decision that is easy to widen by
 * accident later, and the cost of getting it wrong is a page somebody has
 * already sent to their mother.
 */

/** Relationship/occasion ids where the reader is roughly the sender's own age. */
const PEERS = new Set([
  "partner/him",
  "partner/her",
  "partner/specialher",
  "partner/specialhim",
  "partner/anniv",
  "friends/him",
  "friends/her",
  "siblings/ybro",
  "siblings/ysis",
  "surprise/direct",
]);

type Row = { key: string; label: string; plain: string[]; masti: string[] };

function rows(): Row[] {
  const out: Row[] = [];
  for (const { relationshipId, occasion } of allOccasions()) {
    for (const f of occasion.fields) {
      if (!f.starters && !f.mastiStarters) continue;
      out.push({
        key: `${relationshipId}/${occasion.id}`,
        label: `${occasion.label} · ${f.id}`,
        plain: f.starters ?? [],
        masti: f.mastiStarters ?? [],
      });
    }
  }
  return out;
}

describe("who gets the loose register", () => {
  it("is nobody outside the peer-to-peer designs", () => {
    /* Mumma, Papa, both parents, bade bhaiya, badi didi, the parents'
       anniversary and both festival greetings. The reader there is usually
       a generation up, and the sender cannot take it back once the link has
       gone out. */
    for (const r of rows()) {
      if (PEERS.has(r.key)) continue;
      expect(r.masti, `${r.label} (${r.key}) should have no loose starters`).toEqual([]);
    }
  });

  it("is every peer-to-peer design that has suggestions at all", () => {
    const covered = rows().filter((r) => r.masti.length > 0).map((r) => r.key);
    expect([...new Set(covered)].sort()).toEqual([...PEERS].sort());
  });

  it("never leaves an elder sibling with the younger one's lines", () => {
    /* Both share one field builder and differ only by `address`, so this is
       exactly the place a change would leak across. */
    const sib = FLOW.find((r) => r.id === "siblings")!;
    for (const o of sib.occasions) {
      const field = o.fields.find((f) => f.id === "moments")!;
      const younger = o.id === "ybro" || o.id === "ysis";
      expect(Boolean(field.mastiStarters), `${o.label}`).toBe(younger);
    }
  });
});

describe("the suggestions themselves", () => {
  it("offers the same number in both registers, so neither looks like the real one", () => {
    for (const r of rows()) {
      if (!r.masti.length) continue;
      expect(r.masti.length, r.label).toBe(r.plain.length);
    }
  });

  it("never repeats a plain line in the loose set", () => {
    for (const r of rows()) {
      for (const line of r.masti) {
        expect(r.plain, `${r.label}: "${line}" is in both`).not.toContain(line);
      }
    }
  });

  it("keeps every line short enough to read on a phone", () => {
    /* These are tappable buttons in a narrow column. A long one wraps to
       four lines and stops looking tappable. */
    for (const r of rows()) {
      for (const line of [...r.plain, ...r.masti]) {
        expect(line.length, `${r.label}: "${line}"`).toBeLessThanOrEqual(90);
      }
    }
  });

  it("has no line that is only a slang word", () => {
    /* The register is observational, not vocabulary. A line that is just
       the joke word is the kind that reads as dated in six months, which
       matters because these pages stay up for twelve. */
    const faddish = /\b(rizz|no cap|delulu|sigma|skibidi|gyatt|bussin|sheesh)\b/i;
    for (const r of rows()) {
      for (const line of r.masti) {
        expect(faddish.test(line), `${r.label}: "${line}"`).toBe(false);
      }
    }
  });
});
