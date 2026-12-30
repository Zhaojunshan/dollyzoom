/**
 * Public site facts and external funnel link slots.
 * Never store API keys, webhook secrets, passwords, or private account credentials here.
 */

export const SITE_URL = "https://dollyzoom.top";
export const SITE_NAME = "Trade Journal";
export const SIGNAL_DELAY_MINUTES = 60;

/**
 * Cloudflare Worker public delayed-feed endpoint (server-enforced 60m delay).
 * The frontend polls every LIVE_POLL_INTERVAL_MS and falls back to /data/performance.json on error.
 */
export const LIVE_FEED_URL = "https://api.dollyzoom.top/public-feed.json";
export const LIVE_POLL_INTERVAL_MS = 60_000;

/** Monthly subscription illustration figures (USD). Update here to reflect live plan pricing. */
export const PLANNED_MONTHLY_USD = 19;
export const COPY_MANAGEMENT_MONTHLY_USD = 99;

/**
 * External conversion destinations (replace empty strings with your live HTTPS URLs when ready).
 * Leave empty to display an inline enrollment-pending state instead of a broken link.
 */
export const EXTERNAL_LINKS = {
  /** Public X (Twitter) profile for daily execution recaps */
  xProfile: "https://x.com/cc32014",
  /** External checkout URL for real-time MT5 signal alerts ($19/mo) */
  signalSubscription: "https://whop.com/dollyzoom/real-time-mt5-signals/",
  /** External checkout URL for cloud-mirrored managed MT5 copy trading ($99/mo) */
  copyTrading: "https://whop.com/dollyzoom/managed-copy-trading/",
  /** Direct Telegram onboarding & pre-enrollment consultation desk */
  telegramDesk: "https://t.me/dollyzoom_desk",
  /** Optional public community channel (Telegram / Discord) for delayed recap updates */
  community: "",
} as const;

/**
 * Root-relative public URL. Production Pages hosting is the domain root.
 * NEXT_PUBLIC_BASE_PATH stays empty in that deploy.
 */
export function publicPath(path: string): string {
  const base = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${base}${suffix}`;
}

/** Resolve a same-origin data path on both the custom domain and a github.io project URL. */
export function browserPublicPath(path: string): string {
  const suffix = publicPath(path);
  if (typeof window === "undefined") return suffix;
  if (process.env.NEXT_PUBLIC_BASE_PATH) return suffix;
  if (
    process.env.NEXT_PUBLIC_RELATIVE_ASSETS === "1" &&
    window.location.hostname.endsWith("github.io")
  ) {
    const [first] = window.location.pathname.split("/").filter(Boolean);
    if (first === "dollyzoom") return `/dollyzoom${suffix.startsWith("/") ? suffix : `/${suffix}`}`;
  }
  return suffix;
}
