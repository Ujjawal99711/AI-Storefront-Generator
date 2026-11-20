"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong on our side</h1>
      <p className="mt-2 font-ui text-[15px] text-muted">Nothing you did. Please try again in a moment.</p>
      <div className="mt-6 flex gap-2">
        <button onClick={reset} className="rounded-full bg-brand px-6 py-3 font-ui font-semibold text-white">
          Try again
        </button>
        <Link href="/" className="rounded-full border border-line px-6 py-3 font-ui font-semibold">
          Home
        </Link>
      </div>
    </main>
  );
}
