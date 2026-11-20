import "server-only";
import { saveAvatarFromUrl } from "./avatar";

export type ProfileTier = "rich" | "partial" | "none";
export type ProfileReason =
  | "ok"
  | "restricted"
  | "private"
  | "few_posts"
  | "not_found"
  | "timeout"
  | "error";

export type ProfileResult = {
  tier: ProfileTier;
  reason: ProfileReason;
  handle: string;
  profile: {
    name: string | null;
    bio: string | null;
    followers: number | null;
    category: string | null;
    link: string | null;
    /** Our own permanent copy of the Instagram profile photo (null if unavailable). */
    avatar: string | null;
    captions: string[];
    postCount: number;
  } | null;
};

export { normalizeHandle } from "./handle";

type ApifyItem = {
  username?: string;
  fullName?: string;
  biography?: string;
  followersCount?: number;
  businessCategoryName?: string | null;
  externalUrl?: string | null;
  profilePicUrl?: string | null;
  profilePicUrlHD?: string | null;
  private?: boolean;
  error?: string;
  errorDescription?: string;
  latestPosts?: { caption?: string | null }[];
};

const APIFY_URL =
  "https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items";

/** Total time we let the creator wait for Instagram before switching to the description route. */
const TIMEOUT_MS = 40_000;

export async function fetchInstagramProfile(handle: string): Promise<ProfileResult> {
  const token = process.env.APIFY_TOKEN;
  if (!token) return { tier: "none", reason: "error", handle, profile: null };

  let items: ApifyItem[];
  try {
    const res = await fetch(`${APIFY_URL}?timeout=${Math.floor(TIMEOUT_MS / 1000) - 2}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ usernames: [handle] }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (res.status === 408) return { tier: "none", reason: "timeout", handle, profile: null };
    if (!res.ok) {
      console.error("apify http", res.status);
      return { tier: "none", reason: "error", handle, profile: null };
    }
    items = (await res.json()) as ApifyItem[];
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    if (!timedOut) console.error("apify fetch failed", e);
    return { tier: "none", reason: timedOut ? "timeout" : "error", handle, profile: null };
  }

  const item = items?.[0];
  if (!item) return { tier: "none", reason: "error", handle, profile: null };
  if (item.error === "not_found") return { tier: "none", reason: "not_found", handle, profile: null };

  const captions = (item.latestPosts ?? [])
    .map((p) => (p.caption ?? "").replace(/\s+/g, " ").trim())
    .filter((c) => c.length >= 15)
    .slice(0, 12)
    .map((c) => c.slice(0, 380));

  // Instagram's image links expire within days, so copy the photo now. Never blocks the flow.
  const avatar = await saveAvatarFromUrl(item.profilePicUrlHD || item.profilePicUrl || null, handle);

  const profile = {
    name: item.fullName?.trim() || null,
    bio: item.biography?.trim() || null,
    followers: typeof item.followersCount === "number" ? item.followersCount : null,
    category: item.businessCategoryName ?? null,
    link: item.externalUrl ?? null,
    avatar,
    captions,
    postCount: item.latestPosts?.length ?? 0,
  };

  // Any other scraper error but with no usable data at all → treat as not readable.
  if (item.error && !profile.name && !profile.bio && profile.followers === null) {
    return { tier: "none", reason: "error", handle, profile: null };
  }

  let reason: ProfileReason = "ok";
  if (item.error && /restricted/i.test(item.error)) reason = "restricted";
  else if (item.private) reason = "private";
  else if (captions.length < 3) reason = "few_posts";

  return { tier: reason === "ok" ? "rich" : "partial", reason, handle, profile };
}
