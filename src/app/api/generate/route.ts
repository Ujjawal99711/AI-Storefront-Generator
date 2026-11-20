import { z } from "zod";
import { createStore } from "@/lib/db";
import { generateStore, UnusableInputError } from "@/lib/generate";
import { checkDescription } from "@/lib/input-check";
import { normalizeHandle } from "@/lib/instagram";
import { rateLimited, tooMany } from "@/lib/rate-limit";
import { isOurAvatar } from "@/lib/avatar";
import { LLMError } from "@/lib/llm";
import type { CreatorContext } from "@/lib/schema";

export const maxDuration = 60;

const Body = z.object({
  handle: z.string().max(200).optional().nullable(),
  tier: z.enum(["rich", "partial", "none"]).optional().nullable(),
  profile: z
    .object({
      name: z.string().max(100).nullable(),
      bio: z.string().max(600).nullable(),
      followers: z.number().int().nonnegative().nullable(),
      category: z.string().max(80).nullable(),
      // Only http(s) links; anything else (e.g. javascript:) is dropped.
      link: z.string().max(300).nullable().transform((v) => (v && /^https?:\/\//i.test(v) ? v : null)),
      // Only our own stored copy is accepted; any other URL is dropped.
      avatar: z.string().max(400).nullable().optional().transform((v) => (isOurAvatar(v) ? v : null)),
      verified: z.boolean().optional().default(false),
      avgLikes: z.number().int().nonnegative().nullable().optional().default(null),
      avgComments: z.number().int().nonnegative().nullable().optional().default(null),
      // Only posts whose image is in our storage and whose link is on instagram.com are kept.
      topPosts: z
        .array(z.object({ image: z.string().max(400), url: z.string().max(300), is_video: z.boolean(), likes: z.number().int().nonnegative().nullable() }))
        .max(3)
        .optional()
        .default([])
        .transform((ps) => ps.filter((p) => isOurAvatar(p.image) && /^https:\/\/(www\.)?instagram\.com\//i.test(p.url))),
      captions: z.array(z.string().max(400)).max(12),
    })
    .optional()
    .nullable(),
  description: z.string().max(600).optional().default(""),
  existingProduct: z.string().max(300).optional().default(""),
  skipDescription: z.boolean().optional().default(false),
});

function bioIsSubstantial(bio: string | null | undefined) {
  return (bio ?? "").trim().split(/\s+/).filter((w) => w.length > 1).length >= 12;
}

export async function POST(req: Request) {
  if (rateLimited(req, "generate", 20, 60 * 60_000)) return tooMany();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid", message: "Something was off with that request. Please try again." }, { status: 400 });
  }
  const b = parsed.data;
  const handle = b.handle ? normalizeHandle(b.handle) : null;
  const profile = handle ? b.profile ?? null : null;
  const tier: CreatorContext["tier"] = handle ? (profile ? b.tier ?? "partial" : "none") : "description_only";

  // Description is required unless the profile is rich, or a partial profile has a descriptive bio and the creator chose to skip.
  const required = !(tier === "rich" || (tier === "partial" && b.skipDescription && bioIsSubstantial(profile?.bio)));
  const verdict = checkDescription(b.description, { required });
  if (!verdict.ok) return Response.json({ error: "description", message: verdict.message }, { status: 422 });
  const existing = b.existingProduct.trim();
  if (existing) {
    const v = checkDescription(existing, { required: false });
    if (!v.ok) return Response.json({ error: "existing_product", message: "We couldn't read that product. Describe it in a few words, e.g. “1:1 resume review, ₹999”." }, { status: 422 });
  }

  const ctx: CreatorContext = {
    tier,
    handle,
    name: profile?.name ?? null,
    bio: profile?.bio ?? null,
    followers: profile?.followers ?? null,
    category: profile?.category ?? null,
    link: profile?.link ?? null,
    avatar: profile?.avatar ?? null,
    verified: profile?.verified ?? false,
    avg_likes: profile?.avgLikes ?? null,
    avg_comments: profile?.avgComments ?? null,
    top_posts: profile?.topPosts ?? [],
    captions: tier === "rich" ? profile?.captions ?? [] : [],
    creator_description: b.description.trim() || null,
    existing_product: existing || null,
  };

  try {
    const content = await generateStore(ctx);
    const { slug, edit_token } = await createStore(ctx, content);
    return Response.json({ slug, token: edit_token });
  } catch (e) {
    if (e instanceof UnusableInputError) {
      return Response.json(
        { error: "unusable", message: "We couldn't work out what you do from that. Try a line like “I teach exam strategy for SSC aspirants”." },
        { status: 422 },
      );
    }
    console.error("generate failed", e);
    const busy = e instanceof LLMError;
    return Response.json(
      {
        error: busy ? "busy" : "server",
        message: busy
          ? "Our AI is busy right now. Your details are saved here, just tap Try again."
          : "We couldn't save your store just now. Your details are saved here, just tap Try again.",
      },
      { status: 503 },
    );
  }
}
