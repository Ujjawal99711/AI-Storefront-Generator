"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FORMAT_LABEL, type Product, type StoreContent, type TopPost } from "@/lib/schema";
import { RefreshIcon, Spinner } from "./ui";

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

/** Auto-growing textarea that looks like the text it edits. */
function EditText({
  value,
  onChange,
  className = "",
  max,
  label,
  singleLine = false,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  max: number;
  label: string;
  singleLine?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "auto";
      // border-box sizing: add the borders, or the box is 2px short and shows a scrollbar
      el.style.height = `${el.scrollHeight + (el.offsetHeight - el.clientHeight)}px`;
    };
    fit();
    // Re-measure once web fonts load and when the screen width changes (text re-wraps).
    document.fonts?.ready.then(fit).catch(() => {});
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [value]);
  return (
    <textarea
      ref={ref}
      aria-label={label}
      value={value}
      rows={1}
      maxLength={max}
      onChange={(e) => onChange(singleLine ? e.target.value.replace(/\n/g, " ") : e.target.value)}
      onKeyDown={(e) => {
        if (singleLine && e.key === "Enter") e.preventDefault();
      }}
      style={{ overflow: "hidden" }}
      className={`editable block ${className}`}
    />
  );
}

export type EditHandlers = {
  update: (fn: (c: StoreContent) => StoreContent) => void;
  regenBio: () => void;
  regenProduct: (id: string, mode: "same_format" | "any") => void;
  removeProduct: (id: string) => void;
  addProduct: () => void;
  busy: string | null; // "bio" | product id | "add" | "all"
};

