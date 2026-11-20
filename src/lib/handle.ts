/** Shared by client and server. */
const HANDLE_RE = /^[a-zA-Z0-9._]{1,30}$/;

/**
 * Accepts "@name", "name", "instagram.com/name", full URLs with extra paths
 * ("…/name/reels/#") and returns the bare username, or null if it can't be one.
 */
export function normalizeHandle(raw: string): string | null {
  let s = raw.trim();
  if (!s) return null;
  const url = s.match(/instagram\.com\/([^/?#\s]+)/i);
  if (url) s = url[1];
  s = s.replace(/^@+/, "").replace(/\/+$/, "");
  if (!HANDLE_RE.test(s)) return null;
  if (s.startsWith(".") || s.endsWith(".") || s.includes("..")) return null;
  // Instagram reserved paths that aren't profiles
  if (["p", "reel", "reels", "explore", "stories", "accounts"].includes(s.toLowerCase())) return null;
  return s.toLowerCase();
}
