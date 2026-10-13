import Builder from "./builder";
import { readAnonId } from "@/lib/anon";
import { currentUser } from "@/lib/auth";
import { businessDetails, mockSettleAllowed, paymentsReady } from "@/lib/env";
import { firstOrderDiscountLeft } from "@/lib/discount";
import { freeDays, freeGiftLeft } from "@/lib/free-tier";
import { festivalWindows } from "@/lib/festival";
import { googleConfigured } from "@/lib/google";

/**
 * Read per request, not at build time.
 *
 * Without this Next prerenders the page and bakes whatever PAYMENTS_MODE was
 * set during the build into the HTML — so switching the host's environment
 * variable to `live` would change nothing until someone happened to redeploy,
 * and the site would keep saying publishing is closed with no clue why.
 * Anything that gates money is read at request time.
 *
 * Who is signed in and what is still free for them belong here for the same
 * reason: neither is something a build can know.
 */
export const dynamic = "force-dynamic";

export default async function Home() {
  const account = await currentUser();
  return (
    <Builder
      paymentsReady={paymentsReady()}
      /* Separate from paymentsReady on purpose. "Payments work" and "no money
         actually moves" are two different facts, and the checkout screen was
         announcing the second whenever the first was true — so a live sale
         would have told the customer nothing was being charged. */
      testMode={mockSettleAllowed()}
      supportEmail={businessDetails.email}
      account={account}
      signInAvailable={googleConfigured()}
      /* Staff never run out, so the offer never has to be withdrawn from
         them. Said here rather than inside freeGiftLeft: that function
         answers "has this person spent their allowance", which is still a
         plain yes for staff — they are simply not held to it. */
      freeLeft={account?.isStaff === true || (await freeGiftLeft({ userId: account?.id, anonId: await readAnonId() }))}
      freeDays={freeDays()}
      discountLeft={await firstOrderDiscountLeft(account?.id)}
      festivals={festivalWindows()}
    />
  );
}
