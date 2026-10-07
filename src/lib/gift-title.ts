import { findOccasion } from "./flow";
import { templateSpec } from "@/templates/registry";

/**
 * What a published gift is called — the browser tab, and the line WhatsApp
 * shows when somebody pastes the link before anyone has tapped it.
 *
 * Two kinds of gift, and they need different answers.
 *
 * Twelve of the thirteen designs are a letter to one named person, and "For
 * Meera" is exactly right: the person who receives it sees their own name
 * before they open anything.
 *
 * The Dussehra greeting is the other kind. It is forwarded to a family group
 * the way a message is, so there is no recipient to name — and "For someone",
 * which is what the old fallback produced, reads like a bug. It is titled by
 * what it is and who sent it instead.
 */
export function giftTitle(
  templateKey: string,
  relationshipId: string | null,
  occasionId: string | null,
  content: Record<string, unknown>,
): string {
  const spec = templateSpec(templateKey);
  const occasion = findOccasion(relationshipId ?? "", occasionId ?? "");

  const addressed = Boolean(spec?.toName);
  if (addressed) {
    const to = text(content.to);
    return to ? `For ${to}` : "A gift";
  }

  /* Not addressed to anybody. `shareTitle` is the greeting itself — "Happy
     Dussehra" — rather than the catalogue label the builder shows, which is
     written for somebody choosing a design and not for somebody receiving
     one. */
  const headline = occasion?.shareTitle ?? occasion?.label ?? "A greeting";
  const from = text(content.from);
  /* "ki or se" reads as the forward it is, and tells the group who sent it
     before anyone taps. Dropped entirely when the sender left their name
     blank, rather than printing a dangling "— ki or se". */
  return from ? `${headline} — ${from} ki or se` : headline;
}

function text(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}
