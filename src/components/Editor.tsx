"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Bio, Product, StoreContent } from "@/lib/schema";
import Storefront, { type EditHandlers } from "./Storefront";
import { Button, PrototypeBadge, RefreshIcon, Sparkle } from "./ui";
import { rememberStore } from "@/lib/recent";

type Stats = { views: number; clicks: number; byProduct: Record<string, number> } | null;

export default function Editor({
  slug,
  token,
  initialContent,
  initiallyPublished,
  stats,
  source,
}: {
  slug: string;
  token: string;
  initialContent: StoreContent;
  initiallyPublished: boolean;
  stats: Stats;
  source: string;
}) {
  const [content, setContent] = useState(initialContent);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initialContent));
  const [published, setPublished] = useState(initiallyPublished);
  const [busy, setBusy] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; kind: "ok" | "err" } | null>(null);
  const [share, setShare] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  const dirty = JSON.stringify(content) !== savedJson;

  const publicUrl = useMemo(
    () => (typeof window === "undefined" ? `/s/${slug}` : `${window.location.origin}/s/${slug}`),
    [slug],
  );

  useEffect(() => {
    rememberStore({ slug, token, name: initialContent.creator.display_name });
  }, [slug, token, initialContent.creator.display_name]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const regen = useCallback(
    async (part: "all" | "bio" | "product" | "add", productId?: string, mode?: "same_format" | "any") => {
      setBusy(part === "product" ? productId! : part);
      try {
        const res = await fetch("/api/regenerate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, token, part, productId, mode, content }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message ?? "Couldn't regenerate. Nothing changed, try again.");
        if (part === "bio") setContent((c) => ({ ...c, bio: data.bio as Bio }));
        if (part === "product")
          setContent((c) => ({ ...c, products: c.products.map((p) => (p.id === productId ? (data.product as Product) : p)) }));
        if (part === "add") setContent((c) => ({ ...c, products: [...c.products, data.product as Product] }));
        if (part === "all") setContent(data.content as StoreContent);
        setToast({ msg: part === "all" ? "Fresh store generated. Review it before publishing." : "Done. Review the new version.", kind: "ok" });
      } catch (e) {
        setToast({ msg: e instanceof Error ? e.message : "Something went wrong.", kind: "err" });
      } finally {
        setBusy(null);
      }
    },
    [slug, token, content],
  );

  const handlers: EditHandlers = {
    update: (fn) => setContent((c) => fn(c)),
    regenBio: () => regen("bio"),
    regenProduct: (id, mode) => regen("product", id, mode),
    removeProduct: (id) => setContent((c) => ({ ...c, products: c.products.filter((p) => p.id !== id) })),
    addProduct: () => regen("add"),
    busy,
  };

  function validate(): string | null {
    if (!content.creator.display_name.trim()) return "Add your name at the top.";
    const untitled = content.products.find((p) => !p.title.trim());
    if (untitled) return "Every product needs a title.";
    const noPrice = content.products.find((p) => !p.price_inr);
    if (noPrice) return `Set a price for “${noPrice.title}”.`;
    return null;
  }

  async function save(publish: boolean) {
    const problem = validate();
    if (problem) {
      setToast({ msg: problem, kind: "err" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/stores/${slug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, content, publish }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? "Couldn't save. Your edits are still here, try again.");
      setSavedJson(JSON.stringify(content));
      rememberStore({ slug, token, name: content.creator.display_name });
      if (publish) {
        const first = !published;
        setPublished(true);
        if (first) setShare(true);
        else setToast({ msg: "Your live page is updated.", kind: "ok" });
      } else setToast({ msg: "Draft saved.", kind: "ok" });
    } catch (e) {
      setToast({ msg: e instanceof Error ? e.message : "Couldn't save.", kind: "err" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-full flex-1 flex-col pb-32">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[520px] items-center justify-between gap-2 px-4 py-2.5">
          <Link href="/" className="whitespace-nowrap font-ui text-[13px] font-medium text-muted" aria-label="Start a new store">
            ← New
          </Link>
          <span
            className={`whitespace-nowrap rounded-full px-3 py-1 font-ui text-[12px] font-semibold ${
              published ? "bg-[#e8f6ee] text-ok" : "bg-bg text-muted"
            }`}
          >
            {published ? (dirty ? "Live · unsaved changes" : "Live") : dirty ? "Draft · unsaved" : "Draft"}
          </span>
          {published ? (
            <button onClick={() => setShare(true)} className="font-ui text-[13px] font-semibold text-brand">
              Share
            </button>
          ) : (
            <PrototypeBadge />
          )}
        </div>
      </header>

      <div className="mx-auto w-full max-w-[520px] space-y-2 px-4 pt-3">
        {published && stats && (
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Page views" value={stats.views} />
            <Stat label="Button clicks" value={stats.clicks} />
          </div>
        )}
        <div className="flex items-start gap-2.5 rounded-2xl bg-brand-tint px-4 py-3 font-ui text-[13px] text-ink">
          <Sparkle className="mt-0.5 shrink-0 text-brand" />
          <p>
            <span className="font-semibold">AI draft. </span>
            Tap any text or price to edit it. Use <span className="font-semibold">New idea</span> on a section you don&apos;t like.
            {source === "rich" && " Based on your Instagram bio and recent posts."}
          </p>
        </div>
        {content.assumptions.length > 0 && (
          <div className="rounded-2xl bg-warn-bg px-4 py-3 font-ui text-[13px] text-warn-ink">
            <p className="font-semibold">We had to assume a few things:</p>
            <p className="mt-0.5">{content.assumptions.join(" · ")}. Edit anything that&apos;s off, or start again with more detail.</p>
          </div>
        )}
      </div>

      <div className="mt-2">
        <Storefront content={content} edit={handlers} />
      </div>

      {/* Bottom action bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur">
        <div className="mx-auto flex max-w-[520px] items-center gap-2 px-4">
          <Button
            variant="outline"
            className="shrink-0 px-4"
            onClick={() => setConfirmAll(true)}
            disabled={!!busy || saving}
            loading={busy === "all"}
          >
            {busy !== "all" && <RefreshIcon />} {busy === "all" ? "Regenerating" : "Redo all"}
          </Button>
          {!published ? (
            <Button className="flex-1" onClick={() => save(true)} loading={saving} disabled={!!busy}>
              Publish store
            </Button>
          ) : dirty ? (
            <Button className="flex-1" onClick={() => save(true)} loading={saving} disabled={!!busy}>
              Update live page
            </Button>
          ) : (
            <Button className="flex-1" variant="dark" onClick={() => setShare(true)}>
              Share my store
            </Button>
          )}
        </div>
        {!published && dirty && (
          <div className="mx-auto mt-1.5 max-w-[520px] px-4 text-center">
            <button onClick={() => save(false)} disabled={saving} className="font-ui text-[12px] text-muted underline">
              Save draft without publishing
            </button>
          </div>
        )}
      </div>

      {toast && (
        <div
          role="status"
          className={`fixed inset-x-4 bottom-28 z-40 mx-auto max-w-[480px] rounded-2xl px-4 py-3 font-ui text-[14px] text-white shadow-lg rise ${
            toast.kind === "ok" ? "bg-ink" : "bg-danger"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {confirmAll && (
        <Sheet onClose={() => setConfirmAll(false)}>
          <h2 className="text-xl font-semibold">Start over with a fresh store?</h2>
          <p className="mt-1.5 font-ui text-[14px] text-muted">
            This replaces your bio and all products, including your edits. Your published page only changes when you update it.
          </p>
          <div className="mt-5 flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setConfirmAll(false)}>
              Keep my edits
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                setConfirmAll(false);
                regen("all");
              }}
            >
              Regenerate
            </Button>
          </div>
        </Sheet>
      )}

      {share && <ShareSheet url={publicUrl} name={content.creator.display_name} onClose={() => setShare(false)} />}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3">
      <p className="text-2xl font-semibold">{value}</p>
      <p className="font-ui text-[12px] text-muted">{label}</p>
    </div>
  );
}

export function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="rise w-full max-w-[480px] rounded-t-[28px] bg-white p-6 pb-[max(env(safe-area-inset-bottom),24px)] sm:rounded-[28px]"
      >
        {children}
      </div>
    </div>
  );
}

function ShareSheet({ url, name, onClose }: { url: string; name: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Check out my store: ${url}`;
  return (
    <Sheet onClose={onClose}>
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#e8f6ee] text-2xl">🎉</div>
      <h2 className="text-[22px] font-semibold">Your store is live</h2>
      <p className="mt-1 font-ui text-[14px] text-muted">Share it in your bio, stories and DMs, {name.split(" ")[0]}.</p>
      <div className="mt-4 flex items-center gap-2 rounded-full border border-line bg-bg py-1.5 pl-4 pr-1.5">
        <span className="min-w-0 flex-1 truncate font-ui text-[14px]">{url.replace(/^https?:\/\//, "")}</span>
        <Button
          className="shrink-0 px-4 py-2 text-[13px]"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              /* clipboard blocked; the link is visible to copy by hand */
            }
          }}
        >
          {copied ? "Copied ✓" : "Copy"}
        </Button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-[#25d366] px-4 py-3 text-center font-ui text-[14px] font-semibold text-white"
        >
          WhatsApp
        </a>
        <a href={url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line px-4 py-3 text-center font-ui text-[14px] font-semibold">
          Open page
        </a>
      </div>
      {typeof navigator !== "undefined" && "share" in navigator && (
        <button
          onClick={() => navigator.share({ title: name, text: "Check out my store", url }).catch(() => {})}
          className="mt-2 w-full rounded-full px-4 py-3 font-ui text-[14px] font-semibold text-brand"
        >
          More sharing options
        </button>
      )}
      <p className="mt-3 text-center font-ui text-[12px] text-muted">Keep this edit page bookmarked to change your store later.</p>
    </Sheet>
  );
}
