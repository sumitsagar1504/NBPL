import type { Metadata } from "next";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "@fontsource-variable/inter";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  ),
  title: { default: "Nalanda Badminton Premier League", template: "%s | NBPL" },
  description:
    "Official home of the Nalanda Badminton Premier League in Bihar Sharif. Follow fixtures, live scores, results and standings.",
  icons: { icon: "/nbpl-logo.png" },
  openGraph: {
    type: "website",
    title: "Nalanda Badminton Premier League",
    description:
      "Fixtures, live scores and standings from Bihar Sharif, Nalanda.",
    images: ["/api/og"],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
