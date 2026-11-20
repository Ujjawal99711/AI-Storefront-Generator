import { z } from "zod";

/** Product formats the generator may propose. Kept small so every one renders well. */
export const FORMATS = [
  "ebook",
  "template_pack",
  "recorded_course",
  "cohort_course",
  "one_on_one",
  "community",
  "workshop",
] as const;
export type Format = (typeof FORMATS)[number];

export const FORMAT_LABEL: Record<Format, string> = {
  ebook: "E-book",
  template_pack: "Template pack",
  recorded_course: "Recorded course",
  cohort_course: "Live cohort",
  one_on_one: "1:1 call",
  community: "Community",
  workshop: "Live workshop",
};

export const CTAS = ["Get it now", "Book a call", "Join now", "Reserve a seat"] as const;

/** Sanity bounds only: catches nonsense, never decides the price. */
export const PRICE_MIN = 49;
export const PRICE_MAX = 200000;

/** One of the creator's best recent Instagram posts, image copied to our storage. */
export const TopPostSchema = z.object({
  image: z.string().max(400),
  url: z.string().max(300),
  is_video: z.boolean(),
  likes: z.number().int().nonnegative().nullable(),
});
export type TopPost = z.infer<typeof TopPostSchema>;

export const ProductSchema = z.object({
  id: z.string().min(1).max(20),
  format: z.enum(FORMATS),
  title: z.string().min(3).max(70),
  price_inr: z.number().int(),
  price_reason: z.string().min(10).max(220),
  description: z.string().min(20).max(420),
  outcomes: z.array(z.string().min(3).max(90)).min(2).max(4),
  cta: z.enum(CTAS),
  from_creator: z.boolean().default(false),
});
export type Product = z.infer<typeof ProductSchema>;

export const BioSchema = z.object({
  headline: z.string().min(5).max(90),
  body: z.string().min(30).max(420),
});
export type Bio = z.infer<typeof BioSchema>;

export const CreatorSchema = z.object({
  display_name: z.string().min(1).max(60),
  niche: z.string().min(2).max(60),
  tagline: z.string().min(3).max(80),
});

/** What the model must return for a full generation. */
export const GenerationSchema = z.object({
  input_quality: z.enum(["good", "thin", "unusable"]),
  assumptions: z.array(z.string().max(140)).max(5).default([]),
  creator: CreatorSchema,
  bio: BioSchema,
  products: z.array(ProductSchema).min(2).max(4),
});
export type Generation = z.infer<typeof GenerationSchema>;

/** What we store and render. */
export type StoreContent = {
  creator: z.infer<typeof CreatorSchema> & {
    handle: string | null;
    followers: number | null;
    link: string | null;
    /** Permanent copy of the Instagram profile photo; older stores don't have it. */
    avatar_url?: string | null;
    /** Trust signals from Instagram (absent on older stores and description-only stores). */
    verified?: boolean;
    avg_likes?: number | null;
    avg_comments?: number | null;
    top_posts?: TopPost[];
  };
  bio: Bio;
  products: Product[];
  assumptions: string[];
  input_quality: "good" | "thin";
};

/**
 * Validates content coming back from the editor. Looser than the model schema:
 * the creator may write short copy or set any price, but sizes stay bounded.
 */
export const EditedContentSchema = z.object({
  creator: z.object({
    display_name: z.string().trim().min(1).max(60),
    niche: z.string().max(60),
    tagline: z.string().max(100),
    handle: z.string().max(40).nullable(),
    followers: z.number().int().nonnegative().nullable(),
    link: z.string().max(300).nullable(),
    avatar_url: z.string().max(400).nullable().optional(),
    verified: z.boolean().optional(),
    avg_likes: z.number().int().nonnegative().nullable().optional(),
    avg_comments: z.number().int().nonnegative().nullable().optional(),
    top_posts: z.array(TopPostSchema).max(3).optional(),
  }),
  bio: z.object({ headline: z.string().max(120), body: z.string().max(600) }),
  products: z
    .array(
      z.object({
        id: z.string().min(1).max(20),
        format: z.enum(FORMATS),
        title: z.string().trim().min(1).max(100),
        price_inr: z.number().int().min(0).max(1_000_000),
        price_reason: z.string().max(300),
        description: z.string().max(600),
        outcomes: z.array(z.string().max(120)).max(6),
        cta: z.enum(CTAS),
        from_creator: z.boolean(),
      }),
    )
    .min(1)
    .max(4),
  assumptions: z.array(z.string().max(160)).max(5),
  input_quality: z.enum(["good", "thin"]),
});

/** Everything we know about the creator, assembled server-side for the prompt. */
export const CreatorContextSchema = z.object({
  tier: z.enum(["rich", "partial", "none", "description_only"]),
  handle: z.string().max(40).nullable().default(null),
  name: z.string().max(100).nullable().default(null),
  bio: z.string().max(600).nullable().default(null),
  followers: z.number().int().nonnegative().nullable().default(null),
  category: z.string().max(80).nullable().default(null),
  link: z.string().max(300).nullable().default(null),
  avatar: z.string().max(400).nullable().default(null),
  verified: z.boolean().default(false),
  avg_likes: z.number().int().nonnegative().nullable().default(null),
  avg_comments: z.number().int().nonnegative().nullable().default(null),
  top_posts: z.array(TopPostSchema).max(3).default([]),
  captions: z.array(z.string().max(400)).max(12).default([]),
  creator_description: z.string().max(600).nullable().default(null),
  existing_product: z.string().max(300).nullable().default(null),
});
export type CreatorContext = z.infer<typeof CreatorContextSchema>;
