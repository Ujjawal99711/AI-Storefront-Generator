import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { customAlphabet } from "nanoid";
import { timingSafeEqual } from "node:crypto";
import type { CreatorContext, StoreContent } from "./schema";

let client: SupabaseClient | null = null;

/** Server-only client using the secret key. The browser never talks to the database. */
function db(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) throw new Error("Supabase is not configured");
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}

const suffix = customAlphabet("abcdefghjkmnpqrstuvwxyz23456789", 4);
const token = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", 24);

function slugify(base: string) {
  const s = base
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
  return `${s || "store"}-${suffix()}`;
}

export type StoreRow = {
  id: string;
  slug: string;
  edit_token: string;
  source: "instagram" | "description";
  ig_handle: string | null;
  input: CreatorContext;
  content: StoreContent;
  published: boolean;
  created_at: string;
  updated_at: string;
};

export async function createStore(ctx: CreatorContext, content: StoreContent) {
  const row = {
    slug: slugify(ctx.handle ?? content.creator.display_name),
    edit_token: token(),
    source: ctx.handle ? "instagram" : "description",
    ig_handle: ctx.handle,
    input: ctx,
    content,
    published: false,
  };
  const { data, error } = await db().from("stores").insert(row).select("slug, edit_token").single();
  if (error) throw error;
  return data as { slug: string; edit_token: string };
}

export async function getStore(slug: string): Promise<StoreRow | null> {
  const { data, error } = await db().from("stores").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return (data as StoreRow) ?? null;
}

/** Returns the store only if the edit token matches. */
export async function getStoreForEdit(slug: string, editToken: string): Promise<StoreRow | null> {
  if (!editToken) return null;
  const store = await getStore(slug);
  if (!store) return null;
  const a = Buffer.from(store.edit_token);
  const b = Buffer.from(editToken);
  // Constant-time comparison so the token can't be guessed by timing responses.
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return store;
}

export async function saveStore(slug: string, content: StoreContent, publish: boolean) {
  const { error } = await db()
    .from("stores")
    .update({ content, ...(publish ? { published: true } : {}), updated_at: new Date().toISOString() })
    .eq("slug", slug);
  if (error) throw error;
}

export async function recordEvent(slug: string, type: "view" | "click", productId?: string) {
  const { data } = await db().from("stores").select("id").eq("slug", slug).eq("published", true).maybeSingle();
  if (!data) return;
  await db().from("events").insert({ store_id: data.id, type, product_id: productId ?? null });
}

export async function getStats(storeId: string) {
  const { data, error } = await db().from("events").select("type, product_id").eq("store_id", storeId);
  if (error) return { views: 0, clicks: 0, byProduct: {} as Record<string, number> };
  const byProduct: Record<string, number> = {};
  let views = 0;
  let clicks = 0;
  for (const e of data) {
    if (e.type === "view") views++;
    else {
      clicks++;
      if (e.product_id) byProduct[e.product_id] = (byProduct[e.product_id] ?? 0) + 1;
    }
  }
  return { views, clicks, byProduct };
}

export async function keepAlive() {
  const { error } = await db().from("stores").select("id").limit(1);
  if (error) throw error;
}
