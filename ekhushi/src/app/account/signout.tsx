"use client";

import { useState } from "react";

/**
 * Signing out is a POST, not a link.
 *
 * A GET that changes state can be triggered by anything that renders a URL —
 * a prefetch, an image tag on another site — and logging someone out from an
 * email is a small, real nuisance.
 */
export default function SignOut() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="legal-link"
      style={{ paddingLeft: 0, cursor: "pointer" }}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void fetch("/api/auth/signout", { method: "POST" })
          .then(() => {
            window.location.href = "/";
          })
          .catch(() => setBusy(false));
      }}
    >
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
