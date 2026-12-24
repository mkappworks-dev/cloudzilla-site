# cloudzilla-site

The marketing and documentation site for [Cloudzilla](https://github.com/mkappworks-dev/cloudzilla-app) — a minimal, self-hosted Git forge. Single binary, no external runtime dependencies.

Built with [Astro](https://astro.build) 7 and [Tailwind CSS](https://tailwindcss.com) 4, shipped as a fully static site to [cloudzilla.dev](https://cloudzilla.dev).

## What's here

- **Landing page** (`/`) — a live demo window, three highlight rows, operations, feature index, demo teaser, and install. Light and dark themes.
- **Demo** (`/demo`) — an index of the app's static UI mockups, served from `public/demo/app/`.
- **Docs** (`/docs`) — a standalone single-page self-host guide (install, configuration, Git access, backups, upgrading).
- **Changelog** (`/changelog`) — rendered from [`src/changelog.md`](src/changelog.md).
- **Status pages** — `403`, `404`, `500`, `loading`, and `maintenance` variants intended to be served by the app.

## Prerequisites

- [Bun](https://bun.sh) (this project uses Bun as its package manager)
- Node.js 22.12 or newer (required by Astro 7)

## Getting started

```sh
bun install      # install dependencies
bun run dev      # start the dev server at http://localhost:4321
```

## Scripts

| Command           | Description                                 |
| ----------------- | ------------------------------------------- |
| `bun run dev`     | Start the local dev server with hot reload. |
| `bun run build`   | Build the static site to `./dist`.          |
| `bun run preview` | Preview the production build locally.       |
| `bun run sync-demo` | Copy the app's mockups into `/demo` (see below). |

## Project structure

```text
src/
├── pages/        # Routes — index, docs, changelog, and status pages
├── layouts/      # Shared page shells (LandingLayout)
├── components/   # Landing and docs UI components
├── scripts/      # Client-side islands (interactions, carousel, docs search)
├── styles/       # Global tokens + landing/docs/status CSS
├── consts.ts     # Site metadata, links, and changelog data
└── changelog.md  # Source for the /changelog page
public/           # Static assets (favicon, OG image, demo mockups)
```

Editing site copy, links, or the version badge? Most of it lives in [`src/consts.ts`](src/consts.ts).

## The demo

`/demo/app/` holds the app's own static mockups (`cloudzilla-app/mockups`), compiled with the app's Tailwind build.
Refresh it after the mockups change, with the app checked out next to this repo (or its path as the argument):

```sh
bun run sync-demo                 # reads ../cloudzilla-app
node scripts/sync-demo.mjs ~/src/cloudzilla-app
```

The mockups' `code-nav.js` browses the code pages with placeholder contents. The sync hooks it so
`scripts/demo-code.js` fills them with the sample files in `scripts/demo-files.mjs`; run the sync after editing either.

It also writes `src/data/demo.json`, the screen index `/demo` renders. The landing page embeds the same
pages live (`DemoWindow.astro`, toured by the steps in `src/scripts/tours.ts`), so there are no product screenshots to keep up to date.

## Notes

- The docs live in the bespoke single-page guide at [`src/pages/docs.astro`](src/pages/docs.astro). Starlight was trialed early on and then retired in favor of this standalone guide.
- Keep the deployment commands in the docs and quickstart in sync with the app's real defaults (ports `8080`/`2222`, `CZ_*` config keys, and the `cz-admin migrate` step).

## License

This site's source is licensed under the [MIT License](LICENSE). The Cloudzilla application itself is licensed separately under BSL 1.1.
