"use client";

import { useState } from "react";

export default function InvoiceForm({ reference, current }: { reference: string; current: string | null }) {
  const [value, setValue] = useState(current ?? "");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const changed = value.trim() !== (current ?? "").trim();

  async function save() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/invoice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ref: reference, invoiceNo: value.trim(), reason: reason.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not change it.");
      setMsg("Saved.");
      setReason("");
      // Re-render the row from the server so the history appears under it.
      window.location.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not change it.");
      setBusy(false);
    }
  }

  return (
    <form
      className="invform"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed && reason.trim().length >= 3) void save();
      }}
    >
      <label className="vh" htmlFor={`inv-${reference}`}>
        Invoice number for {reference}
      </label>
      <input
        id={`inv-${reference}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="EK/2026-27/00001"
        autoComplete="off"
      />
      <label className="vh" htmlFor={`why-${reference}`}>
        Why it is changing
      </label>
      <input
        id={`why-${reference}`}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Why it is changing"
        autoComplete="off"
        hidden={!changed}
      />
      <button type="submit" disabled={busy || !changed || reason.trim().length < 3}>
        {busy ? "Saving…" : "Change"}
      </button>
      {msg ? (
        <span className="changelog" role="status">
          {msg}
        </span>
      ) : null}
    </form>
  );
}