export default function Storefront({
  content,
  edit,
  onCta,
  footer,
}: {
  content: StoreContent;
  edit?: EditHandlers;
  onCta?: (p: Product) => void;
  footer?: ReactNode;
}) {
  const c = content;
  const isEdit = !!edit;
  const up = edit?.update;

  return (
    <div className={`mx-auto w-full max-w-[520px] ${isEdit ? "edit-mode" : ""}`}>
      {/* Cover + identity */}
      <div className="cover-gradient relative h-36 rounded-b-[32px] sm:rounded-[32px]" />
      <div className="relative z-10 -mt-12 flex flex-col items-center px-5 text-center">
        <Avatar name={c.creator.display_name || "S"} src={c.creator.avatar_url ?? null} />
        {isEdit ? (
          <EditText
            label="Name"
            singleLine
            max={60}
            value={c.creator.display_name}
            onChange={(v) => up!((s) => ({ ...s, creator: { ...s.creator, display_name: v } }))}
            className="mt-3 text-center text-[24px] font-semibold leading-tight"
          />
        ) : (
          <h1 className="mt-3 text-[24px] font-semibold leading-tight">
            {c.creator.display_name}
            {c.creator.verified && <VerifiedTick />}
          </h1>
        )}
        {isEdit && c.creator.verified && (
          <p className="mt-1 inline-flex items-center gap-1 font-ui text-[12px] font-medium text-brand">
            <VerifiedTick small /> Verified on Instagram
          </p>
        )}
        {isEdit ? (
          <EditText
            label="Tagline"
            singleLine
            max={100}
            value={c.creator.tagline}
            onChange={(v) => up!((s) => ({ ...s, creator: { ...s.creator, tagline: v } }))}
            className="mt-1 text-center font-ui text-[15px] text-muted"
          />
        ) : (
          <p className="mt-1 font-ui text-[15px] text-muted">{c.creator.tagline}</p>
        )}
        <TrustStrip creator={c.creator} />
        {(c.creator.handle || c.creator.link) && (
          <div className="mt-3 flex items-center gap-2">
            {c.creator.handle && (
              <a
                href={`https://instagram.com/${c.creator.handle}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 font-ui text-[13px] font-medium"
              >
                <InstagramIcon /> @{c.creator.handle}
              </a>
            )}
            {c.creator.link && /^https?:\/\//i.test(c.creator.link) && (
              <a
                href={c.creator.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 font-ui text-[13px] font-medium"
              >
                <LinkIcon /> Link
              </a>
            )}
          </div>
        )}
      </div>

      {/* Bio */}
      <section className="relative mx-4 mt-6 rounded-[28px] bg-surface p-5 shadow-[0_1px_0_rgba(14,28,41,0.04)]">
        {isEdit && <SectionTools busy={edit!.busy === "bio"} onRegen={edit!.regenBio} label="New bio" />}
        {edit?.busy === "bio" ? (
          <SkeletonLines n={3} />
        ) : isEdit ? (
          <>
            <EditText
              label="Bio headline"
              max={120}
              value={c.bio.headline}
              onChange={(v) => up!((s) => ({ ...s, bio: { ...s.bio, headline: v } }))}
              className="pr-24 text-[19px] font-semibold leading-snug"
            />
            <EditText
              label="Bio"
              max={600}
              value={c.bio.body}
              onChange={(v) => up!((s) => ({ ...s, bio: { ...s.bio, body: v } }))}
              className="mt-2 font-ui text-[15px] leading-relaxed text-muted"
            />
          </>
        ) : (
          <>
            <h2 className="text-[19px] font-semibold leading-snug">{c.bio.headline}</h2>
            <p className="mt-2 whitespace-pre-line font-ui text-[15px] leading-relaxed text-muted">{c.bio.body}</p>
          </>
        )}
      </section>

      <RecentWork posts={c.creator.top_posts ?? []} />

      {/* Products */}
      <section className="mt-6 space-y-4 px-4">
        <h2 className="px-1 font-ui text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">
          {isEdit ? `Your products · ${c.products.length} of 4` : "Products"}
        </h2>
        {c.products.map((p) => (
          <ProductCard
            key={p.id}
            p={p}
            edit={edit}
            canRemove={c.products.length > 2}
            onCta={onCta}
          />
        ))}
        {isEdit && c.products.length < 4 && (
          <button
            onClick={edit!.addProduct}
            disabled={!!edit!.busy}
            className="flex w-full items-center justify-center gap-2 rounded-[28px] border-2 border-dashed border-[#c9d6f5] bg-white/60 py-5 font-ui text-[15px] font-semibold text-brand disabled:opacity-60"
          >
            {edit!.busy === "add" ? <Spinner /> : "+"} {edit!.busy === "add" ? "Thinking of another idea…" : "Suggest another product"}
          </button>
        )}
      </section>

      {footer}
    </div>
  );
}

function ProductCard({
  p,
  edit,
  canRemove,
  onCta,
}: {
  p: Product;
  edit?: EditHandlers;
  canRemove: boolean;
  onCta?: (p: Product) => void;
}) {
  const [open, setOpen] = useState(!!edit);
  const [menu, setMenu] = useState(false);
  const isEdit = !!edit;
  const busy = edit?.busy === p.id;
  const setP = (fn: (p: Product) => Product) =>
    edit!.update((s) => ({ ...s, products: s.products.map((x) => (x.id === p.id ? fn(x) : x)) }));

  if (busy) {
    return (
      <article className="rounded-[28px] bg-surface p-5">
        <div className="mb-3 flex items-center gap-2 font-ui text-[13px] text-brand">
          <Spinner className="h-4 w-4" /> Coming up with a new idea…
        </div>
        <SkeletonLines n={4} />
      </article>
    );
  }

  return (
    <article className="rise relative rounded-[28px] bg-surface p-5 shadow-[0_1px_0_rgba(14,28,41,0.04)]">
      <div className="flex items-center gap-2 pr-24">
        <span className="rounded-full bg-brand-tint px-2.5 py-1 font-ui text-[12px] font-semibold text-brand">
          {FORMAT_LABEL[p.format]}
        </span>
        {p.from_creator && isEdit && (
          <span className="rounded-full bg-[#e8f6ee] px-2.5 py-1 font-ui text-[12px] font-semibold text-ok">Your product</span>
        )}
      </div>

      {isEdit && (
        <div className="absolute right-4 top-4 flex items-center gap-1">
          <div className="relative">
            <button
              onClick={() => setMenu((m) => !m)}
              disabled={!!edit.busy}
              aria-label="New idea for this product"
              className="flex items-center gap-1 rounded-full bg-bg px-3 py-1.5 font-ui text-[12px] font-semibold text-ink hover:text-brand disabled:opacity-50"
            >
              <RefreshIcon className="h-3.5 w-3.5" /> New idea
            </button>
            {menu && (
              <div className="absolute right-0 top-9 z-20 w-56 overflow-hidden rounded-2xl border border-line bg-white font-ui text-[14px] shadow-xl">
                <button
                  className="block w-full px-4 py-3 text-left hover:bg-bg"
                  onClick={() => {
                    setMenu(false);
                    edit.regenProduct(p.id, "same_format");
                  }}
                >
                  Another {FORMAT_LABEL[p.format].toLowerCase()} idea
                </button>
                <button
                  className="block w-full border-t border-line px-4 py-3 text-left hover:bg-bg"
                  onClick={() => {
                    setMenu(false);
                    edit.regenProduct(p.id, "any");
                  }}
                >
                  A different kind of product
                </button>
                {canRemove && (
                  <button
                    className="block w-full border-t border-line px-4 py-3 text-left text-danger hover:bg-bg"
                    onClick={() => {
                      setMenu(false);
                      edit.removeProduct(p.id);
                    }}
                  >
                    Remove this product
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {isEdit ? (
        <EditText
          label="Product title"
          max={100}
          value={p.title}
          onChange={(v) => setP((x) => ({ ...x, title: v }))}
          className="mt-3 text-[20px] font-semibold leading-snug"
        />
      ) : (
        <h3 className="mt-3 text-[20px] font-semibold leading-snug">{p.title}</h3>
      )}

      <div className="mt-3 flex items-center justify-between gap-3">
        {isEdit ? (
          <label className="flex items-center rounded-full border border-[#c9d6f5] bg-white px-3 py-1 focus-within:border-brand">
            <span className="text-[22px] font-semibold">₹</span>
            <input
              aria-label="Price in rupees"
              inputMode="numeric"
              value={p.price_inr === 0 ? "" : String(p.price_inr)}
              onChange={(e) => {
                const n = Number(e.target.value.replace(/[^\d]/g, "").slice(0, 7));
                setP((x) => ({ ...x, price_inr: n }));
              }}
              className="w-24 bg-transparent px-1 text-[22px] font-semibold outline-none"
            />
          </label>
        ) : (
          <p className="text-[24px] font-semibold">{p.price_inr === 0 ? "Free" : inr(p.price_inr)}</p>
        )}
        {!isEdit && (
          <button
            onClick={() => onCta?.(p)}
            className="rounded-full bg-cta px-5 py-2.5 font-ui text-[14px] font-semibold text-white transition-colors hover:bg-black"
          >
            {p.cta}
          </button>
        )}
      </div>

      {/* Why this price: advice to the creator, so only shown while editing, never to buyers */}
      {isEdit && (
        <div className="mt-3 rounded-2xl bg-brand-tint/70 px-3.5 py-2.5">
          <p className="flex items-center justify-between font-ui text-[12px] font-semibold text-brand">
            <span>{p.from_creator ? "About your price" : "Why we suggest this price"}</span>
            <span className="font-normal text-muted">Only you see this</span>
          </p>
          <p className="mt-0.5 font-ui text-[13px] leading-relaxed text-ink/80">{p.price_reason}</p>
        </div>
      )}

      {!isEdit && (
        <button onClick={() => setOpen((o) => !o)} className="mt-3 font-ui text-[13px] font-semibold text-brand">
          {open ? "Hide details" : "What's inside"}
        </button>
      )}

      {open && (
        <div className="mt-3 space-y-3">
          {isEdit ? (
            <EditText
              label="Product description"
              max={600}
              value={p.description}
              onChange={(v) => setP((x) => ({ ...x, description: v }))}
              className="font-ui text-[15px] leading-relaxed text-muted"
            />
          ) : (
            <p className="font-ui text-[15px] leading-relaxed text-muted">{p.description}</p>
          )}
          <ul className="space-y-2">
            {p.outcomes.map((o, i) => (
              <li key={i} className="flex gap-2.5 font-ui text-[14px]">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e8f6ee] text-[11px] text-ok">✓</span>
                {isEdit ? (
                  <EditText
                    label={`What you get ${i + 1}`}
                    singleLine
                    max={120}
                    value={o}
                    onChange={(v) => setP((x) => ({ ...x, outcomes: x.outcomes.map((y, j) => (j === i ? v : y)) }))}
                  />
                ) : (
                  <span>{o}</span>
                )}
              </li>
            ))}
          </ul>
          {isEdit && (
            <div className="flex items-center gap-2 pt-1 font-ui text-[13px] text-muted">
              Button text:
              <select
                value={p.cta}
                onChange={(e) => setP((x) => ({ ...x, cta: e.target.value as Product["cta"] }))}
                className="rounded-full border border-line bg-white px-3 py-1.5 text-ink"
              >
                {["Get it now", "Book a call", "Join now", "Reserve a seat"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

/** 24,300 → "24.3K", 1,250,000 → "1.2M". Always rounds down, never inflates. */
function compact(n: number) {
  const fmt = (v: number, unit: string) => `${Math.floor(v * 10) / 10}`.replace(/\.0$/, "") + unit;
  if (n >= 1_000_000) return fmt(n / 1_000_000, "M");
  if (n >= 1_000) return fmt(n / 1_000, "K");
  return n.toLocaleString("en-IN");
}

function VerifiedTick({ small = false }: { small?: boolean }) {
  const size = small ? 14 : 20;
  return (
    <svg
      role="img"
      aria-label="Verified on Instagram"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`inline-block text-brand ${small ? "" : "ml-1.5 -mt-1 align-middle"}`}
    >
      <path
        fill="currentColor"
        d="M12 1.5l2.5 1.9 3.1-.3 1.2 2.9 2.9 1.2-.3 3.1L23.3 12l-1.9 2.5.3 3.1-2.9 1.2-1.2 2.9-3.1-.3L12 23.3l-2.5-1.9-3.1.3-1.2-2.9-2.9-1.2.3-3.1L.7 12l1.9-2.5-.3-3.1 2.9-1.2 1.2-2.9 3.1.3z"
      />
      <path d="M7.5 12.3l3 3 6-6.3" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Followers, average likes and comments, straight from Instagram. Only what we actually have is shown. */
function TrustStrip({ creator }: { creator: StoreContent["creator"] }) {
  const chips: { icon: ReactNode; text: string }[] = [];
  if (typeof creator.followers === "number")
    chips.push({ icon: <UsersIcon />, text: `${compact(creator.followers)} ${creator.followers === 1 ? "follower" : "followers"}` });
  if (typeof creator.avg_likes === "number") chips.push({ icon: <HeartIcon />, text: `Avg ${compact(creator.avg_likes)} likes` });
  if (typeof creator.avg_comments === "number")
    chips.push({ icon: <CommentIcon />, text: `${compact(creator.avg_comments)} comments / post` });
  if (chips.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap justify-center gap-2">
      {chips.map((c) => (
        <span key={c.text} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-ui text-[13px] font-medium text-ink">
          {c.icon}
          {c.text}
        </span>
      ))}
    </div>
  );
}

/** The creator's best recent Instagram posts; each opens the real post. A tile that fails to load is dropped. */
function RecentWork({ posts }: { posts: TopPost[] }) {
  const [broken, setBroken] = useState<string[]>([]);
  const visible = posts.filter((p) => !broken.includes(p.image));
  if (visible.length === 0) return null;
  return (
    <section className="mt-6 px-4">
      <h2 className="px-1 font-ui text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">Recent work</h2>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {visible.map((p) => (
          <a
            key={p.image}
            href={p.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open post on Instagram${p.likes !== null ? `, ${p.likes} likes` : ""}`}
            className="relative block aspect-square overflow-hidden rounded-2xl bg-brand-tint"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={p.image}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setBroken((b) => [...b, p.image])}
              className="h-full w-full object-cover"
            />
            {p.is_video && (
              <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white">
                <PlayIcon />
              </span>
            )}
            {p.likes !== null && (
              <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 font-ui text-[11px] font-semibold text-white">
                <HeartIcon small /> {compact(p.likes)}
              </span>
            )}
          </a>
        ))}
      </div>
    </section>
  );
}

function UsersIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 20a6.5 6.5 0 0 0-3-5.5" />
    </svg>
  );
}

function HeartIcon({ small = false }: { small?: boolean }) {
  const s = small ? 11 : 15;
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden>
      <path d="M12 20s-7.5-4.6-9.2-9.3C1.6 7.3 4 4 7.4 4c2 0 3.6 1.1 4.6 2.7C13 5.1 14.6 4 16.6 4 20 4 22.4 7.3 21.2 10.7 19.5 15.4 12 20 12 20z" />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
      <path d="M20 12a8 8 0 0 1-11.8 7L4 20l1-4A8 8 0 1 1 20 12z" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M7 4.5v15l13-7.5z" />
    </svg>
  );
}

/** Instagram profile photo when we have one; initials if there's none or it fails to load. */
function Avatar({ name, src }: { name: string; src: string | null }) {
  const [failed, setFailed] = useState(false);
  const ring = "h-24 w-24 rounded-full border-4 border-white shadow-md";
  if (src && !failed) {
    return (
      // A plain <img>: the file is already small and served from our own storage, no optimisation needed.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        width={96}
        height={96}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${ring} bg-brand-tint object-cover`}
      />
    );
  }
  return (
    <div className={`${ring} flex items-center justify-center bg-brand text-3xl font-semibold text-white`}>
      {initials(name)}
    </div>
  );
}

function SectionTools({ busy, onRegen, label }: { busy: boolean; onRegen: () => void; label: string }) {
  return (
    <button
      onClick={onRegen}
      disabled={busy}
      className="absolute right-4 top-4 z-10 flex items-center gap-1 rounded-full bg-bg px-3 py-1.5 font-ui text-[12px] font-semibold hover:text-brand disabled:opacity-50"
    >
      {busy ? <Spinner className="h-3.5 w-3.5" /> : <RefreshIcon className="h-3.5 w-3.5" />} {label}
    </button>
  );
}

function SkeletonLines({ n }: { n: number }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="skeleton h-4 rounded-full" style={{ width: `${95 - i * 12}%` }} />
      ))}
    </div>
  );
}

function InstagramIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1 1" />
      <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1-1" />
    </svg>
  );
}
