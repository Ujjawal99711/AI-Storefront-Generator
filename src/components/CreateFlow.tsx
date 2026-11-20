"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { ProfileResult } from "@/lib/instagram";
import { normalizeHandle } from "@/lib/handle";
import { checkDescription } from "@/lib/input-check";
import { Button, Sparkle, Spinner } from "./ui";
import { rememberStore, recentStores } from "@/lib/recent";

const noopSubscribe = () => () => {};
function useRecentStores() {
  const raw = useSyncExternalStore(noopSubscribe, () => JSON.stringify(recentStores()), () => "[]");
  return JSON.parse(raw) as ReturnType<typeof recentStores>;
}

type Step = "start" | "reading" | "more" | "generating" | "error";

const READING_STEPS = ["Opening your profile", "Reading your bio", "Looking at your recent posts", "Spotting what your audience loves"];
const GENERATING_STEPS = ["Finding what you can sell", "Pricing it for India", "Writing your bio and product pages", "Polishing your store"];

const EXAMPLE = {
  description: "I teach CAT quant shortcuts to working professionals through Instagram reels and weekend live sessions. Most of my followers are 22-28 and preparing while working.",
  product: "",
};

function formatFollowers(n: number | null | undefined) {
  if (n === null || n === undefined) return null;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M followers`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K followers`;
  return `${n} followers`;
}

function bioIsSubstantial(bio: string | null | undefined) {
  return (bio ?? "").trim().split(/\s+/).filter((w) => w.length > 1).length >= 12;
}

