/**
 * Every amount in this file is an integer number of paise. Rupee floats are
 * how a bill ends up a paisa short of its own total, and Razorpay works in
 * paise anyway, so the conversion never happens.
 */
/**
 * Set NEXT_PUBLIC_GST_RATE to "0" until the business is registered under GST.
 *
 * A business that is not GST-registered must not collect GST, so this is not a
 * display preference — with the rate at 0 the tax line disappears from the
 * bill, the invoice and the pricing page, and the advertised price is simply
 * the price. Ask your CA which applies to you before changing it.
 */
/**
 * Unset means zero, not eighteen percent.
 *
 * This used to default to 0.18, which is the wrong way round for a business
 * that is registered but has no GSTIN yet: forgetting one environment
 * variable then puts "GST @ 18%" on every bill and every invoice for tax
 * that is not being collected and cannot be remitted. Showing no tax when
 * some is due is a correction; charging tax you are not registered for is a
 * different kind of problem. So the unsafe direction needs the deliberate
 * act — set NEXT_PUBLIC_GST_RATE=0.18 on the day the GSTIN arrives.
 */
function readRate(): number {
  const raw = process.env.NEXT_PUBLIC_GST_RATE;
  if (raw === undefined || raw === "") return 0;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n >= 1) return 0;
  return n;
}

export const GST_RATE = readRate();
export const GST_APPLICABLE = GST_RATE > 0;
export const GST_PERCENT_LABEL = `${Math.round(GST_RATE * 1000) / 10}%`;

export type Split = { basePaise: number; gstPaise: number; totalPaise: number };

/**
 * The advertised price is what gets charged, so the base is derived from the
 * total and the tax line is the remainder. Rounding both independently is what
 * produces invoices that do not add up.
 */
export function splitInclusiveGst(totalPaise: number, rate: number = GST_RATE): Split {
  if (!Number.isInteger(totalPaise) || totalPaise < 0) {
    throw new Error(`totalPaise must be a non-negative integer, got ${totalPaise}`);
  }
  const basePaise = Math.round(totalPaise / (1 + rate));
  return { basePaise, gstPaise: totalPaise - basePaise, totalPaise };
}

export function formatInr(paise: number): string {
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const pais = String(abs % 100).padStart(2, "0");
  return `${sign}₹${rupees.toLocaleString("en-IN")}.${pais}`;
}

/**
 * GST invoice numbers must be a continuous series per financial year, and the
 * Indian financial year starts on 1 April.
 */
export function financialYear(d: Date = new Date()): string {
  const y = d.getUTCFullYear();
  const start = d.getUTCMonth() >= 3 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}
