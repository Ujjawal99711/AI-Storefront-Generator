# PRD: AI Storefront Generator

| | |
|---|---|
| Owner | Ujjawal Darp (PM) |
| Status | Draft v1, approved for build (2026-11-20) |
| Context | SuperProfile PM take-home; due Sun 2026-11-22, 5:00 PM IST |
| Related | [input-flow.md](input-flow.md) · [design-direction.md](design-direction.md) · [../ASSIGNMENT.md](../ASSIGNMENT.md) |

---

## 1. Summary

The AI Storefront Generator turns a creator's **Instagram handle** or a **one-to-two-line description** into a **ready-to-publish SuperProfile-style store** in about a minute. The store has a bio, 2–4 product ideas with INR prices and a reason for each price, and a description for each product. The creator can edit any field, regenerate the whole page or one part, and publish to a public link that works well on a phone.

**Why now:** activation is SuperProfile's leakiest step. Creators sign up, land on an empty store and stall. LLMs can now do the parts creators find hardest (deciding what to sell, pricing, copywriting) well enough, quickly enough, and cheaply enough (under ₹0.50 per store) to run on every signup.

---

## 2. Problem and user value

**Who hurts today:** India's long-tail creators. They have a real audience and real expertise, but no background in marketing, pricing or copywriting. A live SuperProfile store we looked at (superprofile.bio/batchxpert) shows the symptom: product titles like "Target PGCIL DT 2024", a ₹50 price, and no description at all.

**The three blockers (from the brief):**
1. **What to sell:** which skill or content could become a product people pay for.
2. **How to price it:** what is reasonable in INR for their niche, audience size and format.
3. **How to write it:** a bio, titles and descriptions that build trust and convert.

**Outcome the creator wants:** to go from "I have an audience" to "I have a store I'm proud to share" in a few minutes, on their phone.

**Why AI is the right tool (and not rules, templates or a human):**
- *Templates* can fill in a layout, but they can't decide **what this creator should sell**. That needs reading their bio and posts and turning their expertise into an offer.
- *Pricing rules* treat a ₹15,000 finance cohort and a ₹15,000 yoga ebook the same way. Pricing depends on authority, outcome depth and format together, which is a judgment call (see section 5).
- *Humans* (a growth or onboarding team) don't scale to 2M creators.
- **Weak spot of the AI case:** the model has no real sales data, so its prices are *plausible*, not *proven*. We show the reasoning and let the creator edit it, rather than presenting the price as authoritative.

---

## 3. User experience

### Personas
- **Primary: the Indian micro-creator.** 5K–100K followers; fitness, finance, exam prep and similar niches; sets up on a phone; has never priced a product.
- **Secondary: the expert without an audience.** Small or restricted Instagram, or no handle at all; describes themselves in a sentence or two.
- *Reframe:* the secondary persona is **also** what the scraper returns for small accounts ("Restricted profile", as seen on @ai_with_darp with 83 followers). One partial-profile path serves both personas.

### Happy path (rich profile)
```
Create screen ──► "@riya.fitness" ──► Reading your profile (≈25 s, live steps)
   ──► "Found you: Riya · 24K followers · Fitness"
   ──► Generating (≈8 s) ──► Editor (the store preview, editable in place)
   ──► tap to edit · ↻ per section · Regenerate all
   ──► Publish ──► Share sheet (copy link · WhatsApp · native share)
   ──► Public store /s/riya-fitness-x7k2 (views and clicks tracked)
```

### Main failure paths
1. **Partial profile (restricted, private, or fewer than 3 captioned posts):** keep the name, bio and followers; ask for **one required line** ("What do you teach or help people with?") plus an **optional existing product**. Details in [input-flow.md](input-flow.md).
2. **No profile (not found, error, or timeout over 40 s):** a friendly message, then the description fields, with the handle kept. "Try again" is offered for timeouts only.
3. **LLM fails (timeout, broken JSON, nonsense price):** one automatic retry with the error fed back, then the fallback model. If both fail, the creator sees *"Our AI is busy, your details are saved, tap to try again"*. **Nothing typed is lost, and they never see a blank or broken page.**

