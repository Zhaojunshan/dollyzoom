import type { Metadata } from "next";

import { LegalDocument } from "@/components/LegalDocument";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How Trade Journal handles static MT5 snapshots, browser-local tools, and external subscription links.",
  alternates: { canonical: "/privacy/" },
};

export default function PrivacyPage() {
  return (
    <LegalDocument title="Privacy" updated="December 25, 2026">
      <p>This note applies to {SITE_URL}.</p>
      <h2>The public static file</h2>
      <p>
        The overview and delayed signal tape read static JSON exports hosted on this site. They contain closed-trade statistics, timestamps, currency, time zone, and point equity readings for the published DEMO snapshots (Demo 60171469 and Demo 60071404). No broker password, server name, session token, or private client account detail is stored in the site repository.
      </p>
      <h2>What this static site does not collect</h2>
      <p>
        This static website has no on-site login database, contact form, or card input. The position calculator and local journal run entirely inside your browser and do not upload imported files to our servers. When external subscription or onboarding links are enabled, billing and account data are processed directly by those external providers under their own privacy policies.
      </p>
      <h2>Browser storage</h2>
      <p>
        Only two preferences are stored locally in your browser: whether the fictional interface sample is active, and any local journal you explicitly import on the Tools page. Clearing site data removes both immediately.
      </p>
      <h2>Static hosting</h2>
      <p>
        Pages are served as static files via GitHub Pages, which manages standard HTTP connection logs under GitHub privacy policies.
      </p>
    </LegalDocument>
  );
}
