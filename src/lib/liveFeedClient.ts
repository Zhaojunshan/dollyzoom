import { parsePublished } from "@/lib/performanceFeed.mjs";
import { browserPublicPath, LIVE_FEED_URL } from "@/lib/site";

export type LoadedFeedResult =
  | { ok: true; parsed: Extract<ReturnType<typeof parsePublished>, { ok: true }>; viaLiveApi: boolean }
  | { ok: false; error: "network" | "invalid" | "sensitive" | "local-only" };

/**
 * Load either the live 1-hour delayed Worker feed (when LIVE_FEED_URL is configured)
 * with automatic fallback to static /data/performance.json, or the opt-in demo sample.
 */
export async function fetchPublishedData(mode: "public" | "demo"): Promise<LoadedFeedResult> {
  if (mode === "public" && LIVE_FEED_URL.trim()) {
    try {
      const liveRes = await fetch(LIVE_FEED_URL.trim(), { cache: "no-store" });
      if (liveRes.ok) {
        const parsed = parsePublished(await liveRes.json());
        if (parsed.ok) {
          return { ok: true, parsed, viaLiveApi: true };
        }
      }
    } catch {
      // Fall through cleanly to bundled static performance.json
    }
  }

  try {
    const feedResponse = await fetch(browserPublicPath("/data/feed.json"), { cache: "no-store" });
    if (!feedResponse.ok) return { ok: false, error: "network" };
    const feed = await feedResponse.json();
    const path = mode === "demo" ? feed.demoPath : feed.performancePath;
    if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) {
      return { ok: false, error: "network" };
    }
    const dataResponse = await fetch(browserPublicPath(path), { cache: "no-store" });
    if (!dataResponse.ok) return { ok: false, error: "network" };
    const parsed = parsePublished(await dataResponse.json());
    if (!parsed.ok) {
      return { ok: false, error: parsed.error };
    }
    if (mode === "demo" && (parsed.kind !== "single" || parsed.accounts[0]?.source !== "demo")) {
      return { ok: false, error: "invalid" };
    }
    return { ok: true, parsed, viaLiveApi: false };
  } catch {
    return { ok: false, error: "network" };
  }
}