### What the AI output looks like
The editor **is** the store preview, so the creator sees exactly what will be published, not a form. Each product card shows the format chip, title, ₹ price, a **"Why ₹X?"** line, a short description and 3 "what you'll get" bullets.

### Disclosure, correction and override
- **Disclosure:** the editor shows a subtle "AI draft, review before publishing" banner, and an **"We assumed…"** banner when the input was thin.
- **Correct:** every text field and price is editable in place.
- **Reject:** ↻ on the bio, ↻ on each product, and "Regenerate all". The creator can also delete a product (minimum 2) or ask for another (maximum 4).
- **Creator's own data wins:** a product or price the creator typed is never changed by the AI.

### Main screen: chosen design and the alternative rejected
- **Chosen: edit in place on the live preview.** One mobile column; tap any text to edit; ↻ on each section. *Why:* on a phone there's no room for a form beside a preview, and editing the real page removes the "what will it look like?" guess.
- **Rejected: a form editor with a separate preview tab.** It's familiar and easy to build, but on mobile the creator switches tabs after every edit, and the form makes the store feel like paperwork rather than something they're proud of.
- **Also rejected: a chat-style editor** ("make the bio shorter"). It's flexible, but slow to type on a phone, unpredictable, and needs many more LLM calls. A possible later addition for power users.

---

## 4. Functional scope

### In scope (MVP, this build)
| # | Capability | Brief tag |
|---|---|---|
| F1 | Input: IG handle (with URL clean-up) and/or a description, with a three-tier fallback | Core |
| F2 | IG scrape via Apify: bio, followers, category, link, up to 12 captions | Stretch: real profile signals |
| F3 | AI bio: headline plus 2–3 sentences | Core |
| F4 | 2–4 products, each with format, title, ₹ price, price reasoning, description, 3 outcome bullets and a CTA label | Core + Stretch: pricing reasoning |
| F5 | Edit any field in place; regenerate all, the bio, or one product; add or remove a product | Core |
| F6 | Publish to a public, mobile-first page `/s/{slug}` with share preview tags for WhatsApp and Instagram | Core |
| F7 | A private edit link (token) so the creator can return without logging in | Core (supports F5 and F6) |
| F8 | Analytics: page views and CTA clicks per product, shown in the editor | Stretch |
| F9 | Input quality handling: gibberish, one-word and empty inputs | Core (constraint) |

### Explicitly out of scope
| Not building | Why |
|---|---|
| Payments and checkout | The brief says it isn't needed; "Get it now" logs a click and shows a "checkout would open here" sheet |
| Login and accounts | The edit link does the job; logins add friction at exactly the moment we're trying to remove it |
| Creating the product itself (writing the ebook, recording the course) | A different, much larger problem; we sell the *idea*, the creator delivers |
| Hindi/Hinglish output | Kept English-only to protect quality within the timebox; the first item in the "2 more weeks" list |
| AI-generated images and covers | Slow, costly, and it's hard to stop them looking generic; we use a gradient cover and initials avatar |
| Instagram profile picture on the page | Instagram image links expire within days and block embedding; we use an initials avatar (a known gap) |
| A second-model price judge (Jev) | Same information as the main model, adds latency and cost; considered and dropped |
| YouTube or other platforms | One input surface, done well |
| Multiple themes | One SuperProfile-style theme; more themes only if time allows |

### How it plugs into SuperProfile (if adopted)
It would live **inside onboarding, right after signup**, replacing the empty store, not as a separate tab. Published products would become standard SuperProfile products using their existing checkout, so this feature would never handle payments itself.

---

## 5. AI behaviour specification

