import { z } from "zod";
import { getStoreForEdit } from "@/lib/db";
import { addProduct, generateStore, regenerateBio, regenerateProduct, UnusableInputError } from "@/lib/generate";
import { EditedContentSchema, type StoreContent } from "@/lib/schema";
import { rateLimited, tooMany } from "@/lib/rate-limit";

export const maxDuration = 60;

const Body = z.object({
  slug: z.string().max(60),
  token: z.string().max(60),
  part: z.enum(["all", "bio", "product", "add"]),
  productId: z.string().max(20).optional(),
  mode: z.enum(["same_format", "any"]).optional().default("any"),
  content: EditedContentSchema,
});

export async function POST(req: Request) {
  if (rateLimited(req, "regenerate", 60, 60 * 60_000)) return tooMany();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: "Invalid request." }, { status: 400 });
  const { slug, token, part, productId, mode } = parsed.data;
  const content = parsed.data.content as StoreContent;

  const store = await getStoreForEdit(slug, token).catch(() => null);
  if (!store) return Response.json({ message: "This edit link isn't valid any more." }, { status: 403 });
  const ctx = store.input;

  try {
    if (part === "bio") return Response.json({ bio: await regenerateBio(ctx, content) });
    if (part === "product") {
      if (!productId) return Response.json({ message: "Missing product." }, { status: 400 });
      return Response.json({ product: await regenerateProduct(ctx, content, productId, mode) });
    }
    if (part === "add") {
      if (content.products.length >= 4) return Response.json({ message: "A store can have up to 4 products." }, { status: 400 });
      return Response.json({ product: await addProduct(ctx, content) });
    }
    // Regenerate everything from the original input (keeps the creator's own product).
    return Response.json({ content: await generateStore(ctx) });
  } catch (e) {
    if (e instanceof UnusableInputError) return Response.json({ message: "We couldn't regenerate from this input." }, { status: 422 });
    console.error("regenerate failed", e);
    return Response.json({ message: "Our AI is busy right now. Nothing changed, try again in a moment." }, { status: 503 });
  }
}
