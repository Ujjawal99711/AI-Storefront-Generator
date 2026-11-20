# Input flow: from Instagram handle to generation

How the app decides what to generate from, and what it asks the creator for, based on what Instagram gives back. This feeds the "user flow" and "AI failure handling" sections of the decision doc.

## Why this matters

The brief asks for a handle **or** a description, "with a clear fallback when the Instagram handle can't be read". Testing showed the scraper doesn't simply succeed or fail. It returns one of three levels of data, and each level needs different handling:

| Test handle | What came back |
|---|---|
| `@instagram` (big, public) | Full profile **and** the last 12 posts with captions |
| `@ai_with_darp` (83 followers) | `error: "Restricted profile"`, but still **name, bio, followers, category and link**. No posts. |
| `@zzqx_not_real_8812734` | `error: "not_found"`, "Profile does not exist" |

The middle case is the important one. It is common for exactly the creators SuperProfile is trying to activate: small, new or low-activity accounts, which overlap with the brief's secondary persona, *the expert without an audience yet*.

## Scraper (tested 2026-11-20)

- Actor: `apify/instagram-profile-scraper` (official; about 46K users in 30 days; rated 4.7)
- Speed: **22–26 s** per lookup. This is the slowest step in the flow.
- Cost: **about $0.0023 per profile**

## Step 1: Clean up the handle before calling Apify (free and instant)

- Accept `@name`, `name`, `instagram.com/name` and full URLs, including ones with extra path like `/reels/#`, and extract the username.
- Check it against Instagram's rules: 1–30 characters, using letters, numbers, `.` and `_`.
- If it fails, show an inline message right away: *"That doesn't look like an Instagram handle. Check the spelling, or describe yourself instead."* No API call is made.

## Step 2: Fetch and sort into one of three tiers

| Tier | When | What we have |
|---|---|---|
| **Rich** | Public, no error, **3 or more posts with captions** | Name, bio, followers, category, link, picture, captions, hashtags, engagement |
| **Partial** | `Restricted profile`, `private: true`, or public with fewer than 3 captioned posts | Name, bio, followers, category, link, picture. No content signal. |
| **None** | `not_found`, any other error, timeout (about 40 s), or Apify unavailable | Only the handle the creator typed |

## Step 3: What the creator sees in each tier

### Rich → generate straight away
- Show what we read, e.g. *"Found you: Riya Sharma · 24K followers · Fitness"*, then generate.
- An optional field, *"Anything to add? (optional)"*, stays visible but collapsed.

### Partial → keep what we have, ask for one more thing
We do **not** throw the profile away. The name, bio, follower count and category still shape the store: the follower count sets the price band, and the name and bio seed the bio copy. What's missing is *what they actually talk about*, so that is the one thing we ask for.

Screen copy:
> **Found you, Ujjawal 👋**
> Your profile is private or new, so we couldn't read your posts. Tell us a little more so your store fits you.
>
> **What do you teach, share or help people with?** *(required, one or two lines)*
> e.g. "I help working professionals move into AI product roles using real case studies"
>
> **Already sell something, or have an idea? (optional)**
> e.g. "1:1 resume review call", "Notion PM template"

Rules:
- **Field 1 is required**, with a minimum of about 15 characters, because without it the ideas would come from a one-line bio and be generic.
  - Exception: if the bio is substantial (about 12 words or more and descriptive), show a **"Skip, use my bio"** link so creators with good bios aren't slowed down.
- **Field 2 is optional.** If filled in, the generator **keeps that product** as one of the 2–4 ideas: it improves the title, writes the description and prices it, then suggests the rest around it. Creators trust a store more when it includes what they already had in mind.
- Placeholder examples are shown in the creator's category when we know it (e.g. "Digital creator", "Fitness").

### None → switch to the description, keeping the handle
- *"We couldn't find @handle"* (not found), or *"Instagram is taking too long, let's use a quick description instead"* (timeout or error).
- The same two fields as the partial case, both shown; field 1 is required.
- The handle stays filled in and is still shown on the store page, so nothing typed is lost.
- **A "Try again" link** appears for timeouts and errors only, not for not-found.

### Description only (no handle given)
- The same two fields; field 1 is required.
- Price band: with no follower count, assume a **small audience (under 5K)** and say so in the assumptions shown to the creator.

## Step 4: Check the description before generating

This applies to every tier that has typed text.

| Input | Handling |
|---|---|
| Empty or under about 15 characters | Inline: *"Add a bit more, e.g. what you teach and who it's for."* No LLM call. |
| Gibberish (`asdfgh`, keyboard mashing, no real words) | A cheap check in code first; the model also returns `input_quality: "unusable"`. Ask again with examples, and don't generate a fake store. |
| One word or very thin (`fitness`, `yoga`) | **Generate anyway** with sensible assumptions, and show a banner: *"We assumed: beginner audience, home workouts. Add details for better ideas."* This beats blocking the creator. |
| Mixed or ambiguous niche | The model picks the strongest theme and states the assumption in the same banner. |

## What reaches the model

It is one structured context object, whatever the tier:

```json
{
  "tier": "rich | partial | none | description_only",
  "handle": "ai_with_darp",
  "name": "Ujjawal Darp",
  "bio": "INAT, AI~PM, Building Product that actually helps!",
  "followers": 83,
  "category": "Digital creator",
  "captions": [],
  "creator_description": "I help working professionals move into AI PM roles…",
  "existing_product": "1:1 resume review call"
}
```

Priority order in the prompt:
1. `existing_product` must be included.
2. `creator_description` decides the niche and topics.
3. `captions` and `bio` add evidence and tone.
4. `followers` sets the price band. This is enforced in code, not left to the model.

## Why not the alternatives

- **Treat restricted as failed and ask for everything:** this wastes data we do have (name, bio, followers) and makes the creator retype it.
- **Generate from the bio alone without asking:** for bios like "INAT, AI~PM, Building Product that actually helps!", the ideas would be generic. One required line costs about 15 seconds and noticeably improves the result.
- **Ask for the description before scraping:** this makes every creator do extra work, including the ones whose profiles are rich enough on their own.
