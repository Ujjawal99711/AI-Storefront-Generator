import { z } from "zod";
import { getStoreForEdit, saveStore } from "@/lib/db";
import { EditedContentSchema, type StoreContent } from "@/lib/schema";

const Body = z.object({
  token: z.string().max(60),
  content: EditedContentSchema,
  publish: z.boolean().default(false),
});

export async function PUT(req: Request, ctx: RouteContext<"/api/stores/[slug]">) {
  const { slug } = await ctx.params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return Response.json(
      { message: `Please check ${first?.path.join(" › ") || "your changes"}: ${first?.message ?? "invalid value"}` },
      { status: 400 },
    );
  }
  const store = await getStoreForEdit(slug, parsed.data.token).catch(() => null);
  if (!store) return Response.json({ message: "This edit link isn't valid any more." }, { status: 403 });
  try {
    const incoming = parsed.data.content as StoreContent;
    // Handle, follower count and link come from Instagram, not the editor: keep the stored values.
    const content: StoreContent = {
      ...incoming,
      creator: {
        ...incoming.creator,
        handle: store.content.creator.handle,
        followers: store.content.creator.followers,
        link: store.content.creator.link,
        avatar_url: store.content.creator.avatar_url ?? null,
        // Trust signals come from Instagram only; the editor can't change them.
        verified: store.content.creator.verified ?? false,
        avg_likes: store.content.creator.avg_likes ?? null,
        avg_comments: store.content.creator.avg_comments ?? null,
        top_posts: store.content.creator.top_posts ?? [],
      },
    };
    await saveStore(slug, content, parsed.data.publish);
    return Response.json({ ok: true, published: parsed.data.publish || store.published });
  } catch (e) {
    console.error("save failed", e);
    return Response.json({ message: "We couldn't save just now. Your edits are still here, try again." }, { status: 503 });
  }
}
