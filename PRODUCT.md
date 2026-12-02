# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: engineering leads and platform engineers at small teams and companies who want a GitHub-style forge running on
their own infrastructure, for data control and to stop paying per seat. They evaluate by reading the landing page, the
self-host guide, and the changelog, then try `docker compose up` on a spare VM. (Confirmed by the user, Nov 2026.)

Secondary: individual self-hosters and homelab operators.

## Product Purpose

Cloudzilla is a self-hosted Git forge: Git hosting over SSH and smart HTTP, pull requests and code review, issues,
milestones, project boards, discussions, wikis, releases, organizations and permissions, SSO, webhooks, search, mirrors,
backups and quotas. The site exists to get the right team to install it and to keep existing operators informed.

## Positioning

One static Go server binary plus PostgreSQL is the whole forge. No `git` executable on the box (pure Go via go-git), no
Redis, no separate search service (PostgreSQL tsvector), no SPA (server-rendered templ + HTMX). The familiar GitHub
workflow without the operational weight.

## Operating Context

Evaluated from a laptop, installed on a Linux VM or a Docker host. Operators use `docker compose`, `cz-admin` (migrate,
backup, restore, reset-2fa), the `cz` command-line client, Prometheus metrics, and `/healthz` / `/readyz` probes. Ports
8080 (HTTP) and 2222 (SSH) by default; configuration via `CZ_*` environment variables.

## Capabilities and Constraints

- Status: alpha. Latest tagged release v0.7.0 (Nov 6, 2026). Built-in CI (workflows, runs, runners), a package registry
  (OCI images and generic files), cross-repository pull requests, signed commits and secret scanning are on `main` but
  not in a tagged release; label them "next release" wherever they appear.
- PostgreSQL is required. Say "PostgreSQL is the only dependency", never "no dependencies".
- License: Business Source License 1.1; each release converts to Apache 2.0 four years after it ships. Say
  "source-available", never "open source".
- The app's own UI defaults to a light theme, with a dark theme toggle.
- Static UI mockups of every page live in the app repo under `mockups/`; `scripts/sync-demo.mjs` copies them to `/demo/app`.

## Brand Commitments

Name "Cloudzilla". Logo: the "cz" monogram tile (`src/components/Logo.astro`), chosen by the user in Nov 2026 to replace
the three-circle cloud, which read too close to Cloudflare. Runner-up: a "branch spine" mark.

Chosen direction (user, Nov 2026): the category standard, product-first, at the craft level of linear.app, zed.dev and
ghostty.org, with a ruled-sheet grid in the spirit of soloterm.com. Rejected: themed concepts (shipping crates, LED
panels, terminals), loud or condensed display type, orange/red/amber accents, saturated colour bands, blurry or cut-off screenshots (product visuals are live HTML). The real app UI carries the page. Every
page has a light/dark toggle.

## Evidence on Hand

104 static mock pages (embedded live on the site), a detailed changelog. No customer logos,
testimonials, benchmarks or resource-usage numbers exist; do not invent them.
