---
version: 1
slug: "src-routes-page-svelte"
primary_target: "src/routes/+page.svelte"
related_targets: []
---

# Front page and site-wide world

Scope: the front page (`src/routes/+page.svelte`, mode Persuade) and the shared world every other route inherits (header, footer, buttons, cards, icons, logo; mode Operate on app screens).

Audience and job: the public tier list crowd, mostly on phones, arriving from search or a shared link. They want to find something to rank, rank it, and see the verdict.

Constraints: page structure stays. Not busy or loud, not plain or corporate, not childish. Nothing moves on hover: color, border and background only. Quality bar: Spotify and Discord (picture-led browsing, confident dark theme, friendly not childish).

## Direction contract

THESIS: The category standard played straight at Spotify/Discord craft: the colored tier rows are the brand, item pictures carry the browsing, and the chrome stays quiet so the pictures and the tiers do the talking. Refuses decoration that competes with what's being ranked.

OWN-WORLD: Cool near-black ground with layered charcoal surfaces (dark first; a matching light theme for light-mode systems). One tangerine action color for primary buttons. The classic tier rainbow (S coral to F green) is the only other color and appears as tier rows, the logo and small markers. Bricolage Grotesque for headings, Inter for UI. One SVG icon set (Lucide) replaces every emoji and glyph icon. Cards are picture-led: a square cover mosaic of the template's item pictures, title and meta under it; hover lightens the card background, never moves it.

STORY: The visitor sees at once that this is where you rank things, sees real templates with real pictures, picks one or makes a quick tier list, ranks it, and comes back for the combined verdict.

FIRST VIEWPORT: Phone: logo and menu, headline "Rank anything. See what everyone thinks.", one line of support, the primary "Make a tier list" button and a template search field, then the start of the Popular templates cover grid. Desktop: headline, support, actions and search on the left; on the right a large tier board (S, A, B, C rows) filled with real item pictures from the popular templates, as an illustration of the format.

FORM: Category standard (the canon card), chosen by the user over the rolled direction; seed: seed:1a535fafcb803846.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
