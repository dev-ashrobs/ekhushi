import type { Metadata } from "next";
import { env } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_SITE_URL),
  title: "e खुशी — banao, bhejo",
  description: "Small personal websites you give to someone. Build it free, pay only when you publish.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/*
          Loaded at runtime rather than through next/font/google on purpose.
          next/font downloads the faces during `next build`, which makes every
          build depend on fonts.googleapis.com being reachable — it fails in a
          restricted network and in most offline CI images.

          The better end state is next/font/local with the .woff2 files
          committed: self-hosted, no third party in the request path, no build
          time network. Do that by dropping the files in src/app/fonts/ and
          setting --font-display / --font-body on <html>; globals.css already
          reads those two variables, so nothing else changes.

          eslint-disable below: the rule targets the Pages Router's _document.
        */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700;800&family=Mukta:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
