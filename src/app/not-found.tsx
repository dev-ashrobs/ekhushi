import Link from "next/link";

export default function NotFound() {
  return (
    <main className="legalpage">
      <h1>Page not found</h1>
      <p className="hint">The link may be mistyped, or the page may have moved.</p>
      <Link className="back" href="/">
        ← Start a gift
      </Link>
    </main>
  );
}
