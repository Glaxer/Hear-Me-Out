# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The public tier list crowd: people who search online for something to rank (food, games, shows, characters) and want a ready-made template, the kind of visitor who uses TierMaker today. Friends of the creator were the first users, but the site is built for strangers finding templates.

Most visitors are on their phones. Desktop has to work well, but phone comes first.

## Product Purpose

Hear Me Out lets people rank things and see how everyone else ranked the same things. A visitor finds or makes a template (a set of items with pictures or text), ranks it in one of the formats, and shares the result by link. Each template page gathers everyone's rankings and combines them into a verdict.

Success: a visitor ranks a template, then comes back to see the verdict and how their picks compare.

## Positioning

Two things set it apart from TierMaker and similar sites:

- **More formats in one place:** classic tier lists, tournament brackets (picking match by match until one winner) and blind rankings (items shown one at a time, placed without knowing what comes next).
- **The combined verdict:** every template page combines everyone's rankings into one verdict. It stays hidden until you've ranked it yourself, so you aren't swayed. You can "Peek anyway" after a warning.

## Operating Context

- Visitors arrive from search or shared links, mostly on phones, often from a group chat.
- The core loop: find a template → rank it → share the link → come back for the verdict.
- "Quick tier list": rank something fast without making a public template first.
- Logged-in users have a /me page (their tier lists, templates, favorite templates), settings, and a profile picture.
- Rankings can be saved as a picture to share.

## Capabilities and Constraints

- Formats: tier list, bracket (up to 64 items, with byes for uneven counts), blind ranking (3 to 12 items, every item gets a spot).
- Templates have a category, a description, items with optional pictures, and are public or unlisted (link only). Tier lists can also be private. Templates can be duplicated and favorited.
- The verdict shows after 3 rankings. Until you've ranked, others' rankings are blurred.
- Sign-in: email and password, Google, or Discord.
- Built with SvelteKit 2 + Svelte 5 + TypeScript, Supabase (database, auth, storage), hosted on Vercel's free Hobby plan. Costs must stay at zero.
- The whole site is in English.
- Open source under AGPL-3.0 (github.com/Glaxer/Hear-Me-Out).

## Brand Commitments

- Name: **Hear Me Out**, domain hearmeout.page. Footer line: "Every great ranking starts with “hear me out…”".
- No movement on hover: cards and stars must not lift, grow or zoom. Hover feedback changes color, border or background only.

## Evidence on Hand

- Real templates and rankings made by real users exist on the live site; use them as content when showing the product.
- There are no testimonials, user counts, press or reviews. Don't invent any.

## Product Principles

1. The verdict is the payoff. Everything leads toward ranking and then comparing with everyone else.
2. Phone first: every ranking format must feel good with a thumb.
3. Make your own opinion before seeing others'.
4. Each format explains itself where it's played. Visitors don't read introductions.
5. Stay free and simple to run.
