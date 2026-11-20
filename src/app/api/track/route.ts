import { z } from "zod";
import { recordEvent } from "@/lib/db";

const Body = z.object({
  slug: z.string().max(60),
  type: z.enum(["view", "click"]),
  productId: z.string().max(20).optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 204 });
  // Analytics must never break the page: swallow errors.
  await recordEvent(parsed.data.slug, parsed.data.type, parsed.data.productId).catch((e) =>
    console.error("track failed", e),
  );
  return new Response(null, { status: 204 });
}
