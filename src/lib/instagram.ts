import "server-only";
import { saveAvatarFromUrl } from "./avatar";
import type { TopPost } from "./schema";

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
    /** Trust signals shown on the store, straight from Instagram. */
    verified: boolean;
    avgLikes: number | null;
    avgComments: number | null;
    topPosts: TopPost[];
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
  verified?: boolean;
  error?: string;
  errorDescription?: string;
  latestPosts?: ApifyPost[];
};

type ApifyPost = {
  caption?: string | null;
  likesCount?: number | null;
  commentsCount?: number | null;
  type?: string | null;
  displayUrl?: string | null;
  url?: string | null;
  shortCode?: string | null;
};

/** Average likes and comments per post. Posts with hidden like counts (null or negative) are skipped. */
function engagement(posts: ApifyPost[]) {
  const likes = posts.map((p) => p.likesCount).filter((n): n is number => typeof n === "number" && n >= 0);
  const comments = posts.map((p) => p.commentsCount).filter((n): n is number => typeof n === "number" && n >= 0);
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  return { avgLikes: avg(likes), avgComments: avg(comments) };
}

/** The creator's 3 most-engaged recent posts, with images copied to our storage (Instagram links expire). */
async function topPosts(posts: ApifyPost[], handle: string): Promise<TopPost[]> {
  const candidates = posts
    .filter((p) => p.displayUrl && (p.url || p.shortCode))
    .map((p) => ({ p, score: Math.max(p.likesCount ?? 0, 0) + Math.max(p.commentsCount ?? 0, 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  const saved = await Promise.all(
    candidates.map(async ({ p }) => {
      // Post images are larger than profile photos, so they get more time (downloads run in parallel).
      const image = await saveAvatarFromUrl(p.displayUrl ?? null, `${handle}-post`, 12_000);
      if (!image) return null;
      const url = p.url && /^https:\/\/(www\.)?instagram\.com\//i.test(p.url) ? p.url : `https://www.instagram.com/p/${p.shortCode}/`;
      return {
        image,
        url,
        is_video: /video|reel|clip/i.test(p.type ?? ""),
        likes: typeof p.likesCount === "number" && p.likesCount >= 0 ? p.likesCount : null,
      };
    }),
  );
  return saved.filter((x): x is TopPost => x !== null);
}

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

  // Instagram's image links expire within days, so copy the photo and top posts now. Never blocks the flow.
  const posts = item.latestPosts ?? [];
  const [avatar, top] = await Promise.all([
    saveAvatarFromUrl(item.profilePicUrlHD || item.profilePicUrl || null, handle),
    topPosts(posts, handle),
  ]);
  const { avgLikes, avgComments } = engagement(posts);

  const profile = {
    name: item.fullName?.trim() || null,
    bio: item.biography?.trim() || null,
    followers: typeof item.followersCount === "number" ? item.followersCount : null,
    category: item.businessCategoryName ?? null,
    link: item.externalUrl ?? null,
    avatar,
    verified: item.verified === true,
    avgLikes,
    avgComments,
    topPosts: top,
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