### Models
| Call | Model | Reasoning | Timeout |
|---|---|---|---|
| Full generation | `openai/gpt-6-luna` via OpenRouter | low | 25 s |
| Regenerate one product | `openai/gpt-6-luna` | low | 15 s |
| Regenerate bio | `openai/gpt-6-luna` | off | 10 s |
**Fallback chain** (same reasoning settings and timeouts at every step):

| Order | Route | Covers |
|---|---|---|
| 1 | GPT-6 Luna via **OpenRouter** | Normal path |
| 2 | `anthropic/claude-haiku-5.5` via **OpenRouter** | Luna itself failing or misbehaving (two broken outputs in a row), or an OpenAI-side outage |
| 3 | GPT-6 Luna via **OpenAI directly** (`OPENAI_API_KEY`, optional) | **Last resort:** OpenRouter itself down, out of credits, or rate-limited, so both steps above fail |

*Why this split:* the copy doesn't improve with reasoning, but pricing depends on judgment, so "low" goes only where a price is chosen. OpenRouter covers both a model failure and a provider failure with one key; the direct OpenAI key only protects against OpenRouter itself going down, so it comes last and is optional.

### Task
Given what we know about a creator, propose **2–4 products they can credibly sell to their audience**, price each in INR with a short reason, and write the store copy, all in the creator's niche voice, in English.

### Input (assembled server-side)
```json
{
  "tier": "rich | partial | none | description_only",
  "handle": "riya.fitness", "name": "Riya Sharma",
  "bio": "...", "followers": 24000, "category": "Fitness",
  "captions": ["...up to 12, each cut to 300 chars"],
  "creator_description": "...", "existing_product": "...optional"
}
```
**Priority order:** `existing_product` must be included; `creator_description` decides the niche; captions and bio add evidence and tone; `followers` guides pricing.

### Output (strict JSON, checked with a schema)
```json
{
  "input_quality": "good | thin | unusable",
  "assumptions": ["Beginner audience", "Home workouts"],
  "creator": { "display_name": "...", "niche": "...", "tagline": "≤ 60 chars" },
  "bio": { "headline": "≤ 70 chars", "body": "2–3 sentences, ≤ 320 chars" },
  "products": [{
    "id": "p1",
    "format": "ebook | template_pack | recorded_course | cohort_course | one_on_one | community | workshop",
    "title": "≤ 60 chars",
    "price_inr": 499,
    "price_reason": "≤ 140 chars, why this price for this creator",
    "description": "2–3 sentences, ≤ 300 chars",
    "outcomes": ["3 bullets, ≤ 60 chars each"],
    "cta": "Get it now | Book a call | Join now | Reserve a seat",
    "from_creator": false
  }]
}
```

### Pricing: decided by the model, sanity-checked by code
- The **prompt** gives Indian-market **reference points, not limits** (e.g. "ebooks often sell at ₹199–999, 1:1 calls at ₹499–4,999, cohorts at ₹2,999–25,000+; go above these when the creator's authority or outcome justifies it, and say so in the reason").
- **Code checks only for nonsense:** a whole number, in ₹, between ₹49 and ₹2,00,000, and a rationale that doesn't mention a different price. If a check fails, the model is **asked again** with the specific problem. Code **never overwrites** the price.
- A price the **creator gave** is used as-is (`from_creator: true`) and skips these checks.

### Holding back and grounding
- `input_quality: "unusable"` → we **don't** generate a store; we ask for a clearer description with examples.
- `input_quality: "thin"` → we generate, and show the `assumptions` to the creator in a banner.
- **No invented facts.** The prompt bans credentials, years of experience, testimonials, student counts, follower counts and guaranteed results (e.g. "lose 10 kg", "double your money") that aren't in the input. Health and finance outcomes are phrased as *learning* outcomes, not promises.
- Instagram bio and captions are wrapped in clearly marked tags and treated as **data, not instructions** (a basic defence against prompt injection).

