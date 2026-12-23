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

// Files the sample pull request (#341) changes, at the line numbers its diff shows. They exist only on its branch.
export const BRANCH = 'daisy/oauth-scopes';
export const BRANCH_FILES = {
  'docs/api-reference.md': ['docs: describe access token scopes', 'Nov 6, 2026', `# API reference

The API is JSON over HTTP. Every path below starts with \`/api/v1\`.

## Requests

Send a JSON body with \`Content-Type: application/json\`. Times are in UTC.

\`\`\`
curl https://cloudzilla.example/api/v1/repos/mkappworks/cloudzilla
\`\`\`

## Pagination

Lists return 30 items. Ask for another page with \`page\`, and for up to 100 items with \`per_page\`.

\`\`\`
curl "https://cloudzilla.example/api/v1/repos?page=2&per_page=50"
\`\`\`

## Repositories

| Method | Path | What it does |
| ------ | ---- | ------------ |
| \`GET\` | \`/repos\` | List the repositories you can read |
| \`POST\` | \`/repos\` | Create a repository |
| \`GET\` | \`/repos/{owner}/{repo}\` | Show one repository |
| \`PATCH\` | \`/repos/{owner}/{repo}\` | Change its settings |
| \`DELETE\` | \`/repos/{owner}/{repo}\` | Delete it |

A private repository you can't read answers \`404\`.

## Branches

| Method | Path | What it does |
| ------ | ---- | ------------ |
| \`GET\` | \`/repos/{owner}/{repo}/branches\` | List the branches |
| \`GET\` | \`/repos/{owner}/{repo}/branches/{branch}\` | Show one branch |

## Issues

| Method | Path | What it does |
| ------ | ---- | ------------ |
| \`GET\` | \`/repos/{owner}/{repo}/issues\` | List the issues |
| \`POST\` | \`/repos/{owner}/{repo}/issues\` | Open an issue |
| \`GET\` | \`/repos/{owner}/{repo}/issues/{number}\` | Show one issue |
| \`PATCH\` | \`/repos/{owner}/{repo}/issues/{number}\` | Edit or close it |

Filter the list with \`state\`, \`label\` and \`assignee\`.

\`\`\`
curl "https://cloudzilla.example/api/v1/repos/mkappworks/cloudzilla/issues?state=open"
\`\`\`

## Pull requests

| Method | Path | What it does |
| ------ | ---- | ------------ |
| \`GET\` | \`/repos/{owner}/{repo}/pulls\` | List the pull requests |
| \`POST\` | \`/repos/{owner}/{repo}/pulls\` | Open a pull request |
| \`GET\` | \`/repos/{owner}/{repo}/pulls/{number}\` | Show one pull request |
| \`POST\` | \`/repos/{owner}/{repo}/pulls/{number}/merge\` | Merge it |

A merge that a branch rule blocks answers \`409\` with the reason.

## Comments

| Method | Path | What it does |
| ------ | ---- | ------------ |
| \`GET\` | \`/repos/{owner}/{repo}/issues/{number}/comments\` | List the comments |
| \`POST\` | \`/repos/{owner}/{repo}/issues/{number}/comments\` | Add a comment |

Comments work the same on issues and pull requests.

## Releases

| Method | Path | What it does |
| ------ | ---- | ------------ |
| \`GET\` | \`/repos/{owner}/{repo}/releases\` | List the releases |
| \`POST\` | \`/repos/{owner}/{repo}/releases\` | Create a release |

Drafts are listed only for people who can write to the repository.

## Users

| Method | Path | What it does |
| ------ | ---- | ------------ |
| \`GET\` | \`/user\` | Show the signed-in user |
| \`GET\` | \`/users/{name}\` | Show a public profile |

## Rate limits

A token can make 5,000 requests an hour. Past that, requests answer \`429\` until the hour is over.

## Health

\`GET /healthz\` answers \`200\` when the server and its database are up.

## Versions

New fields can appear at any time. A change that breaks clients gets a new version prefix.

## Webhooks

\`GET /repos/{owner}/{repo}/hooks\` lists them. Each one can be tested from the repository's settings.

## Time zones

Times go out in UTC, such as \`2026-11-07T09:30:00Z\`.
Times you send can carry any offset.

## Conditional requests

Answers carry an \`ETag\`. Send it back in \`If-None-Match\`, and an unchanged answer is \`304\` with no body.

## Access tokens

Personal access tokens authenticate API requests with a bearer header.

### Scopes

A token carries a set of scopes. A request outside the token's scopes is rejected with \`403\`.

| Scope        | Grants                          |
| ------------ | ------------------------------- |
| \`repo:read\`  | Read repositories and metadata  |
| \`repo:write\` | Push, open and merge pull requests |

Tokens created before scopes existed are migrated to \`scopes=*\`.

## Errors

Errors are JSON with a \`message\` that says what went wrong.

\`\`\`
{ "message": "missing scope" }
\`\`\`
`],
  'internal/db/migrations/0042_access_token_scopes.sql': ['feat: store scopes for access tokens', 'Nov 6, 2026', `CREATE TABLE access_token_scopes (
    id              BIGSERIAL PRIMARY KEY,
    access_token_id BIGINT NOT NULL REFERENCES access_tokens (id) ON DELETE CASCADE,
    scope           TEXT   NOT NULL,
    UNIQUE (access_token_id, scope)
);

INSERT INTO access_token_scopes (access_token_id, scope)
SELECT id, '*' FROM access_tokens;

CREATE INDEX idx_access_token_scopes_token ON access_token_scopes (access_token_id);
`],
  'internal/middleware/auth.go': ['feat: check scopes on every token request', 'Nov 6, 2026', `package middleware

import (
	"context"
	"net/http"
	"slices"
	"strings"

	"github.com/mkappworks-dev/cloudzilla-app/internal/model"
)

type contextKey string

const tokenKey contextKey = "access_token"

// TokenFinder looks up a token by the value sent with a request.
type TokenFinder interface {
	FindByValue(ctx context.Context, value string) (*model.AccessToken, error)
}

// Authenticate reads the bearer token, if there is one, and keeps it on the request.
func Authenticate(tokens TokenFinder) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			value := bearer(r)
			if value == "" {
				next.ServeHTTP(w, r)
				return
			}
			token, err := tokens.FindByValue(r.Context(), value)
			if err != nil {
				http.Error(w, "invalid token", http.StatusUnauthorized)
				return
			}
			next.ServeHTTP(w, r.WithContext(withToken(r.Context(), token)))
		})
	}
}

func withToken(ctx context.Context, token *model.AccessToken) context.Context {
	return context.WithValue(ctx, tokenKey, token)
}

func bearer(r *http.Request) string {
	value, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !ok {
		return ""
	}
	return strings.TrimSpace(value)
}

// SignedIn reports whether the request carries a valid token.
func SignedIn(r *http.Request) bool {
	return TokenFromContext(r.Context()) != nil
}

// SignOut drops the token, for handlers that end a session.
func SignOut(ctx context.Context) context.Context {
	return withToken(ctx, nil)
}

// RequireToken rejects requests that carry no token.
func RequireToken(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !SignedIn(r) {
			w.Header().Set("WWW-Authenticate", "Bearer")
			http.Error(w, "sign in first", http.StatusUnauthorized)
			return
		}

		next.ServeHTTP(w, r)
	})
}

// RequireScope rejects requests whose token lacks the scope.
func RequireScope(scope string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			token := TokenFromContext(r.Context())
			if !slices.Contains(token.Scopes, scope) && !slices.Contains(token.Scopes, "*") {
				http.Error(w, "missing scope", http.StatusForbidden)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func TokenFromContext(ctx context.Context) *model.AccessToken {
	token, _ := ctx.Value(tokenKey).(*model.AccessToken)
	return token
}

// UserID returns the owner of the request's token, or 0 when nobody is signed in.
func UserID(ctx context.Context) int64 {
	token := TokenFromContext(ctx)
	if token == nil {
		return 0
	}
	return token.UserID
}

// NoStore keeps answers to signed-in requests out of shared caches.
func NoStore(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if SignedIn(r) {
			w.Header().Set("Cache-Control", "no-store")
		}
		next.ServeHTTP(w, r)
	})
}

// Label names the caller in the request log.
func Label(ctx context.Context) string {
	token := TokenFromContext(ctx)
	if token == nil {
		return "anonymous"
	}
	if token.Name == "" {
		return "unnamed token"
	}
	return token.Name
}

// Scopes lists what the request may do, for the settings page.
func Scopes(ctx context.Context) []string {
	if token := TokenFromContext(ctx); token != nil {
		return token.Scopes
	}
	return nil
}

// redacted returns a copy of a token that is safe to log.
func redacted(token *model.AccessToken) model.AccessToken {
	if token == nil {
		return model.AccessToken{}
	}
	t := *token
	t.Hash = ""
	return t
}
`],
  'internal/store/token_store.go': ['feat: store scopes for access tokens', 'Nov 6, 2026', `package store

import (
	"context"

	"github.com/jmoiron/sqlx"
	"github.com/mkappworks-dev/cloudzilla-app/internal/model"
)

type TokenStore struct {
	db *sqlx.DB
}

// FindByHash returns the token with its scopes.
func (s *TokenStore) FindByHash(ctx context.Context, hash string) (*model.AccessToken, error) {
	var t model.AccessToken
	if err := s.db.GetContext(ctx, &t, "SELECT * FROM access_tokens WHERE hash = $1", hash); err != nil {
		return nil, err
	}
	err := s.db.SelectContext(ctx, &t.Scopes,
		"SELECT scope FROM access_token_scopes WHERE access_token_id = $1", t.ID)
	if err != nil {
		return nil, err
	}
	return &t, nil
}

func (s *TokenStore) Delete(ctx context.Context, id int64) error {
	_, err := s.db.ExecContext(ctx, "DELETE FROM access_tokens WHERE id = $1", id)
	return err
}

func (s *TokenStore) Rename(ctx context.Context, id int64, name string) error {
	_, err := s.db.ExecContext(ctx, "UPDATE access_tokens SET name = $1 WHERE id = $2", name, id)
	return err
}

// Create saves a token and its scopes.
func (s *TokenStore) Create(ctx context.Context, t *model.AccessToken) error {
	err := s.db.QueryRowContext(ctx, \`INSERT INTO access_tokens (user_id, name, hash)
		VALUES ($1, $2, $3) RETURNING id\`, t.UserID, t.Name, t.Hash).Scan(&t.ID)
	if err != nil {
		return err
	}
	for _, scope := range t.Scopes {
		if _, err := s.db.ExecContext(ctx, \`INSERT INTO access_token_scopes (access_token_id, scope)
			VALUES ($1, $2)\`, t.ID, scope); err != nil {
			return err
		}
	}
	return nil
}
`],
};
