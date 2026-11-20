"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Product, StoreContent } from "@/lib/schema";
import Storefront, { inr } from "./Storefront";
import { Sheet } from "./Editor";
import { Button } from "./ui";

function track(slug: string, type: "view" | "click", productId?: string) {
  const body = JSON.stringify({ slug, type, productId });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
      return;
    }
  } catch {
    /* fall through */
  }
  fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
}

export default function PublicStore({ slug, content }: { slug: string; content: StoreContent }) {
  const [selected, setSelected] = useState<Product | null>(null);

  useEffect(() => {
    // One view per browser session per store, so refreshes don't inflate numbers.
    const key = `asg:viewed:${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* storage blocked: still count */
    }
    track(slug, "view");
  }, [slug]);

  return (
    <main className="flex-1 pb-6">
      <Storefront
        content={content}
        onCta={(p) => {
          track(slug, "click", p.id);
          setSelected(p);
        }}
        footer={
          <footer className="mt-10 px-4 text-center">
            <Link href="/" className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 font-ui text-[13px] text-muted">
              Made with <span className="font-semibold text-ink">AI Storefront Generator</span>
            </Link>
            <p className="mt-2 font-ui text-[11px] text-muted">A prototype for SuperProfile. Not an official SuperProfile page.</p>
          </footer>
        }
      />
      {selected && (
        <Sheet onClose={() => setSelected(null)}>
          <p className="font-ui text-[13px] font-semibold text-brand">{selected.cta}</p>
          <h2 className="mt-1 text-[22px] font-semibold leading-snug">{selected.title}</h2>
          <p className="mt-1 text-[20px] font-semibold">{selected.price_inr === 0 ? "Free" : inr(selected.price_inr)}</p>
          <p className="mt-3 rounded-2xl bg-bg px-4 py-3 font-ui text-[14px] text-muted">
            In the real product, SuperProfile&apos;s checkout opens here. This prototype records your interest so the creator can see which products people want.
          </p>
          <Button className="mt-4 w-full" variant="dark" onClick={() => setSelected(null)}>
            Got it
          </Button>
        </Sheet>
      )}
    </main>
  );
}
