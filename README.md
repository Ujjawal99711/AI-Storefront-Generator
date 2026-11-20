# AI Storefront Generator

Turns a creator's **Instagram handle** or a **one-line description** into a ready-to-share, mobile-first storefront in about a minute: a bio and 2–4 product ideas, each priced in INR with a reason for the price. The creator can edit everything, regenerate one part or the whole store, and publish to a public link.

Built as a take-home for SuperProfile's PM (AI-native, 0→1) role. The design is SuperProfile-inspired, but this is **not an official SuperProfile product**.

- **Product spec:** [docs/PRD.md](docs/PRD.md)
- **Input and fallback flow:** [docs/input-flow.md](docs/input-flow.md)
- **Design direction:** [docs/design-direction.md](docs/design-direction.md)

## How it works

```
@handle ──► Apify Instagram scraper ──► rich | partial | none
                                           │      │       │
                                           │      └───────┴──► ask one line ("what do you teach?")
                                           ▼                   plus an optional existing product
                     GPT-6 Luna (structured JSON, checked with zod)
                     fallback: Claude Haiku 5.5 → GPT-6 Luna via OpenAI directly
                                           ▼
                 Editor (edit in place, new idea per section, redo all)
                                           ▼
                 Publish ──► /s/{slug}  (views and clicks tracked)
```

- **Structured output:** the model must return JSON that matches a schema. Code then checks business rules: 2–4 products, different formats, a sane INR price, no invented claims, and the creator's own product and price kept. Anything that fails is sent back to the model with the error, then the next model in the chain is tried. If every route fails, the creator sees a friendly "try again" message, and nothing they typed is lost.
- **Pricing:** decided by the model, using Indian-market reference points in the prompt. Code only catches nonsense (it asks the model again; it never overwrites the price). A price the creator typed is never changed.
- **Bad input:** handles are cleaned up (`@name`, full URLs). Gibberish, empty and too-short descriptions are caught before any API call. The model flags input it can't use, and one-word input generates a store with the assumptions shown to the creator.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres) · OpenRouter + OpenAI · Apify · Vercel

## Run locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in the keys. **`.env.local` is gitignored, so never commit it.**
3. Set up the database: in the Supabase SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql) once.
4. Start the dev server:
   ```bash
   npm run dev
   ```

### Environment variables

| Name | Required | What it's for |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Public key (unused by the browser today, kept for completeness) |
| `SUPABASE_SECRET_KEY` | yes | Server-only database access |
| `OPENROUTER_API_KEY` | yes | GPT-6 Luna (primary) and Claude Haiku 5.5 (fallback) |
| `APIFY_TOKEN` | yes | Instagram profile scraping |
| `OPENAI_API_KEY` | optional | Last-resort fallback if OpenRouter is down |
| `CRON_SECRET` | recommended | Protects the daily keep-alive job |

## Deploy (Vercel)

1. Import the GitHub repo in Vercel.
2. Add the variables above under **Project → Settings → Environment Variables**. They go there, never into the repo.
3. Deploy. `vercel.json` schedules a daily `/api/cron/keepalive` ping so the free Supabase project doesn't pause.

## Security notes

- Secrets live only in `.env.local` (locally) and in Vercel's environment variables. `.gitignore` excludes every `.env*` file except the empty `.env.example`.
- The database is reachable only from the server: row-level security is on, and the public key can neither read nor write.
- Edits need a long random token that's only in the creator's edit link. It's compared in constant time and never sent to other sites (`Referrer-Policy: same-origin`). Edit pages are `noindex` and never cached.
- Public store pages receive only what they display. The creator-only pricing advice and the original inputs never reach the buyer's browser.
- Handle, follower count and link come only from Instagram; the editor can't change them, and only `http(s)` links are stored.
- The endpoints that cost money (Instagram lookup, generation, regeneration) are rate-limited per IP. Also set spend limits on the OpenRouter key and the Apify account as a backstop.
- The keep-alive cron is closed unless `CRON_SECRET` is set.

## How AI coding tools were used

Built with **Claude Code**, which helped with:
- the spec and the decision docs in `docs/`
- scaffolding and writing the code
- live checks against Apify, OpenRouter and Supabase
- browser testing of the mobile flow, including edge cases: restricted profile, missing handle, gibberish, one-word input, prompt injection, and the OpenRouter-down fallback

Product decisions (personas, pricing approach, fallback order, scope cuts) were made by the PM and recorded in the docs.
