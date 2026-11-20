import "server-only";
import {
  BioSchema,
  GenerationSchema,
  PRICE_MAX,
  PRICE_MIN,
  ProductSchema,
  type CreatorContext,
  type Generation,
  type Product,
  type StoreContent,
} from "./schema";
import { generateJSON } from "./llm";
import { bioPrompt, fullGenerationPrompt, productPrompt } from "./prompts";

/** Claims we never want on a store unless the creator wrote them. */
const BANNED = [
  /guarantee/i,
  /\b100%\s*(result|success|selection)/i,
  /lose\s+\d+\s*(kg|kilo)/i,
  /double your (money|income)/i,
  /\bget rich\b/i,
  /\bcertified\b/i,
  /\btestimonial/i,
  /\b\d{2,}\+?\s*(students|clients|happy)/i,
  /\byears? of experience\b/i,
];

function priceProblems(p: Product): string[] {
  const out: string[] = [];
  if (p.from_creator) return out; // creator's own product: never second-guessed
  if (p.price_inr < PRICE_MIN || p.price_inr > PRICE_MAX)
    out.push(`products ${p.id}: price_inr ${p.price_inr} is outside a sane range for an Indian creator product; reconsider it`);
  if (/\$|usd|dollar/i.test(p.price_reason)) out.push(`products ${p.id}: price_reason must be about INR, not dollars`);
  const nums = (p.price_reason.match(/₹\s?[\d,]+/g) ?? []).map((n) => Number(n.replace(/[₹,\s]/g, "")));
  if (nums.some((n) => n !== p.price_inr))
    out.push(`products ${p.id}: price_reason mentions a different price than price_inr`);
  return out;
}

function claimProblems(text: string, label: string, sourceText: string): string[] {
  return BANNED.filter((re) => re.test(text) && !re.test(sourceText)).map(
    (re) => `${label}: remove unsupported claim matching ${re.source}`,
  );
}

function sourceText(ctx: CreatorContext) {
  return [ctx.bio, ctx.creator_description, ctx.existing_product, ...ctx.captions].join(" ");
}

function productChecks(p: Product, ctx: CreatorContext): string[] {
  const src = sourceText(ctx);
  return [
    ...priceProblems(p),
    ...claimProblems(`${p.title} ${p.description} ${p.outcomes.join(" ")}`, `products ${p.id}`, src),
  ];
}

/** A price the creator typed ("₹2,000", "Rs 999", "2000/-") is used as-is. */
export function statedPrice(text: string | null): number | null {
  if (!text) return null;
  const m =
    text.match(/(?:₹|rs\.?|inr)\s*([\d,]{2,7})/i) ?? text.match(/([\d,]{2,7})\s*(?:\/-|rs\b|rupees|inr)/i);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export class UnusableInputError extends Error {}

export async function generateStore(ctx: CreatorContext): Promise<StoreContent> {
  const { system, user } = fullGenerationPrompt(ctx);
  const src = sourceText(ctx);
  const { value } = await generateJSON<Generation>({
    system,
    user,
    schema: GenerationSchema,
    effort: "low",
    timeoutMs: 25_000,
    check: (g) => {
      if (g.input_quality === "unusable") return []; // handled below, not a format problem
      const problems: string[] = [];
      const formats = new Set(g.products.map((p) => p.format));
      if (formats.size !== g.products.length) problems.push("products: every product must use a different format");
      const ids = new Set(g.products.map((p) => p.id));
      if (ids.size !== g.products.length) problems.push("products: ids must be unique");
      if (ctx.existing_product && !g.products.some((p) => p.from_creator))
        problems.push("products: one product must be the creator's existing product with from_creator true");
      problems.push(...claimProblems(`${g.bio.headline} ${g.bio.body}`, "bio", src));
      for (const p of g.products) problems.push(...productChecks(p, ctx));
      return problems;
    },
  });

  if (value.input_quality === "unusable") throw new UnusableInputError();

  const stated = statedPrice(ctx.existing_product);
  // Show the store as a price ladder: entry product first.
  const products = value.products
    .map((p) => ({ ...p, price_inr: p.from_creator && stated ? stated : p.price_inr }))
    .sort((a, b) => a.price_inr - b.price_inr)
    .map((p, i) => ({ ...p, id: `p${i + 1}` }));

  return {
    creator: {
      ...value.creator,
      handle: ctx.handle,
      followers: ctx.followers,
      link: ctx.link,
      avatar_url: ctx.avatar ?? null,
      verified: ctx.verified ?? false,
      avg_likes: ctx.avg_likes ?? null,
      avg_comments: ctx.avg_comments ?? null,
      top_posts: ctx.top_posts ?? [],
    },
    bio: value.bio,
    products,
    assumptions: value.input_quality === "thin" ? value.assumptions.slice(0, 3) : [],
    input_quality: value.input_quality,
  };
}

export async function regenerateBio(ctx: CreatorContext, content: StoreContent) {
  const { system, user } = bioPrompt(ctx, content);
  const src = sourceText(ctx);
  const { value } = await generateJSON({
    system,
    user,
    schema: BioSchema,
    effort: "none",
    timeoutMs: 12_000,
    check: (b) => claimProblems(`${b.headline} ${b.body}`, "bio", src),
  });
  return value;
}

export async function regenerateProduct(
  ctx: CreatorContext,
  content: StoreContent,
  productId: string,
  mode: "same_format" | "any",
) {
  const target = content.products.find((p) => p.id === productId);
  if (!target) throw new Error("Unknown product");
  const { system, user } = productPrompt(ctx, content, target, mode);
  const others = content.products.filter((p) => p.id !== productId);
  const { value } = await generateJSON({
    system,
    user,
    schema: ProductSchema,
    effort: "low",
    timeoutMs: 15_000,
    check: (p) => {
      const problems = productChecks({ ...p, from_creator: false }, ctx);
      if (others.some((o) => o.format === p.format)) problems.push("format: already used by another product");
      if (p.title.trim().toLowerCase() === target.title.trim().toLowerCase()) problems.push("title: must be a new idea");
      return problems;
    },
  });
  return { ...value, id: productId, from_creator: false };
}

/** Adds one more product (max 4). */
export async function addProduct(ctx: CreatorContext, content: StoreContent) {
  const placeholder: Product = {
    id: `p${content.products.length + 1}`,
    format: "workshop",
    title: "(new product)",
    price_inr: 499,
    price_reason: "placeholder to be replaced",
    description: "placeholder to be replaced by a new product idea",
    outcomes: ["placeholder", "placeholder"],
    cta: "Get it now",
    from_creator: false,
  };
  // Ask for any unused format; the placeholder is excluded from "used" formats.
  const withPlaceholder = { ...content, products: [...content.products, placeholder] };
  const usedIds = new Set(content.products.map((p) => p.id));
  let id = placeholder.id;
  for (let i = 1; usedIds.has(id); i++) id = `p${content.products.length + 1 + i}`;
  withPlaceholder.products[withPlaceholder.products.length - 1].id = id;
  return regenerateProduct(ctx, withPlaceholder, id, "any");
}
