import "server-only";
import { customAlphabet } from "nanoid";

const BUCKET = "avatars";
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const fileId = customAlphabet("abcdefghijkmnopqrstuvwxyz23456789", 16);

/** Public URL prefix of our avatar copies. Anything else is never accepted as an avatar. */
export function avatarPrefix(): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return base ? `${base.replace(/\/+$/, "")}/storage/v1/object/public/${BUCKET}/` : null;
}

/** Only our own storage URLs count as an avatar (blocks arbitrary images injected via the API). */
export function isOurAvatar(url: unknown): url is string {
  const prefix = avatarPrefix();
  return typeof url === "string" && !!prefix && url.startsWith(prefix) && /^[a-z0-9_.\-/]+$/i.test(url.slice(prefix.length));
}

/**
 * Downloads an image (the Instagram profile photo) and stores a permanent copy.
 * Returns the public URL, or null on any problem: the store then shows initials instead.
 */
export async function saveAvatarFromUrl(sourceUrl: string | null, handle: string, timeoutMs = 5000): Promise<string | null> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const prefix = avatarPrefix();
  if (!sourceUrl || !base || !key || !prefix || !/^https:\/\//i.test(sourceUrl)) return null;
  try {
    const img = await fetch(sourceUrl, { signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
    const type = (img.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!img.ok || !TYPES[type]) return null;
    const declared = Number(img.headers.get("content-length") ?? 0);
    if (declared > MAX_BYTES) return null;
    const bytes = Buffer.from(await img.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_BYTES) return null;

    const safeHandle = handle.replace(/[^a-z0-9_]/gi, "_").slice(0, 30) || "creator";
    const path = `${safeHandle}-${fileId()}.${TYPES[type]}`;
    const up = await fetch(`${base}/storage/v1/object/${BUCKET}/${path}`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": type,
        "Cache-Control": "31536000",
      },
      body: bytes,
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!up.ok) {
      console.error("avatar upload failed", up.status);
      return null;
    }
    return prefix + path;
  } catch (e) {
    console.error("avatar copy failed", e instanceof Error ? e.message : e);
    return null;
  }
}
