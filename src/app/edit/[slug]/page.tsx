import type { Metadata } from "next";
import Link from "next/link";
import { getStats, getStoreForEdit } from "@/lib/db";
import Editor from "@/components/Editor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit your store", robots: { index: false } };

export default async function EditPage({ params, searchParams }: PageProps<"/edit/[slug]">) {
  const { slug } = await params;
  const { k } = await searchParams;
  const token = typeof k === "string" ? k : "";
  const store = await getStoreForEdit(slug, token).catch(() => null);

  if (!store) {
    return (
      <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center px-6 text-center">
        <h1 className="text-2xl font-semibold">This edit link doesn&apos;t work</h1>
        <p className="mt-2 font-ui text-[15px] text-muted">
          It may be incomplete or mistyped. Open the link you got when you created your store, or start a new one.
        </p>
        <Link href="/" className="mt-6 rounded-full bg-brand px-6 py-3 font-ui font-semibold text-white">
          Build a new store
        </Link>
      </main>
    );
  }

  const stats = store.published ? await getStats(store.id) : null;
  return (
    <Editor
      slug={store.slug}
      token={token}
      initialContent={store.content}
      initiallyPublished={store.published}
      stats={stats}
      source={store.input.tier}
    />
  );
}
