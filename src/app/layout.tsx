import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader } from "next/font/google";

import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const editorial = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-editorial",
  display: "swap",
  preload: false,
});

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans",
  display: "swap",
  preload: false,
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} | Automated MT5 Signals & Closed-Trade Record`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Audit our automated MT5 execution through a 1-hour delayed public signal tape, full closed-trade ledger, and drawdown curves. Subscribe for real-time signals or managed copy trading. Published accounts are DEMO and unverified.",
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: `${SITE_NAME} | 1-Hour Delayed MT5 Signals & Track Record`,
    description:
      "Transparent automated MT5 trading track record with 1-hour delayed public tape, equity curves, and real-time subscriber plans. Published snapshots are DEMO and unverified.",
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: "/og-card.jpg",
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} — 1-Hour Delayed MT5 Automated Trading Desk`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} | 1-Hour Delayed MT5 Signals & Track Record`,
    description:
      "Audit automated MT5 executions, closed trades, fees, and drawdown before subscribing to real-time signals or managed copy trading.",
    images: ["/og-card.jpg"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${editorial.variable} ${plexSans.variable} ${plexMono.variable}`}>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:border focus:border-accent focus:bg-card focus:px-3.5 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-sm"
        >
          Skip to content
        </a>
        <Header />
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
