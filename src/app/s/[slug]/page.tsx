import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { getStore } from "@/lib/db";
import PublicStore from "@/components/PublicStore";
import type { StoreContent } from "@/lib/schema";

export const dynamic = "force-dynamic";

const load = cache(async (slug: string) => getStore(slug).catch(() => null));

export async function generateMetadata({ params }: PageProps<"/s/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const store = await load(slug);
  if (!store?.published) return { title: "Store not found", robots: { index: false } };
  const c = store.content;
  const title = `${c.creator.display_name} · ${c.creator.tagline}`;
  const description = c.bio.headline;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      url: `/s/${slug}`,
      ...(c.creator.avatar_url ? { images: [{ url: c.creator.avatar_url, alt: c.creator.display_name }] } : {}),
    },
    twitter: {
      card: c.creator.avatar_url ? "summary" : "summary_large_image",
      title,
      description,
      ...(c.creator.avatar_url ? { images: [c.creator.avatar_url] } : {}),
    },
  };
}

export default async function StorePage({ params }: PageProps<"/s/[slug]">) {
  const { slug } = await params;
  const store = await load(slug);

  if (!store || !store.published) {
    return (
      <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center px-6 text-center">
        <h1 className="text-2xl font-semibold">{store ? "This store isn't live yet" : "We couldn't find this store"}</h1>
        <p className="mt-2 font-ui text-[15px] text-muted">
          {store
            ? "The creator is still putting it together. Check back soon."
            : "The link may be mistyped, or the store may have been removed."}
        </p>
        <Link href="/" className="mt-6 rounded-full bg-brand px-6 py-3 font-ui font-semibold text-white">
          Build your own store
        </Link>
      </main>
    );
  }

  // Send buyers only what the page shows: no pricing advice, assumptions or inputs.
  const c = store.content;
  const publicContent: StoreContent = {
    creator: c.creator,
    bio: c.bio,
    products: c.products.map((p) => ({ ...p, price_reason: "", from_creator: false })),
    assumptions: [],
    input_quality: "good",
  };
  return <PublicStore slug={slug} content={publicContent} />;
}
