"use client";

import { useState } from "react";

export type AccountNote = {
  id: string;
  body: string;
  name: string | null;
  /** Already formatted on the server: formatting it here would not match. */
  at: string;
};

/**
 * What the person who received a gift wrote back.
 *
 * This is the only route the words take. There is no email sender anywhere in
 * this app, so a note that is not shown here is a note nobody ever reads —
 * which is why it sits open on the row rather than behind a link.
 *
 * Removing one hides it rather than deleting it. Somebody being abused through
 * a public box needs it off their page at once; a complaint answered next week
 * still needs the row.
 */
export default function Notes({ slug, notes }: { slug: string; notes: AccountNote[] }) {
  const [gone, setGone] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  const shown = notes.filter((n) => !gone.includes(n.id));
  if (shown.length === 0) return null;

  async function remove(id: string) {
    setErr("");
    setBusy(id);
    try {
      const res = await fetch(`/api/gift/${encodeURIComponent(slug)}/note`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error("Could not remove that.");
      setGone((g) => [...g, id]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not remove that.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="notesbox">
      <span className="noteshead">
        💛 {shown.length} {shown.length === 1 ? "message" : "messages"} back
      </span>
      {shown.map((n) => (
        <blockquote className="notecard" key={n.id}>
          {/* Plain text, printed as text. Never dangerouslySetInnerHTML:
              anyone with the link can write this. */}
          <p>{n.body}</p>
          <footer>
            {n.name ? <b>{n.name}</b> : <i>Naam nahi likha</i>} · {n.at}
            <button
              className="notedel"
              type="button"
              onClick={() => void remove(n.id)}
              disabled={busy === n.id}
              aria-label="Remove this message"
            >
              {busy === n.id ? "Removing…" : "Remove"}
            </button>
          </footer>
        </blockquote>
      ))}
      {err ? (
        <span className="keeperr" role="alert">
          {err}
        </span>
      ) : null}
    </div>
  );
}
