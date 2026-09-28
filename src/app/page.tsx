import Builder from "./builder";
import { readAnonId } from "@/lib/anon";
import { currentUser } from "@/lib/auth";
import { businessDetails, paymentsReady } from "@/lib/env";
import { freeOffersLeft } from "@/lib/free-tier";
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
      supportEmail={businessDetails.email}
      account={account}
      signInAvailable={googleConfigured()}
      freeLeft={await freeOffersLeft({ userId: account?.id, anonId: await readAnonId() })}
    />
  );
}