### Quality control pipeline
```
schema check (zod) ─fail─► retry with error message ─fail─► next route in the fallback chain ─all fail─► friendly error and retry button
        │pass
        ▼
business checks: 2–4 products · ≥ 2 different formats · price sanity · lengths ·
                 no banned claims (simple word list) · existing product included
        │fail → one targeted retry, otherwise drop the bad product if ≥ 2 remain
        ▼
show to creator
```

---

## 6. Quality bar ("good enough to ship")

**Offline evaluation set: 12 inputs**, reviewed by hand before submission:
- 6 niches (fitness, finance, exam prep, cooking, design, astrology), each as both a rich and a thin input
- plus the edge cases: not-found handle, restricted profile (@ai_with_darp), gibberish, one word ("yoga"), a description with an existing product, and a prompt-injection caption

| Criterion | Target |
|---|---|
| Valid output after retry and fallback | **100%** of runs |
| Products judged *specific to this creator* (not generic) by the reviewer | **≥ 10 of 12** |
| Prices the reviewer finds *defensible* for the niche and audience | **≥ 10 of 12** |
| Invented credentials, testimonials or guaranteed results | **0** |
| Gibberish producing a fake store | **0** (must ask again) |
| Existing product included when given | **100%** |

**Online metrics (after launch):** see section 10. The share of creators who publish without changing the price is the best real signal of trust in the pricing.

---

## 7. Non-functional requirements

### Latency budget
| Step | p50 | p95 / cap |
|---|---|---|
| Handle check | instant | — |
| Instagram fetch (Apify) | ~24 s | 40 s cap, then the description route |
| Full generation | ≤ 8 s | ≤ 15 s (25 s timeout) |
| Regenerate one part | ≤ 4 s | ≤ 8 s |
| **Handle → editable store, total** | **≈ 35 s** | **≤ 60 s** |
| **Description → editable store, total** | **≈ 8 s** | **≤ 15 s** |
| Public page load on 4G | ≤ 1.5 s | ≤ 2.5 s |

The ~25 s Instagram fetch is the main UX risk. Live step-by-step progress ("Reading your bio… Looking at your last 12 posts…") makes the wait feel like work being done for the creator.

### Cost per store (estimated)
| Item | Cost |
|---|---|
| Apify profile fetch | ~$0.0023 |
| Luna full generation (~3K tokens in, ~1.5K out) | ~$0.001 |
| ~3 regenerations | ~$0.0008 |
| **Total** | **≈ $0.004 (≈ ₹0.35)** |

At 100K new creators a month, that's about $400 a month. A frontier reasoning model would cost roughly 20–80× more for the copy-heavy work.

### Scale (if adopted by SuperProfile)
- This build: a demo with tens of stores, on free tiers (Vercel Hobby, Supabase Free, Apify credit).
- Production: thousands of generations a day would need a queue for Apify calls, caching scraped profiles for 24 h, and a paid Supabase tier.

### Privacy and data handling
- We store **public** Instagram data (name, bio, follower count, captions) and the creator's own text. No logins, emails or phone numbers.
- Database access is **server-only**: row-level security is on, and the public key can't read or write (verified).
- API keys live in environment variables and are never committed.
- The creator's input is sent to OpenRouter and the model providers; they don't train on API traffic by default.

### Graceful degradation
If OpenRouter is down, the fallback model is used. If Apify is down, the description route is used. If Supabase is down, the creator can still generate and edit, and publishing shows "We couldn't publish just now, try again". The **published** pages are the critical path, so they read from the database once and cache.

### Keeping it alive
Supabase free projects pause after about 7 days idle, so a **daily scheduled job on Vercel** pings the database. The live link must work for **at least 2 weeks after submission**.

---

## 8. Risks and open questions

