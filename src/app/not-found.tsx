import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-semibold">This page doesn&apos;t exist</h1>
      <p className="mt-2 font-ui text-[15px] text-muted">The link may be mistyped. You can build a store in about a minute.</p>
      <Link href="/" className="mt-6 rounded-full bg-brand px-6 py-3 font-ui font-semibold text-white">
        Build my store
      </Link>
    </main>
  );
}
