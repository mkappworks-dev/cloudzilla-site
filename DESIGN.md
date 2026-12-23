# Design

The site is a ruled sheet: one centred column bounded by hairline rails, cut into sections by full-width hairlines,
with cells that share borders instead of floating as cards. The real Cloudzilla UI carries the page; type and colour
stay quiet around it. Tokens live in `src/styles/landing.css` (site) and `src/styles/global.css` (Tailwind).

## Theme

- Light is the default; `<html data-theme="dark">` switches. The pre-paint script in `LandingLayout.astro` picks the
  saved choice (`localStorage['cz-site-theme']`) or the OS preference, and `[data-theme-toggle]` buttons flip it.
- Every colour is an HSL-channel token (`--cz-*`) used as `hsl(var(--x) / alpha)`. `--cz-border` is always used with an
  alpha (`.1` for rules, `.14–.3` for controls). Never hard-code black or white; use `--cz-shadow` for shadows.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--cz-bg` | `60 9% 98%` | `228 9% 6%` | page |
| `--cz-fg` | `228 8% 10%` | `0 0% 93%` | text, primary button |
| `--cz-card` / `--cz-card-raised` | white / `60 6% 96%` | `228 8% 9%` / `228 7% 12%` | frames / media cells |
| `--cz-muted-foreground` / `--cz-faint` | 34% / 42% L | 70% / 60% L | secondary text / captions (both pass 4.5:1) |
| `--cz-primary` | `152 72% 27%` | `150 58% 56%` | forge green: "added" states and code strings only |

No orange, red or amber accents and no saturated colour bands (owner's call); rose/amber exist only for code and error
semantics. Section contrast comes from `--cz-card-raised` cells, never from a colour field.

## Type

- Schibsted Grotesk Variable for everything; JetBrains Mono Variable only for code, commands and routes.
- Headings weight 650, tracking −0.028 to −0.032em, no trailing periods. Hero `clamp(2.3rem, 4.8vw, 4rem)`, section `.h2`
  `clamp(1.85rem, 3.4vw, 2.75rem)`, body 16px, lede ~1.1rem in `--cz-muted-foreground`.
- No eyebrows or kicker labels above headings, no uppercase tracked mono labels, no section numbers.

## Layout

- `.sheet` (max 1200px) carries the rails; `.pad` applies the side gutter `--cz-pad` (20–64px). Sections stack with a
  1px top rule; split rows (`.flow-row`, `.next`) use 5/7 columns and a shared vertical rule.
- Feature-row media sits on `--cz-sunken`, an inset 14px-radius panel on desktop (full-bleed when stacked) that is darker than the page in dark mode so the app's cards stay in front; the demo window has a 12px radius, 1px border and soft two-layer shadow.
- Home order follows a product-site rhythm: centred hero (headline, one-line subtitle, two CTAs, demo window), a 4×2 ruled product grid, the
  alternating feature rows, one install section (the `docker run` steps, with Compose, source builds and operations
  detail left to /docs), then one closing CTA panel on the same `--cz-sunken` ground as the feature-row media, with
  the standard buttons and a diagram (beside the text, or below it under 700px) of team to Cloudzilla to PostgreSQL
  inside "your network".
- Below 1000px the product grid goes to two columns; below 640px the rails drop, products stack to one column and
  the demo window opens on the dashboard.

## Components

- Buttons: `.btn-primary` (ink on paper, inverts in dark) and `.btn-secondary` (card with border). 44px tall; `.btn-sm` 36px.
- Logo: `Logo.astro`, four semicircles around a solid square, drawn in `currentColor` so it works on either
  theme; `public/favicon.svg` is the same mark and follows the OS theme.
- Product visuals are the app itself, never screenshots. `DemoWindow.astro` frames a full mock page (toured by a pointer, clickable once paused; it and /demo swap between
  two stacked frames so a page change never flashes a blank document)
  and `LiveFrame.astro` embeds one component via `?frag=` (a selector, `card:<selector>` or `text:<label>`). Both are
  same-origin iframes of `/demo/app/`; the script `sync-demo.mjs` injects makes them follow the site theme, report
  their height, and scale a too-wide component down instead of clipping it.
- Code: `.codewin` (landing) and `CodeBlock.astro` (docs) share the `.c-*` highlight classes and `[data-copy]` buttons,
  which say "Copy failed" when the clipboard refuses.
- The demo window's tabs follow the WAI-ARIA pattern (arrow keys).

## Motion

Three authored moments, each with a finished state when JS is off or motion is reduced:
- the hero demo window rises on load, then a drawn pointer walks one repository in about 50 seconds by clicking the
  app's own links: a file found by name, another opened from the file tree and its blame, an issue, the pull request
  that closes it (apply a suggestion, then merge), an Actions run with its live log, a package, releases and a
  leaked-secret alert. The pointer moves only to what it clicks, in one curve. On desktop the app renders at 1400px
  and is scaled to fit. Pages crossfade, scrolling is eased, and a caption under the window names each part. It loops
  while on screen; the row of parts under the window fills as the tour goes and jumps to the start of any of them
  (there is no scrubber: the pages are live, so there is no playhead to drag); a Pause tour button hands it back;
- each feature row's live frame plays a short story when scrolled to, and again when it comes back into view. A story
  uses the page's own states, wording and controls, and its frame never changes height:
  - review (2.5 s): the page's real Changes requested box stays up while the reply lands and the checks run again, then
    gives way to its Ready to merge box when the bot approves;
  - CI (3 s): run #144 replays sped up, each job queued, running and done with the page's icons, its clock counting to
    its real time, then Running becomes Succeeded;
  - packages (3 s): the tags stop at v0.4.0, v0.4.1 publishes in its own row, then the latest tag, title line, pull
    command and digest move to it and its pulls count up. The Publishing row is the one state the app does not have
    (owner's call);
  - sign-in (about 10 s): a drawn pointer visits the Users and Audit log tabs, fills in the SAML form, then saves and
    turns SAML on through the page's own confirmations. The only row with a pointer, since it is the only one a person
    does by hand; its frame is watched, not clicked (`link={false}`).

  Sign-in and CI render the app 704px wide, scaled to their column, so its header keeps one line; the other two read
  better at the column's own width. Stories are set per row with `LiveFrame`'s `play` and the `STORIES` map in `interactions.ts`;
- the closing diagram's network outline fades in and a packet travels into Cloudzilla, waits while its border loads,
  then commits to PostgreSQL with a brief green highlight, each time it scrolls into view.

Hover transitions are 150–200ms colour/border only.
Everything respects `prefers-reduced-motion`.