export default function CreateFlow() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("start");
  const [mode, setMode] = useState<"instagram" | "describe">("instagram");
  const [handleInput, setHandleInput] = useState("");
  const [handleError, setHandleError] = useState<string | null>(null);
  const [ig, setIg] = useState<ProfileResult | null>(null);
  const [description, setDescription] = useState("");
  const [existing, setExisting] = useState("");
  const [showExisting, setShowExisting] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recent = useRecentStores();
  const descRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (step === "more") setTimeout(() => descRef.current?.focus(), 50);
  }, [step]);

  async function readInstagram() {
    const handle = normalizeHandle(handleInput);
    if (!handle) {
      setHandleError(
        handleInput.trim()
          ? "That doesn't look like an Instagram handle. Check the spelling, or describe yourself instead."
          : "Enter your Instagram handle, like @yourname.",
      );
      return;
    }
    setHandleError(null);
    setStep("reading");
    try {
      const res = await fetch("/api/instagram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle }),
      });
      const data = await res.json();
      if (!res.ok) {
        setHandleError(data.message ?? "Please check the handle.");
        setStep("start");
        return;
      }
      const result = data as ProfileResult;
      setIg(result);
      if (result.tier === "rich") {
        await generate({ igResult: result });
      } else {
        setStep("more");
      }
    } catch {
      setIg({ tier: "none", reason: "error", handle, profile: null });
      setStep("more");
    }
  }

  async function generate(opts: { igResult?: ProfileResult | null; skipDescription?: boolean } = {}) {
    const igResult = opts.igResult !== undefined ? opts.igResult : mode === "instagram" ? ig : null;
    const needsDescription = !igResult || igResult.tier !== "rich";
    if (needsDescription && !opts.skipDescription) {
      const v = checkDescription(description, { required: true });
      if (!v.ok) {
        setFieldError(v.message);
        descRef.current?.focus();
        return;
      }
    }
    if (existing.trim()) {
      const v = checkDescription(existing, { required: false });
      if (!v.ok) {
        setFieldError("We couldn't read that product. Describe it in a few words, e.g. “1:1 resume review, ₹999”.");
        return;
      }
    }
    setFieldError(null);
    setStep("generating");
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: igResult?.handle ?? null,
          tier: igResult?.tier === "none" ? null : igResult?.tier ?? null,
          profile: igResult?.profile ?? null,
          description,
          existingProduct: existing,
          skipDescription: !!opts.skipDescription,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.slug) {
        rememberStore({ slug: data.slug, token: data.token, name: igResult?.profile?.name ?? igResult?.handle ?? "Your store" });
        router.push(`/edit/${data.slug}?k=${data.token}`);
        return;
      }
      if (res.status === 422) {
        setFieldError(data.message ?? "Please add a little more detail.");
        setStep(igResult ? "more" : "start");
        if (!igResult) setMode("describe");
        return;
      }
      setErrorMsg(data.message ?? "Something went wrong on our side. Your details are saved here, just tap Try again.");
      setStep("error");
    } catch {
      setErrorMsg("Looks like you're offline or our server didn't answer. Your details are saved here, just tap Try again.");
      setStep("error");
    }
  }

  // ── Waiting screens ────────────────────────────────────────────────
  if (step === "reading" || step === "generating") {
    return (
      <Waiting
        key={step}
        kind={step}
        ig={step === "generating" ? ig : null}
        handle={ig?.handle ?? normalizeHandle(handleInput)}
      />
    );
  }

  if (step === "error") {
    return (
      <section className="rise rounded-[28px] border border-line bg-surface p-6">
        <h1 className="text-2xl font-semibold">That didn&apos;t work this time</h1>
        <p className="mt-2 font-ui text-[15px] text-muted">{errorMsg}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button onClick={() => generate()}>Try again</Button>
          <Button variant="outline" onClick={() => setStep(ig && ig.tier !== "rich" ? "more" : "start")}>
            Edit my details
          </Button>
        </div>
      </section>
    );
  }

  // ── Partial / not readable: ask for the one missing thing ─────────
  if (step === "more" && ig) {
    const canSkip = ig.tier === "partial" && bioIsSubstantial(ig.profile?.bio);
    const headline =
      ig.tier === "partial"
        ? `Found you${ig.profile?.name ? `, ${ig.profile.name.split(" ")[0]}` : ""} 👋`
        : ig.reason === "not_found"
          ? `We couldn't find @${ig.handle}`
          : "Instagram isn't responding right now";
    const sub =
      ig.reason === "restricted" || ig.reason === "few_posts"
        ? "Your profile is new or restricted, so we couldn't read your posts. Tell us a little more so your store fits you."
        : ig.reason === "private"
          ? "Your account is private, so we couldn't read your posts. Tell us a little more so your store fits you."
          : ig.reason === "not_found"
            ? "No worries. Describe yourself in a line or two and we'll build it from that."
            : "Let's use a quick description instead. It works just as well.";
    return (
      <section className="rise space-y-4">
        <div className="rounded-[28px] border border-line bg-surface p-5">
          {ig.profile && <FoundChip ig={ig} />}
          <h1 className="mt-3 text-[26px] font-semibold leading-tight">{headline}</h1>
          <p className="mt-1.5 font-ui text-[15px] text-muted">{sub}</p>
          <DetailsFields
            descRef={descRef}
            description={description}
            setDescription={(v) => {
              setDescription(v);
              setFieldError(null);
            }}
            existing={existing}
            setExisting={setExisting}
            showExisting={showExisting}
            setShowExisting={setShowExisting}
            error={fieldError}
            placeholder={placeholderFor(ig.profile?.category)}
          />
          <Button className="mt-5 w-full" onClick={() => generate()}>
            <Sparkle /> Build my store
          </Button>
          {canSkip && (
            <button onClick={() => generate({ skipDescription: true })} className="mt-3 w-full font-ui text-sm text-brand">
              Skip, use my bio
            </button>
          )}
          {(ig.reason === "timeout" || ig.reason === "error") && (
            <button onClick={readInstagram} className="mt-3 w-full font-ui text-sm text-brand">
              Try reading Instagram again
            </button>
          )}
        </div>
        <button
          onClick={() => {
            setIg(null);
            setStep("start");
          }}
          className="w-full font-ui text-sm text-muted"
        >
          ← Use a different handle
        </button>
      </section>
    );
  }

  // ── Start ──────────────────────────────────────────────────────────
  return (
    <section className="rise space-y-4">
      <div className="hero-gradient rounded-[28px] px-5 pb-6 pt-8 text-white shadow-[0_20px_60px_-30px_rgba(10,20,200,0.6)]">
        <h1 className="text-[34px] font-semibold leading-[1.05] tracking-tight">
          Your creator store,
          <br />
          <span className="font-serif text-[38px] font-normal italic">ready in a minute</span>
        </h1>
        <p className="mt-3 font-ui text-[15px] leading-relaxed text-white/90">
          Tell us who you are. We&apos;ll suggest what to sell, price it for India and write your page. You review, tweak and share.
        </p>

        <div className="mt-6 rounded-[22px] bg-white p-1.5 text-ink">
          <div className="flex rounded-full bg-bg p-1 font-ui text-[13px] font-medium">
            {(["instagram", "describe"] as const).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setFieldError(null);
                  setHandleError(null);
                }}
                className={`flex-1 rounded-full px-3 py-2 transition-colors ${mode === m ? "bg-white text-ink shadow-sm" : "text-muted"}`}
              >
                {m === "instagram" ? "Use my Instagram" : "Describe myself"}
              </button>
            ))}
          </div>

          {mode === "instagram" ? (
            <form
              className="p-2.5 pt-3"
              onSubmit={(e) => {
                e.preventDefault();
                readInstagram();
              }}
            >
              <label htmlFor="handle" className="font-ui text-[13px] font-medium text-muted">
                Your Instagram handle
              </label>
              <div className={`mt-1.5 flex items-center rounded-full border bg-white px-4 ${handleError ? "border-danger" : "border-line focus-within:border-brand"}`}>
                <span className="font-ui text-lg text-muted">@</span>
                <input
                  id="handle"
                  value={handleInput}
                  onChange={(e) => {
                    setHandleInput(e.target.value);
                    setHandleError(null);
                  }}
                  placeholder="yourhandle"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  inputMode="url"
                  className="w-full bg-transparent px-1.5 py-3 font-ui text-[17px] outline-none"
                />
              </div>
              {handleError && <p className="mt-2 font-ui text-[13px] text-danger">{handleError}</p>}
              <Button type="submit" className="mt-3 w-full">
                <Sparkle /> Build my store
              </Button>
              <p className="mt-2.5 text-center font-ui text-[12px] text-muted">We only read public profile info. Nothing is posted.</p>
            </form>
          ) : (
            <div className="p-2.5 pt-3">
              <DetailsFields
                descRef={descRef}
                description={description}
                setDescription={(v) => {
                  setDescription(v);
                  setFieldError(null);
                }}
                existing={existing}
                setExisting={setExisting}
                showExisting={showExisting}
                setShowExisting={setShowExisting}
                error={fieldError}
                placeholder="e.g. I teach easy home workouts to busy working women. Around 15K followers on Instagram."
              />
              <Button
                className="mt-4 w-full"
                onClick={() => {
                  setIg(null);
                  generate({ igResult: null });
                }}
              >
                <Sparkle /> Build my store
              </Button>
              <button
                onClick={() => {
                  setDescription(EXAMPLE.description);
                  setFieldError(null);
                }}
                className="mt-2.5 w-full font-ui text-[13px] text-brand"
              >
                Fill in an example
              </button>
            </div>
          )}
        </div>
      </div>

      <ul className="grid grid-cols-3 gap-2 font-ui text-[12px] text-muted">
        {[
          ["What to sell", "2–4 ideas from your content"],
          ["How to price", "INR prices, with the why"],
          ["What to write", "Bio and product pages"],
        ].map(([t, d]) => (
          <li key={t} className="rounded-2xl border border-line bg-surface p-3">
            <p className="font-semibold text-ink">{t}</p>
            <p className="mt-0.5 leading-snug">{d}</p>
          </li>
        ))}
      </ul>

      {recent.length > 0 && (
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="font-ui text-[13px] font-medium text-muted">Continue where you left off</p>
          <ul className="mt-2 space-y-1">
            {recent.slice(0, 3).map((r) => (
              <li key={r.slug}>
                <a href={`/edit/${r.slug}?k=${r.token}`} className="font-ui text-[15px] font-medium text-brand">
                  {r.name} →
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Waiting({ kind, ig, handle }: { kind: "reading" | "generating"; ig: ProfileResult | null; handle: string | null }) {
  const steps = kind === "reading" ? READING_STEPS : GENERATING_STEPS;
  const [progress, setProgress] = useState(0);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setProgress((p) => Math.min(p + 1, steps.length - 1)), kind === "reading" ? 5500 : 3200);
    const s = setTimeout(() => setSlow(true), kind === "reading" ? 26000 : 20000);
    return () => {
      clearInterval(t);
      clearTimeout(s);
    };
  }, [kind, steps.length]);
  return (
    <section className="hero-gradient rise rounded-[28px] px-5 pb-8 pt-8 text-white shadow-[0_20px_60px_-30px_rgba(10,20,200,0.6)]">
      {ig?.profile ? <FoundChip ig={ig} dark /> : kind === "reading" && handle ? <p className="font-ui text-sm text-white/80">@{handle}</p> : null}
      <h1 className="mt-3 text-[28px] font-semibold leading-tight">
        {kind === "reading" ? "Reading your Instagram" : "Building your store"}
        <span className="font-serif text-[30px] font-normal italic"> {kind === "reading" ? "for ideas" : "just for you"}</span>
      </h1>
      <ol className="mt-6 space-y-3">
        {steps.map((s, i) => (
          <li key={s} className={`flex items-center gap-3 font-ui text-[15px] transition-opacity ${i > progress ? "opacity-45" : ""}`}>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/20">
              {i < progress ? "✓" : i === progress ? <Spinner className="h-3.5 w-3.5" /> : null}
            </span>
            {s}
          </li>
        ))}
      </ol>
      <p className="mt-6 font-ui text-[13px] text-white/85">
        {slow
          ? kind === "reading"
            ? "Instagram is slow today. Hang on a few more seconds, or we'll switch to a quick description."
            : "Taking a little longer than usual, thanks for waiting."
          : kind === "reading"
            ? "This takes about 20–30 seconds."
            : "Usually under 15 seconds."}
      </p>
    </section>
  );
}

function placeholderFor(category: string | null | undefined) {
  const c = (category ?? "").toLowerCase();
  if (c.includes("fitness") || c.includes("health")) return "e.g. I share 20-minute home workouts for beginners.";
  if (c.includes("education") || c.includes("teacher")) return "e.g. I teach exam strategy for SSC and banking aspirants.";
  if (c.includes("food") || c.includes("chef")) return "e.g. I post quick vegetarian recipes for hostel students.";
  return "e.g. I help working professionals move into AI product roles using real case studies.";
}

function FoundChip({ ig, dark = false }: { ig: ProfileResult; dark?: boolean }) {
  const p = ig.profile;
  if (!p) return null;
  const initials = (p.name ?? ig.handle).split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const meta = [formatFollowers(p.followers), p.category].filter(Boolean).join(" · ");
  return (
    <div className={`inline-flex items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-4 font-ui ${dark ? "bg-white/15" : "bg-brand-tint"}`}>
      {p.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.avatar} alt="" width={32} height={32} referrerPolicy="no-referrer" className="h-8 w-8 rounded-full object-cover" />
      ) : (
        <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-semibold ${dark ? "bg-white text-brand" : "bg-brand text-white"}`}>
          {initials}
        </span>
      )}
      <span className="text-[13px] leading-tight">
        <span className="font-semibold">{p.name ?? `@${ig.handle}`}</span>
        {meta && <span className={`block ${dark ? "text-white/80" : "text-muted"}`}>{meta}</span>}
      </span>
    </div>
  );
}

function DetailsFields({ descRef, ...props }: {
  descRef: React.RefObject<HTMLTextAreaElement | null>;
  description: string;
  setDescription: (v: string) => void;
  existing: string;
  setExisting: (v: string) => void;
  showExisting: boolean;
  setShowExisting: (v: boolean) => void;
  error: string | null;
  placeholder: string;
}) {
  return (
    <div className="mt-4 space-y-3">
      <div>
        <label htmlFor="desc" className="font-ui text-[14px] font-semibold">
          What do you teach, share or help people with?
        </label>
        <textarea
          id="desc"
          ref={descRef}
          value={props.description}
          onChange={(e) => props.setDescription(e.target.value)}
          rows={3}
          maxLength={600}
          placeholder={props.placeholder}
          className={`mt-1.5 w-full resize-none rounded-2xl border bg-white px-4 py-3 font-ui text-[15px] leading-relaxed outline-none ${
            props.error ? "border-danger" : "border-line focus:border-brand"
          }`}
        />
        {props.error && <p className="mt-1.5 font-ui text-[13px] text-danger">{props.error}</p>}
      </div>
      {props.showExisting ? (
        <div>
          <label htmlFor="existing" className="font-ui text-[14px] font-semibold">
            Already sell something, or have an idea? <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="existing"
            value={props.existing}
            onChange={(e) => props.setExisting(e.target.value)}
            maxLength={300}
            placeholder="e.g. 1:1 resume review call, ₹999"
            className="mt-1.5 w-full rounded-full border border-line bg-white px-4 py-3 font-ui text-[15px] outline-none focus:border-brand"
          />
          <p className="mt-1 font-ui text-[12px] text-muted">We&apos;ll keep it in your store and suggest the rest around it.</p>
        </div>
      ) : (
        <button onClick={() => props.setShowExisting(true)} className="font-ui text-[14px] font-medium text-brand">
          + I already sell something
        </button>
      )}
    </div>
  );
}