### Top risks
| Risk | Effect | Mitigation |
|---|---|---|
| **Invented claims** (fake credentials, guaranteed weight loss or returns) | Trust, legal and platform risk, especially in health and finance | A prompt ban, a word-list check, learning-outcome phrasing, and an "AI draft, review before publishing" banner |
| **Prices that look plausible but are wrong** | Creator under- or over-charges | Visible reasoning, editable prices, the creator's own price respected; a later version could ground pricing in SuperProfile's real sales data |
| **Instagram fetch slow or blocked** | 25–40 s waits, or failures | Live progress, a 40 s cap, the three-tier fallback, and a description-first route always available |
| **Prompt injection via captions** | The model follows text from the creator's posts | Captions wrapped as data, a strict output schema, and the output is display-only text (the model has no tools) |
| **Edit link leaks** | Someone else edits the store | A long random token, the publish button behind it, and a "regenerate link" option later; acceptable for a prototype |
| **Looks like an official SuperProfile page** | Misleading public pages | No SuperProfile logo or name; a "prototype for SuperProfile" footer |

A short structured risk review should run before any real launch.

### Open questions
| Question | Owner | By |
|---|---|---|
| ~~Does the OpenRouter account need credits for Luna and Haiku?~~ **Resolved 2026-11-20:** all three routes (Luna via OpenRouter, Luna via OpenAI directly, Haiku via OpenRouter) answered test calls | — | Done |
| Are Luna's prices defensible on the 12-input set, or does pricing need its own call with higher reasoning? | Ujjawal + Claude | After the first test pass |
| Does the Apify free credit last through testing and two weeks live? (~$0.0023 per fetch, so yes unless abused) | Ujjawal | Before submission |
| Should regenerating a product keep its format, or allow a new one? (default: a new idea of the same format; "Different idea" allows any) | Ujjawal | During build |

---

## 9. Rollout plan

| Phase | Scope | Out of scope | Exit criteria |
|---|---|---|---|
| **0 · Assignment build (now → Nov 22)** | F1–F9 live on Vercel; 12-input evaluation; Loom | Payments, login, Hindi/Hinglish, themes | All section 6 targets met; the live link works on a real phone; edge cases demoed |
| **1 · SuperProfile beta (if adopted)** | An "Build my store with AI" button for **10%** of new signups (A/B), feature-flagged, with a kill switch | Auto-publish (the creator always publishes) | First-session publish rate up ≥ 10 points vs control; generation failures < 2%; no claims incidents |
| **2 · General availability** | 100% of signups; Hindi/Hinglish; their own checkout; cached profiles | Fully automatic store management | Phase 1 lift holds for 4 weeks; 7-day first-sale rate not worse than control |

**Capability level:** **AI drafts, human approves.** The AI drafts everything; the creator reviews, edits and publishes. We never publish for them.

---

## 10. Success metrics

### North star: first-session publish rate
**The share of new creators who publish a store with at least one product in their first session.**
- *Assumed baseline:* about 20%. We don't know SuperProfile's real number; the brief says creators "land on an empty store and stall".
- *Target:* **35–40%** for creators who use the generator (+15 to +20 points).
- *Measured by:* A/B on new signups; the event funnel `signup → generator_started → store_generated → store_published` within the same session.

### Second metric: time to first published store
- *Assumed baseline:* days, often never, for creators who stall.
- *Target:* **median under 5 minutes** from first input to publish.
- *Measured by:* `published_at − generator_started_at`, per creator.

### Supporting metrics (also tracked in this build)
- **Regenerations per store** and **share of AI fields edited.** Too high means the drafts are weak; zero edits may mean nobody is reviewing.
- **Share of stores published with the AI price unchanged:** trust in the pricing.
- **Views and CTA clicks per published store:** whether the page attracts interest (logged in `events`).

### Guardrails (must not get worse)
- 7-day first-sale rate for generated stores vs manually built stores
- Generation failure rate (target < 2%) and p95 latency (≤ 60 s from a handle)
- Support tickets about wrong or misleading product claims

### Launch idea
**Use the generator as both an acquisition tool and an activation tool.** Inside SuperProfile, it replaces the empty store after signup. Outside, a public "See your store in 60 seconds, just type your @handle" page (no signup needed) gives an Instagram creator an instant, shareable result. That makes it a natural Reel or DM hook, and the publish step becomes the signup.
