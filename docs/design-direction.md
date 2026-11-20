# Design direction: SuperProfile-inspired

Taken from superprofile.bio (marketing site) and a live creator store, superprofile.bio/batchxpert, on 2026-11-20. The goal is for the generated store to feel like it **belongs on SuperProfile**, so the hiring team can picture it shipping, without copying their logo or pretending to be an official SuperProfile page.

## What their design looks like

**Marketing site (superprofile.bio)**
- **Hero:** a rounded card (about 24px corners) with a vertical gradient from **deep electric blue to soft sky blue**, white headline, and one *italic serif* phrase ("to Grow and Monetize").
- **Main button:** solid **#0059FF** blue pill with white text; the secondary button is a white pill with a blue circle-arrow icon.
- **Background:** white or off-white #F7F9FA, with near-black text.
- **Fonts:** **Hind Madurai** (most text), **Inter** (UI), **Instrument Serif** italic (accent words).
- **Style:** flat, generous spacing, large rounded corners, almost no shadows.

**Creator store (superprofile.bio/batchxpert)**
- **Top to bottom:** cover banner at the top fading into the page, round avatar, name, one-line tagline, social icon row, then a stack of product cards.
- **Product cards:** white, **32px corners**, thumbnail on the left, title, "1 plan available", **₹ price**, and a **black pill "Get it now"** button.
- **Footer:** a sticky white bar, "Start your store with [SuperProfile]".
- **Font:** Hind Madurai throughout.
- **Gap:** product descriptions are thin or missing (just the title and "SHIVI CODE y30"). This is the problem the generator fixes, and a good before/after for the Loom.

## Our design tokens

| Token | Value | Use |
|---|---|---|
| `--brand` | `#0059FF` | Main buttons, links, focus rings |
| `--brand-deep` | `#0A14C8` | Top of the hero gradient |
| `--brand-sky` | `#C2D1ED` | Bottom of the hero gradient |
| `--bg` | `#F7F9FA` | App background |
| `--surface` | `#FFFFFF` | Cards |
| `--ink` | `#0E1C29` | Main text |
| `--muted` | `#6B7280` | Secondary text |
| `--cta-store` | `#0F0F0F` | "Get it now" button on the store, matching their black pill |
| Radius | 999px for buttons, 24–32px for cards | |
| Fonts | Hind Madurai (body/headings), Inter (UI), Instrument Serif italic (one accent phrase) | All from Google Fonts |

## How it maps to our screens

1. **Create screen:** a blue gradient hero card, *"Your store, ready in a minute"* with "ready in a minute" in italic serif, an @handle input, and a blue pill "Build my store" button. It should feel like SuperProfile's own onboarding.
2. **Building screen:** the same hero, with live steps: "Reading @handle → Finding what you can sell → Pricing for India → Writing your page".
3. **Editor:** the store preview itself, editable in place (tap any text to edit), with a small ↻ on each section and a bottom bar holding "Regenerate all" and **Publish**.
4. **Public store:** follows their structure (cover → avatar → name → tagline → socials → product cards with ₹ and a black "Get it now" pill), but each card can expand to show what our generator adds: **description, what you'll get, and "why ₹499"**.

## Guardrails (no impersonation)

- No SuperProfile logo or wordmark, and no "SuperProfile" in page titles.
- The public page footer says **"Made with AI Storefront Generator · a prototype for SuperProfile"** instead of their "Start your store with SuperProfile" bar.
- The builder shows a small **"Prototype · PM assignment"** badge.
- Colours, fonts and layout patterns are matched as a style, which is normal and fine; logo and brand name are not used.
