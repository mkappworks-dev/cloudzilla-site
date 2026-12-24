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
  1px top rule; split rows (`.next`) use 5/7 columns and a shared vertical rule.
- Demo windows are full width, with a 12px radius, 1px border and soft two-layer shadow.
- Home order follows a product-site rhythm: centred hero (headline, one-line subtitle, two CTAs, demo window), stacked
  pull requests in a full-width demo window with three parts, everything else in a second one with three group tabs, one
  install section (the
  `docker run` steps, with Compose, source builds and operations detail left to /docs), then one closing CTA panel on
  the same `--cz-sunken` ground as the demos, with the standard buttons and a diagram (beside the text, or below it
  under 700px) of team to Cloudzilla to PostgreSQL inside "your network".
- Under each window a row of parts (title, one line of text, a progress line) shows where the tour is and jumps to any
  part. The feature window's groups share one grid cell, so changing group never moves the page below. These windows are
  a little shorter than the hero's, so window and parts fit a laptop screen together.
- Nothing is pinned and nothing follows the scroll: that was tried and got tiresome. Below 640px the parts are a list
  that opens only the current one, the pause button is an icon, and the rails drop.

## Components

- Buttons: `.btn-primary` (ink on paper, inverts in dark) and `.btn-secondary` (card with border). 44px tall; `.btn-sm` 36px.
- Logo: `Logo.astro`, four semicircles around a solid square, drawn in `currentColor` so it works on either
  theme; `public/favicon.svg` is the same mark and follows the OS theme.
- Product visuals are the app itself, never screenshots. `DemoWindow.astro` frames a full mock page (toured by a pointer, clickable once paused; it and /demo swap between
  two stacked frames so a page change never flashes a blank document).
  Windows are same-origin iframes of `/demo/app/`; the script `sync-demo.mjs` injects makes them follow the site theme.
- Code: `.codewin` (landing) and `CodeBlock.astro` (docs) share the `.c-*` highlight classes and `[data-copy]` buttons,
  which say "Copy failed" when the clipboard refuses.
- The demo window's tabs follow the WAI-ARIA pattern (arrow keys).

## Motion

Three authored moments, each with a finished state when JS is off or motion is reduced:
- the hero demo window rises on load, then a drawn pointer looks around in about 40 seconds by clicking the
  app's own links: it goes through the tabs of the Overview page, opens a repository, finds a file,
  moves between files in the tree, reads one's blame, then an issue, the pull request that closes it, a CI run with its live log, and a
  release with its notes and files. It fills in no forms and merges nothing, because the two windows
  below it do; keep the three from playing the same thing. The pointer moves in one curve. On desktop the app renders at 1400px
  and is scaled to fit. Pages crossfade, scrolling is eased, and a caption under the window names each part. It loops
  while on screen; the row of parts under the window fills as the tour goes and jumps to the start of any of them
  (there is no scrubber: the pages are live, so there is no playhead to drag). All three windows only play, like a
  video: the iframe is inert, so a Pause button holds the picture and nothing in it can be clicked. `/demo` is where people click around;
- the stack and feature windows run on the same engine (`wireTour`, with every step listed in `src/scripts/tours.ts`).
  The pointer uses the app: it picks from menus, types into forms, confirms dialogs and submits. The stack tour (about
  60 s) opens a pull request on another, answers and resolves a comment in the Conversation tab, gets it approved, sees a check fail, reads
  the log, commits the fix, sees the checks pass, merges it with the one below, then merges the restacked one. The feature tour (about 200 s) runs 15 features, five to a tab, and
  creates things the way the app does: from the list, through the form, to the new page. The milestone is then set on an
  issue and a pull request, and the project card is filled in, linked and dragged to another column. It ends
  on a finished import, listed with the other mirrors, before it starts again. No result is held for more
  than two seconds, because a still pointer reads as a stalled demo. Anything a tour creates shows only what it typed,
  with no comments, reactions or downloads; replies then arrive one at a time and the pointer answers them (`fresh` and
  `arrive` in `tours.ts`, staged by `src/scripts/stage.ts`). The app's page stays at its top, with its header in sight: it
  scrolls only as far as the next target needs, and goes back up as soon as the one after shows from there. Tours never take the keyboard focus,
  scroll the page or write to the clipboard, the demo pages have no password fields (the browser would offer to save
  what the tour typed; `sync-demo.mjs` swaps them for masked text), and only a window that is at least half on screen plays;
- the closing diagram's network outline fades in and a packet travels into Cloudzilla, waits while its border loads,
  then commits to PostgreSQL with a brief green highlight, each time it scrolls into view.

Hover transitions are 150–200ms colour/border only.
Everything respects `prefers-reduced-motion`: tours don't play, and the parts open their pages.
