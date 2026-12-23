// The repository the demo's code pages browse: path -> [last commit message, when, contents, blame]. The app's mocks draw one
// file and one folder, so the rest is written here. `null` contents means the mock page already shows that file. Blame is
// [first line, commit message, when, author] for each run of lines; without it the last commit wrote the whole file.
const RELEASE = 'feat: add publish step to promote draft releases to published';
const DEPS = 'fix: update dependencies in go.mod and go.sum for compatibility and security';
const README = 'docs: refresh README with phase 15 features';
const CI = 'ci: set up release-please pipeline and branch protection scaffolding (#30)';

export const FILES = {
  '.github/workflows/ci.yml': [CI, '1 week ago', `name: CI
on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-go@v5
        with:
          go-version-file: go.mod
      - run: make lint
      - run: make test

  build:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: make build
`],
  '.github/workflows/release.yml': [CI, '1 week ago', `name: Release
on:
  push:
    tags: ["v*"]

jobs:
  release:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - uses: actions/checkout@v4
      - run: make build
      - run: make docker-build
`],
  'cmd/server/main.go': ['feat: add the cz remote client (#41)', '3 weeks ago', `package main

import (
	"log/slog"
	"net/http"
	"os"

	"github.com/mkappworks-dev/cloudzilla-app/internal/handler"
	"github.com/mkappworks-dev/cloudzilla-app/internal/router"
	"github.com/mkappworks-dev/cloudzilla-app/internal/service"
	"github.com/mkappworks-dev/cloudzilla-app/internal/store"
)

func main() {
	db, err := store.Open(os.Getenv("DATABASE_URL"))
	if err != nil {
		slog.Error("open database", "err", err)
		os.Exit(1)
	}
	defer db.Close()

	h := handler.New(service.New(db))
	slog.Info("listening", "addr", ":8080")
	if err := http.ListenAndServe(":8080", router.New(h)); err != nil {
		slog.Error("serve", "err", err)
		os.Exit(1)
	}
}
`],
  'docs/access-control.md': ['docs: list the three repository roles', '2 days ago', `# Access control

Who can read and write what. See [git-transport.md](git-transport.md) for the transport checks.

## Roles

- **Read**: clone, browse and comment.
- **Write**: push, merge and edit issues.
- **Admin**: settings, collaborators and webhooks.

\`\`\`
cz-admin users promote alice
\`\`\`
`],
  'docs/git-transport.md': [README, '2 days ago', `# Git transport

Clone over HTTP or SSH. Both are pure Go, so the server needs no git binary.

## HTTP

Sign in with your username and a personal access token.

\`\`\`
git clone https://cloudzilla.example/mkappworks/cloudzilla.git
\`\`\`

## SSH

Add a key in your account settings first.

\`\`\`
git clone ssh://git@cloudzilla.example:2222/mkappworks/cloudzilla.git
\`\`\`

Private repositories require authentication on both transports. Roles are in [access-control.md](access-control.md).
`],
  'internal/handler/repo_handler.go': [RELEASE, '2 hours ago', `package handler

import (
	"net/http"

	"github.com/mkappworks-dev/cloudzilla-app/internal/view/pages"
)

// PageRepo shows a repository's files and README.
func (h *Handlers) PageRepo(w http.ResponseWriter, r *http.Request) {
	repo := repoFrom(r.Context())
	if repo.IsEmpty {
		pages.EmptyRepo(repo).Render(r.Context(), w)
		return
	}
	tree, err := h.code.Tree(r.Context(), repo, "")
	if err != nil {
		h.renderError(w, r, err)
		return
	}
	pages.Repo(repo, tree).Render(r.Context(), w)
}
`],
  'internal/handler/code_handler.go': ['feat: open blame from the file page', '2 hours ago', `package handler

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/mkappworks-dev/cloudzilla-app/internal/view/pages"
)

// PageBlob shows one file at a branch, tag or commit.
func (h *Handlers) PageBlob(w http.ResponseWriter, r *http.Request) {
	repo := repoFrom(r.Context())
	file, err := h.code.File(r.Context(), repo, chi.URLParam(r, "*"))
	if err != nil {
		h.renderError(w, r, err)
		return
	}
	pages.Blob(repo, file).Render(r.Context(), w)
}

// PageBlame shows who last changed each line of a file.
func (h *Handlers) PageBlame(w http.ResponseWriter, r *http.Request) {
	repo := repoFrom(r.Context())
	lines, err := h.code.Blame(r.Context(), repo, chi.URLParam(r, "*"))
	if err != nil {
		h.renderError(w, r, err)
		return
	}
	pages.Blame(repo, lines).Render(r.Context(), w)
}
`, [
    [1, 'Add the chi router and health check', 'Apr 29, 2026', 'malith'],
    [6, 'feat: show files with syntax highlighting', 'May 2, 2026', 'daisy'],
    [14, 'Return 404 for an empty repository', 'May 12, 2026', 'daisy'],
    [18, 'feat: show files with syntax highlighting', 'May 2, 2026', 'daisy'],
    [21, 'feat: open blame from the file page', '2 hours ago', 'malith'],
  ]],
  'internal/router/router.go': [RELEASE, '2 hours ago', null],
  'internal/router/router_test.go': ['Return 404 for an empty repository', '7 months ago', `package router

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/mkappworks-dev/cloudzilla-app/internal/handler"
)

func TestUnknownRouteIsNotFound(t *testing.T) {
	srv := New(&handler.Handlers{})
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest("GET", "/a/b/c/d/e", nil))

	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want 404", rec.Code)
	}
}
`],
  'internal/service/code_service.go': ['feat: open blame from the file page', '2 hours ago', `package service

import (
	"context"

	"github.com/mkappworks-dev/cloudzilla-app/internal/model"
)

type CodeService struct {
	git GitReader
}

// File returns one file of the default branch.
func (s *CodeService) File(ctx context.Context, repo *model.Repository, path string) (*model.File, error) {
	return s.git.ReadFile(ctx, repo.DiskPath, repo.DefaultBranch, path)
}

// Blame returns each line of a file with the commit that last changed it.
func (s *CodeService) Blame(ctx context.Context, repo *model.Repository, path string) ([]model.BlameLine, error) {
	return s.git.Blame(ctx, repo.DiskPath, repo.DefaultBranch, path)
}
`],
  'internal/service/repo_service.go': ['feat(security): private-repo visibility + transport + UI polish (#29)', 'Apr 29, 2026', `package service

import (
	"context"

	"github.com/mkappworks-dev/cloudzilla-app/internal/model"
)

// Get returns a repository the caller may read. A private one they can't read looks like a missing one.
func (s *RepoService) Get(ctx context.Context, owner, name string) (*model.Repository, error) {
	repo, err := s.stores.Repos.GetByOwnerAndName(ctx, owner, name)
	if err != nil {
		return nil, err
	}
	if repo.IsPrivate && !s.canRead(ctx, repo) {
		return nil, ErrNotFound
	}
	return repo, nil
}
`],
  'internal/store/repo_store.go': ['feat(security): private-repo visibility + transport + UI polish (#29)', 'Apr 29, 2026', `package store

import (
	"context"

	"github.com/jmoiron/sqlx"
	"github.com/mkappworks-dev/cloudzilla-app/internal/model"
)

type RepoStore struct {
	db *sqlx.DB
}

func (s *RepoStore) GetByOwnerAndName(ctx context.Context, owner, name string) (*model.Repository, error) {
	var repo model.Repository
	err := s.db.GetContext(ctx, &repo,
		"SELECT * FROM repositories WHERE owner_name = $1 AND name = $2", owner, name)
	if err != nil {
		return nil, err
	}
	return &repo, nil
}
`],
  'internal/view/components/sparkline.templ': ['feat: add mini chart and sparkline components', '3 hours ago', `package components

templ Sparkline(points string, label string) {
	<svg viewBox="0 0 100 24" role="img" aria-label={ label }>
		<polyline points={ points } fill="none" stroke="currentColor"></polyline>
	</svg>
}
`],
  'internal/view/fragments/repo_subnav.templ': ['tech: split repo subnav into its own fragment', '5 months ago', `package fragments

templ RepoSubnav(tabs []Tab, active string) {
	<nav aria-label="Repository sections">
		for _, tab := range tabs {
			<a href={ tab.URL } aria-current?={ tab.Name == active }>{ tab.Name }</a>
		}
	</nav>
}
`],
  'internal/view/layout/base.templ': ['fix: keep the footer pinned on short pages', '3 weeks ago', `package layout

templ Base(title string) {
	<!DOCTYPE html>
	<html lang="en">
		<head>
			<title>{ title }</title>
			<link rel="stylesheet" href="/assets/main.css"/>
		</head>
		<body class="min-h-screen flex flex-col">
			{ children... }
		</body>
	</html>
}
`],
  'internal/view/pages/blame.templ': ['fix: dot-mark consecutive blame lines from one commit', 'May 5, 2026', `package pages

import "github.com/mkappworks-dev/cloudzilla-app/internal/model"

templ Blame(repo *model.Repository, lines []model.BlameLine) {
	<table>
		for _, line := range lines {
			<tr>
				<td>{ line.ShortSHA }</td>
				<td>{ line.Author }</td>
				<td>{ line.Text }</td>
			</tr>
		}
	</table>
}
`],
  'internal/view/pages/blob.templ': ['tech: port blob viewer to design system', '2 hours ago', `package pages

import "github.com/mkappworks-dev/cloudzilla-app/internal/model"

templ Blob(repo *model.Repository, file *model.File) {
	<h1>{ file.Path }</h1>
	<p>{ humanBytes(file.Size) }</p>
	@templ.Raw(file.HTML)
}
`],
  'internal/view/pages/commits.templ': ['feat: group commit history by day', 'Apr 29, 2026', `package pages

import "github.com/mkappworks-dev/cloudzilla-app/internal/model"

templ Commits(days []model.CommitDay) {
	for _, day := range days {
		<h2>{ day.Label }</h2>
		for _, commit := range day.Commits {
			<a href={ commit.URL }>{ commit.Subject }</a>
		}
	}
}
`],
  'internal/view/pages/contributors.templ': ['fix: dedupe contributors by author email', 'Apr 29, 2026', `package pages

import "github.com/mkappworks-dev/cloudzilla-app/internal/model"

templ Contributors(people []model.Contributor) {
	for _, person := range people {
		<li>{ person.Name } · { person.Commits } commits</li>
	}
}
`],
  'internal/view/pages/dependencies.templ': ['feat: scan manifests for the dependency graph', 'Apr 21, 2026', `package pages

import "github.com/mkappworks-dev/cloudzilla-app/internal/model"

templ Dependencies(manifests []model.Manifest) {
	for _, m := range manifests {
		<h2>{ m.Path }</h2>
		for _, dep := range m.Packages {
			<li>{ dep.Name } { dep.Version }</li>
		}
	}
}
`],
  'internal/view/pages/helpers.go': ['tech: move humanBytes next to the blob page', 'Apr 18, 2026', `package pages

import "fmt"

func humanBytes(n int64) string {
	if n < 1024 {
		return fmt.Sprintf("%d B", n)
	}
	if n < 1024*1024 {
		return fmt.Sprintf("%.1f KB", float64(n)/1024)
	}
	return fmt.Sprintf("%.1f MB", float64(n)/(1024*1024))
}
`],
  'internal/view/pages/repo.templ': [RELEASE, '2 hours ago', `package pages

import "github.com/mkappworks-dev/cloudzilla-app/internal/model"

templ Repo(repo *model.Repository, tree []model.TreeEntry) {
	<h1>{ repo.Name }</h1>
	@FileTable(tree)
	if repo.Readme != "" {
		<article class="prose">
			@templ.Raw(repo.Readme)
		</article>
	}
}
`],
  'internal/view/pages/tree.templ': ['tech: port blob viewer to design system', '2 hours ago', `package pages

import "github.com/mkappworks-dev/cloudzilla-app/internal/model"

templ Tree(repo *model.Repository, entries []model.TreeEntry) {
	for _, entry := range entries {
		<a href={ entry.URL }>{ entry.Name }</a>
		<time>{ entry.ChangedAt }</time>
	}
}
`],
  'tailwind/input.css': ['tech: move to Tailwind v4 (#38)', '4 weeks ago', `@import "tailwindcss" source(none);
@source "../internal/view/**/*.templ";

@theme inline {
  --color-border: hsl(var(--border));
  --color-input: hsl(var(--input));
  --color-ring: hsl(var(--ring));
}

/* Touch screens have no hover, so hover-only controls must show. */
@custom-variant touch (@media (hover: none));
`],
  '.gitignore': ['chore: ignore .worktrees/', '2 months ago', `# Go
/dist/
/tmp/
*.test
*.out

# Config
.env
*.local.yaml

# Worktrees
.worktrees/
`],
  'CLAUDE.md': ['docs: document the dev build tag', '4 days ago', `# Cloudzilla

A self-hosted Git forge in Go, Templ and HTMX.

## Commands

- \`make dev\` rebuilds, restarts and refreshes the browser on save.
- \`make test\` runs the unit tests.
- \`make test-integration\` also runs the tests that need a database.

## Layout

- \`internal/handler\` reads the request and picks a page.
- \`internal/service\` holds the rules.
- \`internal/store\` talks to PostgreSQL.
- \`internal/view\` holds the Templ pages.
`],
  Makefile: ['tech: add test-integration target', '3 weeks ago', `.PHONY: dev build test test-integration lint

dev: ## Rebuild, restart and refresh the browser on save
	air

build: ## Build the server
	go build -o bin/cloudzilla ./cmd/server

test: ## Run unit tests
	go test ./...

test-integration: ## Run all tests, with a database
	docker compose -f docker-compose.test.yml up -d
	go test -tags integration ./...

lint:
	golangci-lint run
`],
  'README.md': [README, '2 days ago', `# Cloudzilla

A self-hosted Git forge built in Go with Templ and HTMX. Issues, pull requests, code review, and CI integration, without the bloat.

## Quickstart

\`\`\`
git clone https://cloudzilla.dev/mkappworks/cloudzilla.git
cd cloudzilla
make setup-tailwind
make migrate
make dev
\`\`\`

Open \`http://localhost:8080\` and you'll land on the setup wizard.

## Architecture

- **Backend**: Go, chi router, sqlx, go-git, cobra CLI
- **Frontend**: Templ, HTMX for partial updates, Alpine.js, Tailwind CSS
- **DB**: PostgreSQL
`],
  'go.mod': [DEPS, '4 days ago', `module github.com/mkappworks-dev/cloudzilla-app

go 1.27

require (
	github.com/a-h/templ v0.3.1118
	github.com/alecthomas/chroma/v2 v2.27.0
	github.com/go-chi/chi/v5 v5.2.3
	github.com/jmoiron/sqlx v1.4.0
)
`],
  'go.sum': [DEPS, '4 days ago', `github.com/a-h/templ v0.3.1118 h1:sample0templ0checksum=
github.com/alecthomas/chroma/v2 v2.27.0 h1:sample0chroma0checksum=
github.com/go-chi/chi/v5 v5.2.3 h1:sample0chi0checksum=
github.com/jmoiron/sqlx v1.4.0 h1:sample0sqlx0checksum=
`],
};
