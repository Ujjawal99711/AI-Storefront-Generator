/** The creator's own stores, remembered in this browser only, so they can come back without logging in. */
export type RecentStore = { slug: string; token: string; name: string };
const KEY = "asg:recent-stores";

export function recentStores(): RecentStore[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function rememberStore(s: RecentStore) {
  try {
    const list = [s, ...recentStores().filter((r) => r.slug !== s.slug)].slice(0, 5);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* private mode etc. — not critical */
  }
}

export function renameStore(slug: string, name: string) {
  try {
    const list = recentStores().map((r) => (r.slug === slug ? { ...r, name } : r));
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}
