import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LEGAL_DOCS, legalDoc, type Block } from "@/lib/legal";
import { LEGAL_NAV } from "@/lib/legal-nav";

/**
 * Statically generated at build time. Razorpay's activation checker fetches
 * these URLs, and it must get the text in the HTML it receives — not after a
 * client-side render.
 */
export function generateStaticParams() {
  return LEGAL_DOCS.map((d) => ({ doc: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const doc = legalDoc((await params).doc);
  return { title: doc ? `${doc.title} — e खुशी` : "Not found" };
}

/** Anything left in [brackets] is an unfilled business detail, and it shows. */
function Text({ value }: { value: string }) {
  const parts = value.split(/(\[[^\]]+\])/g);
  return (
    <>
      {parts.map((part, i) =>
        /^\[[^\]]+\]$/.test(part) ? (
          <span className="fill" key={i}>
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        if (b.kind === "p") return <p key={i}><Text value={b.text} /></p>;
        if (b.kind === "list")
          return (
            <ul key={i}>
              {b.items.map((it, j) => (
                <li key={j}><Text value={it} /></li>
              ))}
            </ul>
          );
        if (b.kind === "callout")
          return (
            <div className="note" key={i}>
              {b.lines.map((l, j) => (
                <p key={j} style={{ margin: 0 }}><Text value={l} /></p>
              ))}
            </div>
          );
        return (
          <table key={i}>
            <thead>
              <tr>{b.head.map((h, j) => <th key={j}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {b.rows.map((r, j) => (
                <tr key={j}>{r.map((c, k) => <td key={k}><Text value={c} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        );
      })}
    </>
  );
}

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const doc = legalDoc((await params).doc);
  if (!doc) notFound();

  return (
    <main className="legalpage">
      <Link className="back" href="/">
        ← Back
      </Link>
      <h1>{doc.title}</h1>
      {doc.updated ? <p className="hint">Last updated {doc.updated}</p> : null}

      {doc.sections.map((s, i) => (
        <section key={i}>
          {s.heading ? <h2 className="q" style={{ fontSize: "1.15rem", marginTop: "1.6rem" }}>{s.heading}</h2> : null}
          <Blocks blocks={s.blocks} />
        </section>
      ))}

      <nav aria-label="Policies">
        {LEGAL_NAV.map((n) => (
          <Link key={n.slug} href={`/legal/${n.slug}`}>
            {n.title}
          </Link>
        ))}
      </nav>
    </main>
  );
}
