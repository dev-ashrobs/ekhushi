import { expect, type APIRequestContext } from "@playwright/test";

/**
 * Publishing needs an account now, so nearly every test needs one.
 *
 * A fresh email per test by default: the free-gift allowance is counted per
 * account, so tests that shared one would silently start failing in whatever
 * order they happened to run.
 */
let n = 0;
export function freshEmail(): string {
  n += 1;
  return `t${Date.now().toString(36)}${n}@example.in`;
}

export async function signIn(request: APIRequestContext, email = freshEmail()) {
  const res = await request.post("/api/dev/signin", { data: { email, name: "Test Person" } });
  expect(res.status(), "dev sign-in").toBe(200);
  return (await res.json()) as {
    id: string;
    email: string;
    name: string;
    isAdmin: boolean;
    isStaff: boolean;
  };
}
