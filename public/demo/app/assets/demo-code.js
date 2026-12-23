window.CZ_FILES = {".github/workflows/ci.yml":["ci: set up release-please pipeline and branch protection scaffolding (#30)","1 week ago","name: CI\non:\n  push:\n    branches: [main]\n  pull_request:\n\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-go@v5\n        with:\n          go-version-file: go.mod\n      - run: make lint\n      - run: make test\n\n  build:\n    needs: test\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: make build\n"],".github/workflows/release.yml":["ci: set up release-please pipeline and branch protection scaffolding (#30)","1 week ago","name: Release\non:\n  push:\n    tags: [\"v*\"]\n\njobs:\n  release:\n    runs-on: ubuntu-latest\n    permissions:\n      contents: write\n    steps:\n      - uses: actions/checkout@v4\n      - run: make build\n      - run: make docker-build\n"],"cmd/server/main.go":["feat: add the cz remote client (#41)","3 weeks ago","package main\n\nimport (\n\t\"log/slog\"\n\t\"net/http\"\n\t\"os\"\n\n\t\"github.com/mkappworks-dev/cloudzilla-app/internal/handler\"\n\t\"github.com/mkappworks-dev/cloudzilla-app/internal/router\"\n\t\"github.com/mkappworks-dev/cloudzilla-app/internal/service\"\n\t\"github.com/mkappworks-dev/cloudzilla-app/internal/store\"\n)\n\nfunc main() {\n\tdb, err := store.Open(os.Getenv(\"DATABASE_URL\"))\n\tif err != nil {\n\t\tslog.Error(\"open database\", \"err\", err)\n\t\tos.Exit(1)\n\t}\n\tdefer db.Close()\n\n\th := handler.New(service.New(db))\n\tslog.Info(\"listening\", \"addr\", \":8080\")\n\tif err := http.ListenAndServe(\":8080\", router.New(h)); err != nil {\n\t\tslog.Error(\"serve\", \"err\", err)\n\t\tos.Exit(1)\n\t}\n}\n"],"docs/access-control.md":["docs: list the three repository roles","2 days ago","# Access control\n\nWho can read and write what. See [git-transport.md](git-transport.md) for the transport checks.\n\n## Roles\n\n- **Read**: clone, browse and comment.\n- **Write**: push, merge and edit issues.\n- **Admin**: settings, collaborators and webhooks.\n\n```\ncz-admin users promote alice\n```\n"],"docs/git-transport.md":["docs: refresh README with phase 15 features","2 days ago","# Git transport\n\nClone over HTTP or SSH. Both are pure Go, so the server needs no git binary.\n\n## HTTP\n\nSign in with your username and a personal access token.\n\n```\ngit clone https://cloudzilla.example/mkappworks/cloudzilla.git\n```\n\n## SSH\n\nAdd a key in your account settings first.\n\n```\ngit clone ssh://git@cloudzilla.example:2222/mkappworks/cloudzilla.git\n```\n\nPrivate repositories require authentication on both transports. Roles are in [access-control.md](access-control.md).\n"],"internal/handler/repo_handler.go":["feat: add publish step to promote draft releases to published","2 hours ago","package handler\n\nimport (\n\t\"net/http\"\n\n\t\"github.com/mkappworks-dev/cloudzilla-app/internal/view/pages\"\n)\n\n// PageRepo shows a repository's files and README.\nfunc (h *Handlers) PageRepo(w http.ResponseWriter, r *http.Request) {\n\trepo := repoFrom(r.Context())\n\tif repo.IsEmpty {\n\t\tpages.EmptyRepo(repo).Render(r.Context(), w)\n\t\treturn\n\t}\n\ttree, err := h.code.Tree(r.Context(), repo, \"\")\n\tif err != nil {\n\t\th.renderError(w, r, err)\n\t\treturn\n\t}\n\tpages.Repo(repo, tree).Render(r.Context(), w)\n}\n"],"internal/handler/code_handler.go":["feat: open blame from the file page","2 hours ago","package handler\n\nimport (\n\t\"net/http\"\n\n\t\"github.com/go-chi/chi/v5\"\n\t\"github.com/mkappworks-dev/cloudzilla-app/internal/view/pages\"\n)\n\n// PageBlob shows one file at a branch, tag or commit.\nfunc (h *Handlers) PageBlob(w http.ResponseWriter, r *http.Request) {\n\trepo := repoFrom(r.Context())\n\tfile, err := h.code.File(r.Context(), repo, chi.URLParam(r, \"*\"))\n\tif err != nil {\n\t\th.renderError(w, r, err)\n\t\treturn\n\t}\n\tpages.Blob(repo, file).Render(r.Context(), w)\n}\n\n// PageBlame shows who last changed each line of a file.\nfunc (h *Handlers) PageBlame(w http.ResponseWriter, r *http.Request) {\n\trepo := repoFrom(r.Context())\n\tlines, err := h.code.Blame(r.Context(), repo, chi.URLParam(r, \"*\"))\n\tif err != nil {\n\t\th.renderError(w, r, err)\n\t\treturn\n\t}\n\tpages.Blame(repo, lines).Render(r.Context(), w)\n}\n",[[1,"Add the chi router and health check","Apr 29, 2026","malith"],[6,"feat: show files with syntax highlighting","May 2, 2026","daisy"],[14,"Return 404 for an empty repository","May 12, 2026","daisy"],[18,"feat: show files with syntax highlighting","May 2, 2026","daisy"],[21,"feat: open blame from the file page","2 hours ago","malith"]]],"internal/router/router.go":["feat: add publish step to promote draft releases to published","2 hours ago",null],"internal/router/router_test.go":["Return 404 for an empty repository","7 months ago","package router\n\nimport (\n\t\"net/http\"\n\t\"net/http/httptest\"\n\t\"testing\"\n\n\t\"github.com/mkappworks-dev/cloudzilla-app/internal/handler\"\n)\n\nfunc TestUnknownRouteIsNotFound(t *testing.T) {\n\tsrv := New(&handler.Handlers{})\n\trec := httptest.NewRecorder()\n\tsrv.ServeHTTP(rec, httptest.NewRequest(\"GET\", \"/a/b/c/d/e\", nil))\n\n\tif rec.Code != http.StatusNotFound {\n\t\tt.Fatalf(\"status = %d, want 404\", rec.Code)\n\t}\n}\n"],"internal/service/code_service.go":["feat: open blame from the file page","2 hours ago","package service\n\nimport (\n\t\"context\"\n\n\t\"github.com/mkappworks-dev/cloudzilla-app/internal/model\"\n)\n\ntype CodeService struct {\n\tgit GitReader\n}\n\n// File returns one file of the default branch.\nfunc (s *CodeService) File(ctx context.Context, repo *model.Repository, path string) (*model.File, error) {\n\treturn s.git.ReadFile(ctx, repo.DiskPath, repo.DefaultBranch, path)\n}\n\n// Blame returns each line of a file with the commit that last changed it.\nfunc (s *CodeService) Blame(ctx context.Context, repo *model.Repository, path string) ([]model.BlameLine, error) {\n\treturn s.git.Blame(ctx, repo.DiskPath, repo.DefaultBranch, path)\n}\n"],"internal/service/repo_service.go":["feat(security): private-repo visibility + transport + UI polish (#29)","Apr 29, 2026","package service\n\nimport (\n\t\"context\"\n\n\t\"github.com/mkappworks-dev/cloudzilla-app/internal/model\"\n)\n\n// Get returns a repository the caller may read. A private one they can't read looks like a missing one.\nfunc (s *RepoService) Get(ctx context.Context, owner, name string) (*model.Repository, error) {\n\trepo, err := s.stores.Repos.GetByOwnerAndName(ctx, owner, name)\n\tif err != nil {\n\t\treturn nil, err\n\t}\n\tif repo.IsPrivate && !s.canRead(ctx, repo) {\n\t\treturn nil, ErrNotFound\n\t}\n\treturn repo, nil\n}\n"],"internal/store/repo_store.go":["feat(security): private-repo visibility + transport + UI polish (#29)","Apr 29, 2026","package store\n\nimport (\n\t\"context\"\n\n\t\"github.com/jmoiron/sqlx\"\n\t\"github.com/mkappworks-dev/cloudzilla-app/internal/model\"\n)\n\ntype RepoStore struct {\n\tdb *sqlx.DB\n}\n\nfunc (s *RepoStore) GetByOwnerAndName(ctx context.Context, owner, name string) (*model.Repository, error) {\n\tvar repo model.Repository\n\terr := s.db.GetContext(ctx, &repo,\n\t\t\"SELECT * FROM repositories WHERE owner_name = $1 AND name = $2\", owner, name)\n\tif err != nil {\n\t\treturn nil, err\n\t}\n\treturn &repo, nil\n}\n"],"internal/view/components/sparkline.templ":["feat: add mini chart and sparkline components","3 hours ago","package components\n\ntempl Sparkline(points string, label string) {\n\t<svg viewBox=\"0 0 100 24\" role=\"img\" aria-label={ label }>\n\t\t<polyline points={ points } fill=\"none\" stroke=\"currentColor\"></polyline>\n\t</svg>\n}\n"],"internal/view/fragments/repo_subnav.templ":["tech: split repo subnav into its own fragment","5 months ago","package fragments\n\ntempl RepoSubnav(tabs []Tab, active string) {\n\t<nav aria-label=\"Repository sections\">\n\t\tfor _, tab := range tabs {\n\t\t\t<a href={ tab.URL } aria-current?={ tab.Name == active }>{ tab.Name }</a>\n\t\t}\n\t</nav>\n}\n"],"internal/view/layout/base.templ":["fix: keep the footer pinned on short pages","3 weeks ago","package layout\n\ntempl Base(title string) {\n\t<!DOCTYPE html>\n\t<html lang=\"en\">\n\t\t<head>\n\t\t\t<title>{ title }</title>\n\t\t\t<link rel=\"stylesheet\" href=\"/assets/main.css\"/>\n\t\t</head>\n\t\t<body class=\"min-h-screen flex flex-col\">\n\t\t\t{ children... }\n\t\t</body>\n\t</html>\n}\n"],"internal/view/pages/blame.templ":["fix: dot-mark consecutive blame lines from one commit","May 5, 2026","package pages\n\nimport \"github.com/mkappworks-dev/cloudzilla-app/internal/model\"\n\ntempl Blame(repo *model.Repository, lines []model.BlameLine) {\n\t<table>\n\t\tfor _, line := range lines {\n\t\t\t<tr>\n\t\t\t\t<td>{ line.ShortSHA }</td>\n\t\t\t\t<td>{ line.Author }</td>\n\t\t\t\t<td>{ line.Text }</td>\n\t\t\t</tr>\n\t\t}\n\t</table>\n}\n"],"internal/view/pages/blob.templ":["tech: port blob viewer to design system","2 hours ago","package pages\n\nimport \"github.com/mkappworks-dev/cloudzilla-app/internal/model\"\n\ntempl Blob(repo *model.Repository, file *model.File) {\n\t<h1>{ file.Path }</h1>\n\t<p>{ humanBytes(file.Size) }</p>\n\t@templ.Raw(file.HTML)\n}\n"],"internal/view/pages/commits.templ":["feat: group commit history by day","Apr 29, 2026","package pages\n\nimport \"github.com/mkappworks-dev/cloudzilla-app/internal/model\"\n\ntempl Commits(days []model.CommitDay) {\n\tfor _, day := range days {\n\t\t<h2>{ day.Label }</h2>\n\t\tfor _, commit := range day.Commits {\n\t\t\t<a href={ commit.URL }>{ commit.Subject }</a>\n\t\t}\n\t}\n}\n"],"internal/view/pages/contributors.templ":["fix: dedupe contributors by author email","Apr 29, 2026","package pages\n\nimport \"github.com/mkappworks-dev/cloudzilla-app/internal/model\"\n\ntempl Contributors(people []model.Contributor) {\n\tfor _, person := range people {\n\t\t<li>{ person.Name } · { person.Commits } commits</li>\n\t}\n}\n"],"internal/view/pages/dependencies.templ":["feat: scan manifests for the dependency graph","Apr 21, 2026","package pages\n\nimport \"github.com/mkappworks-dev/cloudzilla-app/internal/model\"\n\ntempl Dependencies(manifests []model.Manifest) {\n\tfor _, m := range manifests {\n\t\t<h2>{ m.Path }</h2>\n\t\tfor _, dep := range m.Packages {\n\t\t\t<li>{ dep.Name } { dep.Version }</li>\n\t\t}\n\t}\n}\n"],"internal/view/pages/helpers.go":["tech: move humanBytes next to the blob page","Apr 18, 2026","package pages\n\nimport \"fmt\"\n\nfunc humanBytes(n int64) string {\n\tif n < 1024 {\n\t\treturn fmt.Sprintf(\"%d B\", n)\n\t}\n\tif n < 1024*1024 {\n\t\treturn fmt.Sprintf(\"%.1f KB\", float64(n)/1024)\n\t}\n\treturn fmt.Sprintf(\"%.1f MB\", float64(n)/(1024*1024))\n}\n"],"internal/view/pages/repo.templ":["feat: add publish step to promote draft releases to published","2 hours ago","package pages\n\nimport \"github.com/mkappworks-dev/cloudzilla-app/internal/model\"\n\ntempl Repo(repo *model.Repository, tree []model.TreeEntry) {\n\t<h1>{ repo.Name }</h1>\n\t@FileTable(tree)\n\tif repo.Readme != \"\" {\n\t\t<article class=\"prose\">\n\t\t\t@templ.Raw(repo.Readme)\n\t\t</article>\n\t}\n}\n"],"internal/view/pages/tree.templ":["tech: port blob viewer to design system","2 hours ago","package pages\n\nimport \"github.com/mkappworks-dev/cloudzilla-app/internal/model\"\n\ntempl Tree(repo *model.Repository, entries []model.TreeEntry) {\n\tfor _, entry := range entries {\n\t\t<a href={ entry.URL }>{ entry.Name }</a>\n\t\t<time>{ entry.ChangedAt }</time>\n\t}\n}\n"],"tailwind/input.css":["tech: move to Tailwind v4 (#38)","4 weeks ago","@import \"tailwindcss\" source(none);\n@source \"../internal/view/**/*.templ\";\n\n@theme inline {\n  --color-border: hsl(var(--border));\n  --color-input: hsl(var(--input));\n  --color-ring: hsl(var(--ring));\n}\n\n/* Touch screens have no hover, so hover-only controls must show. */\n@custom-variant touch (@media (hover: none));\n"],".gitignore":["chore: ignore .worktrees/","2 months ago","# Go\n/dist/\n/tmp/\n*.test\n*.out\n\n# Config\n.env\n*.local.yaml\n\n# Worktrees\n.worktrees/\n"],"CLAUDE.md":["docs: document the dev build tag","4 days ago","# Cloudzilla\n\nA self-hosted Git forge in Go, Templ and HTMX.\n\n## Commands\n\n- `make dev` rebuilds, restarts and refreshes the browser on save.\n- `make test` runs the unit tests.\n- `make test-integration` also runs the tests that need a database.\n\n## Layout\n\n- `internal/handler` reads the request and picks a page.\n- `internal/service` holds the rules.\n- `internal/store` talks to PostgreSQL.\n- `internal/view` holds the Templ pages.\n"],"Makefile":["tech: add test-integration target","3 weeks ago",".PHONY: dev build test test-integration lint\n\ndev: ## Rebuild, restart and refresh the browser on save\n\tair\n\nbuild: ## Build the server\n\tgo build -o bin/cloudzilla ./cmd/server\n\ntest: ## Run unit tests\n\tgo test ./...\n\ntest-integration: ## Run all tests, with a database\n\tdocker compose -f docker-compose.test.yml up -d\n\tgo test -tags integration ./...\n\nlint:\n\tgolangci-lint run\n"],"README.md":["docs: refresh README with phase 15 features","2 days ago","# Cloudzilla\n\nA self-hosted Git forge built in Go with Templ and HTMX. Issues, pull requests, code review, and CI integration, without the bloat.\n\n## Quickstart\n\n```\ngit clone https://cloudzilla.dev/mkappworks/cloudzilla.git\ncd cloudzilla\nmake setup-tailwind\nmake migrate\nmake dev\n```\n\nOpen `http://localhost:8080` and you'll land on the setup wizard.\n\n## Architecture\n\n- **Backend**: Go, chi router, sqlx, go-git, cobra CLI\n- **Frontend**: Templ, HTMX for partial updates, Alpine.js, Tailwind CSS\n- **DB**: PostgreSQL\n"],"go.mod":["fix: update dependencies in go.mod and go.sum for compatibility and security","4 days ago","module github.com/mkappworks-dev/cloudzilla-app\n\ngo 1.27\n\nrequire (\n\tgithub.com/a-h/templ v0.3.1118\n\tgithub.com/alecthomas/chroma/v2 v2.27.0\n\tgithub.com/go-chi/chi/v5 v5.2.3\n\tgithub.com/jmoiron/sqlx v1.4.0\n)\n"],"go.sum":["fix: update dependencies in go.mod and go.sum for compatibility and security","4 days ago","github.com/a-h/templ v0.3.1118 h1:sample0templ0checksum=\ngithub.com/alecthomas/chroma/v2 v2.27.0 h1:sample0chroma0checksum=\ngithub.com/go-chi/chi/v5 v5.2.3 h1:sample0chi0checksum=\ngithub.com/jmoiron/sqlx v1.4.0 h1:sample0sqlx0checksum=\n"]};
window.CZ_BRANCH = "daisy/oauth-scopes";
window.CZ_BRANCH_FILES = {"docs/api-reference.md":["docs: describe access token scopes","Nov 6, 2026","# API reference\n\nThe API is JSON over HTTP. Every path below starts with `/api/v1`.\n\n## Requests\n\nSend a JSON body with `Content-Type: application/json`. Times are in UTC.\n\n```\ncurl https://cloudzilla.example/api/v1/repos/mkappworks/cloudzilla\n```\n\n## Pagination\n\nLists return 30 items. Ask for another page with `page`, and for up to 100 items with `per_page`.\n\n```\ncurl \"https://cloudzilla.example/api/v1/repos?page=2&per_page=50\"\n```\n\n## Repositories\n\n| Method | Path | What it does |\n| ------ | ---- | ------------ |\n| `GET` | `/repos` | List the repositories you can read |\n| `POST` | `/repos` | Create a repository |\n| `GET` | `/repos/{owner}/{repo}` | Show one repository |\n| `PATCH` | `/repos/{owner}/{repo}` | Change its settings |\n| `DELETE` | `/repos/{owner}/{repo}` | Delete it |\n\nA private repository you can't read answers `404`.\n\n## Branches\n\n| Method | Path | What it does |\n| ------ | ---- | ------------ |\n| `GET` | `/repos/{owner}/{repo}/branches` | List the branches |\n| `GET` | `/repos/{owner}/{repo}/branches/{branch}` | Show one branch |\n\n## Issues\n\n| Method | Path | What it does |\n| ------ | ---- | ------------ |\n| `GET` | `/repos/{owner}/{repo}/issues` | List the issues |\n| `POST` | `/repos/{owner}/{repo}/issues` | Open an issue |\n| `GET` | `/repos/{owner}/{repo}/issues/{number}` | Show one issue |\n| `PATCH` | `/repos/{owner}/{repo}/issues/{number}` | Edit or close it |\n\nFilter the list with `state`, `label` and `assignee`.\n\n```\ncurl \"https://cloudzilla.example/api/v1/repos/mkappworks/cloudzilla/issues?state=open\"\n```\n\n## Pull requests\n\n| Method | Path | What it does |\n| ------ | ---- | ------------ |\n| `GET` | `/repos/{owner}/{repo}/pulls` | List the pull requests |\n| `POST` | `/repos/{owner}/{repo}/pulls` | Open a pull request |\n| `GET` | `/repos/{owner}/{repo}/pulls/{number}` | Show one pull request |\n| `POST` | `/repos/{owner}/{repo}/pulls/{number}/merge` | Merge it |\n\nA merge that a branch rule blocks answers `409` with the reason.\n\n## Comments\n\n| Method | Path | What it does |\n| ------ | ---- | ------------ |\n| `GET` | `/repos/{owner}/{repo}/issues/{number}/comments` | List the comments |\n| `POST` | `/repos/{owner}/{repo}/issues/{number}/comments` | Add a comment |\n\nComments work the same on issues and pull requests.\n\n## Releases\n\n| Method | Path | What it does |\n| ------ | ---- | ------------ |\n| `GET` | `/repos/{owner}/{repo}/releases` | List the releases |\n| `POST` | `/repos/{owner}/{repo}/releases` | Create a release |\n\nDrafts are listed only for people who can write to the repository.\n\n## Users\n\n| Method | Path | What it does |\n| ------ | ---- | ------------ |\n| `GET` | `/user` | Show the signed-in user |\n| `GET` | `/users/{name}` | Show a public profile |\n\n## Rate limits\n\nA token can make 5,000 requests an hour. Past that, requests answer `429` until the hour is over.\n\n## Health\n\n`GET /healthz` answers `200` when the server and its database are up.\n\n## Versions\n\nNew fields can appear at any time. A change that breaks clients gets a new version prefix.\n\n## Webhooks\n\n`GET /repos/{owner}/{repo}/hooks` lists them. Each one can be tested from the repository's settings.\n\n## Time zones\n\nTimes go out in UTC, such as `2026-11-07T09:30:00Z`.\nTimes you send can carry any offset.\n\n## Conditional requests\n\nAnswers carry an `ETag`. Send it back in `If-None-Match`, and an unchanged answer is `304` with no body.\n\n## Access tokens\n\nPersonal access tokens authenticate API requests with a bearer header.\n\n### Scopes\n\nA token carries a set of scopes. A request outside the token's scopes is rejected with `403`.\n\n| Scope        | Grants                          |\n| ------------ | ------------------------------- |\n| `repo:read`  | Read repositories and metadata  |\n| `repo:write` | Push, open and merge pull requests |\n\nTokens created before scopes existed are migrated to `scopes=*`.\n\n## Errors\n\nErrors are JSON with a `message` that says what went wrong.\n\n```\n{ \"message\": \"missing scope\" }\n```\n"],"internal/db/migrations/0042_access_token_scopes.sql":["feat: store scopes for access tokens","Nov 6, 2026","CREATE TABLE access_token_scopes (\n    id              BIGSERIAL PRIMARY KEY,\n    access_token_id BIGINT NOT NULL REFERENCES access_tokens (id) ON DELETE CASCADE,\n    scope           TEXT   NOT NULL,\n    UNIQUE (access_token_id, scope)\n);\n\nINSERT INTO access_token_scopes (access_token_id, scope)\nSELECT id, '*' FROM access_tokens;\n\nCREATE INDEX idx_access_token_scopes_token ON access_token_scopes (access_token_id);\n"],"internal/middleware/auth.go":["feat: check scopes on every token request","Nov 6, 2026","package middleware\n\nimport (\n\t\"context\"\n\t\"net/http\"\n\t\"slices\"\n\t\"strings\"\n\n\t\"github.com/mkappworks-dev/cloudzilla-app/internal/model\"\n)\n\ntype contextKey string\n\nconst tokenKey contextKey = \"access_token\"\n\n// TokenFinder looks up a token by the value sent with a request.\ntype TokenFinder interface {\n\tFindByValue(ctx context.Context, value string) (*model.AccessToken, error)\n}\n\n// Authenticate reads the bearer token, if there is one, and keeps it on the request.\nfunc Authenticate(tokens TokenFinder) func(http.Handler) http.Handler {\n\treturn func(next http.Handler) http.Handler {\n\t\treturn http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {\n\t\t\tvalue := bearer(r)\n\t\t\tif value == \"\" {\n\t\t\t\tnext.ServeHTTP(w, r)\n\t\t\t\treturn\n\t\t\t}\n\t\t\ttoken, err := tokens.FindByValue(r.Context(), value)\n\t\t\tif err != nil {\n\t\t\t\thttp.Error(w, \"invalid token\", http.StatusUnauthorized)\n\t\t\t\treturn\n\t\t\t}\n\t\t\tnext.ServeHTTP(w, r.WithContext(withToken(r.Context(), token)))\n\t\t})\n\t}\n}\n\nfunc withToken(ctx context.Context, token *model.AccessToken) context.Context {\n\treturn context.WithValue(ctx, tokenKey, token)\n}\n\nfunc bearer(r *http.Request) string {\n\tvalue, ok := strings.CutPrefix(r.Header.Get(\"Authorization\"), \"Bearer \")\n\tif !ok {\n\t\treturn \"\"\n\t}\n\treturn strings.TrimSpace(value)\n}\n\n// SignedIn reports whether the request carries a valid token.\nfunc SignedIn(r *http.Request) bool {\n\treturn TokenFromContext(r.Context()) != nil\n}\n\n// SignOut drops the token, for handlers that end a session.\nfunc SignOut(ctx context.Context) context.Context {\n\treturn withToken(ctx, nil)\n}\n\n// RequireToken rejects requests that carry no token.\nfunc RequireToken(next http.Handler) http.Handler {\n\treturn http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {\n\t\tif !SignedIn(r) {\n\t\t\tw.Header().Set(\"WWW-Authenticate\", \"Bearer\")\n\t\t\thttp.Error(w, \"sign in first\", http.StatusUnauthorized)\n\t\t\treturn\n\t\t}\n\n\t\tnext.ServeHTTP(w, r)\n\t})\n}\n\n// RequireScope rejects requests whose token lacks the scope.\nfunc RequireScope(scope string) func(http.Handler) http.Handler {\n\treturn func(next http.Handler) http.Handler {\n\t\treturn http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {\n\t\t\ttoken := TokenFromContext(r.Context())\n\t\t\tif !slices.Contains(token.Scopes, scope) && !slices.Contains(token.Scopes, \"*\") {\n\t\t\t\thttp.Error(w, \"missing scope\", http.StatusForbidden)\n\t\t\t\treturn\n\t\t\t}\n\t\t\tnext.ServeHTTP(w, r)\n\t\t})\n\t}\n}\n\nfunc TokenFromContext(ctx context.Context) *model.AccessToken {\n\ttoken, _ := ctx.Value(tokenKey).(*model.AccessToken)\n\treturn token\n}\n\n// UserID returns the owner of the request's token, or 0 when nobody is signed in.\nfunc UserID(ctx context.Context) int64 {\n\ttoken := TokenFromContext(ctx)\n\tif token == nil {\n\t\treturn 0\n\t}\n\treturn token.UserID\n}\n\n// NoStore keeps answers to signed-in requests out of shared caches.\nfunc NoStore(next http.Handler) http.Handler {\n\treturn http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {\n\t\tif SignedIn(r) {\n\t\t\tw.Header().Set(\"Cache-Control\", \"no-store\")\n\t\t}\n\t\tnext.ServeHTTP(w, r)\n\t})\n}\n\n// Label names the caller in the request log.\nfunc Label(ctx context.Context) string {\n\ttoken := TokenFromContext(ctx)\n\tif token == nil {\n\t\treturn \"anonymous\"\n\t}\n\tif token.Name == \"\" {\n\t\treturn \"unnamed token\"\n\t}\n\treturn token.Name\n}\n\n// Scopes lists what the request may do, for the settings page.\nfunc Scopes(ctx context.Context) []string {\n\tif token := TokenFromContext(ctx); token != nil {\n\t\treturn token.Scopes\n\t}\n\treturn nil\n}\n\n// redacted returns a copy of a token that is safe to log.\nfunc redacted(token *model.AccessToken) model.AccessToken {\n\tif token == nil {\n\t\treturn model.AccessToken{}\n\t}\n\tt := *token\n\tt.Hash = \"\"\n\treturn t\n}\n"],"internal/store/token_store.go":["feat: store scopes for access tokens","Nov 6, 2026","package store\n\nimport (\n\t\"context\"\n\n\t\"github.com/jmoiron/sqlx\"\n\t\"github.com/mkappworks-dev/cloudzilla-app/internal/model\"\n)\n\ntype TokenStore struct {\n\tdb *sqlx.DB\n}\n\n// FindByHash returns the token with its scopes.\nfunc (s *TokenStore) FindByHash(ctx context.Context, hash string) (*model.AccessToken, error) {\n\tvar t model.AccessToken\n\tif err := s.db.GetContext(ctx, &t, \"SELECT * FROM access_tokens WHERE hash = $1\", hash); err != nil {\n\t\treturn nil, err\n\t}\n\terr := s.db.SelectContext(ctx, &t.Scopes,\n\t\t\"SELECT scope FROM access_token_scopes WHERE access_token_id = $1\", t.ID)\n\tif err != nil {\n\t\treturn nil, err\n\t}\n\treturn &t, nil\n}\n\nfunc (s *TokenStore) Delete(ctx context.Context, id int64) error {\n\t_, err := s.db.ExecContext(ctx, \"DELETE FROM access_tokens WHERE id = $1\", id)\n\treturn err\n}\n\nfunc (s *TokenStore) Rename(ctx context.Context, id int64, name string) error {\n\t_, err := s.db.ExecContext(ctx, \"UPDATE access_tokens SET name = $1 WHERE id = $2\", name, id)\n\treturn err\n}\n\n// Create saves a token and its scopes.\nfunc (s *TokenStore) Create(ctx context.Context, t *model.AccessToken) error {\n\terr := s.db.QueryRowContext(ctx, `INSERT INTO access_tokens (user_id, name, hash)\n\t\tVALUES ($1, $2, $3) RETURNING id`, t.UserID, t.Name, t.Hash).Scan(&t.ID)\n\tif err != nil {\n\t\treturn err\n\t}\n\tfor _, scope := range t.Scopes {\n\t\tif _, err := s.db.ExecContext(ctx, `INSERT INTO access_token_scopes (access_token_id, scope)\n\t\t\tVALUES ($1, $2)`, t.ID, scope); err != nil {\n\t\t\treturn err\n\t\t}\n\t}\n\treturn nil\n}\n"]};
// Makes the demo's code pages browsable. The mocks link every file to one blob.html and every folder to one tree.html;
// here those links carry `?path=`, and the page draws that path from window.CZ_FILES (scripts/demo-files.mjs).
// Runs before the mocks' own scripts, so the file tree, the finder and the editor bind to what is drawn here.
(function () {
  var asks = new URLSearchParams(location.search), ref = asks.get('ref') === window.CZ_BRANCH ? window.CZ_BRANCH : null;
  var FILES = ref ? Object.assign({}, window.CZ_FILES, window.CZ_BRANCH_FILES) : window.CZ_FILES, PATHS = Object.keys(FILES);
  if (ref) PATHS.sort();
  var MOCK_FILE = 'internal/router/router.go', MOCK_DIR = 'internal/view/pages';
  var page = location.pathname.split('/').pop().replace(/\.html$/, '');
  var asked = asks.get('path');
  var path = asked || (page === 'tree' ? MOCK_DIR : page === 'repo' ? '' : MOCK_FILE);
  var main = document.querySelector('main') || document.body;
  var $ = function (sel, el) { return (el || document).querySelector(sel); };

  function href(to, p) {
    var at = ref ? '&ref=' + ref : '';
    if (to === 'tree') return 'tree.html?path=' + p + at;
    if (p === MOCK_FILE && !ref) return to + '.html';
    return to + '.html?path=' + p + at + (to === 'blob' && /\.md$/.test(p) ? '&state=markdown' : '');
  }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // The entries directly inside a folder, folders first.
  function entries(dir) {
    var dirs = [], files = [], base = dir ? dir + '/' : '';
    PATHS.forEach(function (p) {
      if (p.indexOf(base) !== 0) return;
      var name = p.slice(base.length).split('/')[0], full = base + name;
      if (full === p) files.push({ name: name, path: p, info: FILES[p] });
      else if (!dirs.some(function (d) { return d.name === name; })) dirs.push({ name: name, path: full, dir: true, info: FILES[p] });
    });
    return dirs.concat(files);
  }

  var KEYWORDS = /^(package|import|func|return|if|else|for|range|var|const|type|struct|interface|defer|nil|templ|module|go|require|name|on|jobs|steps|uses|run|with|needs|permissions|CREATE|TABLE|INDEX|ON|INSERT|INTO|SELECT|FROM|NOT|NULL|PRIMARY|KEY|REFERENCES|DELETE|CASCADE|UNIQUE)$/;
  var TOKENS = /(\/\/.*|\/\*.*?\*\/)|("(?:[^"\\]|\\.)*")|([A-Za-z_][\w-]*)(?=(\()?)/g;
  function paint(line, file) {
    if (/\.(md|sum)$/.test(file)) return esc(line);
    if (/(\.gitignore|Makefile|\.yml)$/.test(file) && /^\s*#/.test(line)) return '<span class="hl-c1">' + esc(line) + '</span>';
    if (/(\.gitignore|Makefile|\.css)$/.test(file)) {
      return esc(line).replace(/^([\w-]+:)/, '<span class="hl-nf">$1</span>').replace(/^(\s*)(@[\w-]+)/, '$1<span class="hl-k">$2</span>')
        .replace(/(\/\*.*?\*\/| ## .*$)/, '<span class="hl-c1">$1</span>').replace(/(&quot;.*?&quot;)/g, '<span class="hl-s">$1</span>');
    }
    var out = '', at = 0, m;
    TOKENS.lastIndex = 0;
    while ((m = TOKENS.exec(line))) {
      var kind = m[1] ? 'c1' : m[2] ? 's' : KEYWORDS.test(m[3]) && line[m.index - 1] !== '.' ? 'k' : m[4] ? 'nf' : '';
      out += esc(line.slice(at, m.index)) + (kind ? '<span class="hl-' + kind + '">' + esc(m[0]) + '</span>' : esc(m[0]));
      at = m.index + m[0].length;
    }
    return out + esc(line.slice(at));
  }
  function markdown(src, dir) {
    var inline = function (s) {
      return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (_, text, to) { return '<a href="' + esc(href('blob', dir + to)) + '">' + text + '</a>'; });
    };
    return src.trim().split(/\n\n+/).map(function (b) {
      var h = b.match(/^(#+) (.*)$/);
      if (h) return '<h' + h[1].length + '>' + inline(h[2]) + '</h' + h[1].length + '>';
      if (b.indexOf('```') === 0) return '<pre><code>' + esc(b.replace(/^```\n|\n```$/g, '')) + '</code></pre>';
      if (b.indexOf('- ') === 0) return '<ul>' + b.split('\n').map(function (l) { return '<li>' + inline(l.slice(2)) + '</li>'; }).join('') + '</ul>';
      if (b[0] === '|') return '<table>' + b.split('\n').filter(function (_, i) { return i !== 1; }).map(function (l, i) {
        return '<tr>' + l.split('|').slice(1, -1).map(function (c) { return (i ? '<td>' : '<th>') + inline(c.trim()) + (i ? '</td>' : '</th>'); }).join('') + '</tr>';
      }).join('') + '</table>';
      return '<p>' + inline(b) + '</p>';
    }).join('');
  }

  // As in the app (static/file_tree.js), session cookies keep the open folders and a hidden panel from page to page.
  function cookie(name) { var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; }
  function keep(name, value) { document.cookie = name + '=' + encodeURIComponent(value) + '; path=/demo/app; SameSite=Lax'; }
  function openDirs() { try { return JSON.parse(cookie('cz_tree_open') || '[]'); } catch (e) { return []; } }
  function without(dir) { return openDirs().filter(function (d) { return d !== dir && d.indexOf(dir + '/') !== 0; }); }
  function isOpen(dir) { return path === dir || path.indexOf(dir + '/') === 0 || openDirs().indexOf(dir) >= 0; }
  function setOpen(li, open) {
    $(':scope > ol', li).hidden = !open;
    li.setAttribute('aria-expanded', String(open));
    $('[data-tree-toggle] svg', li).classList.toggle('rotate-90', open);
  }
  function rememberSidebar() {
    var tree = $('[data-file-tree]');
    if (!tree) return;
    var dirs = tree.querySelectorAll('[data-tree-dir]');
    var save = function () {
      var open = openDirs();
      dirs.forEach(function (li) { if (li.getAttribute('aria-expanded') === 'true' && open.indexOf(li.dataset.path) < 0) open.push(li.dataset.path); });
      keep('cz_tree_open', JSON.stringify(open));
    };
    save();
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tree-toggle], [data-tree-expand], [data-tree-collapse], [data-tree-hide], [data-tree-show]');
      if (!b) return;
      var li = b.closest('[data-tree-dir]');
      if (b.matches('[data-tree-collapse]')) keep('cz_tree_open', '[]');
      else if (li && li.getAttribute('aria-expanded') !== 'true') keep('cz_tree_open', JSON.stringify(without(li.dataset.path)));
      else if (li || b.matches('[data-tree-expand]')) save();
      // On phones the hide button only folds the panel away for this page.
      else if (b.matches('[data-tree-show]') || innerWidth >= 768) keep('cz_tree_hidden', b.matches('[data-tree-hide]') ? '1' : '0');
    });
    if (cookie('cz_tree_hidden') === '1') document.addEventListener('DOMContentLoaded', function () { $('[data-tree-hide]', tree).click(); });
  }

  function drawCrumbs() {
    var h1 = $('h1', main), links = h1.querySelectorAll('a'), sep = h1.querySelector('span'), n = 0;
    while (links[n] && links[n].getAttribute('href') !== 'repo.html') n++;
    var plain = links[n], last = links[links.length - 1], keep = [];
    links.forEach(function (a, i) { if (i <= n) { if (i) keep.push(sep.cloneNode(true)); keep.push(a); } });
    var parts = path.split('/');
    parts.forEach(function (name, i) {
      var end = i === parts.length - 1, a = (end ? last : plain).cloneNode(true), full = parts.slice(0, i + 1).join('/');
      a.textContent = name;
      a.setAttribute('href', href(end && page !== 'tree' ? 'blob' : 'tree', full));
      keep.push(sep.cloneNode(true), a);
    });
    h1.replaceChildren.apply(h1, keep);
  }

  function drawSidebar() {
    var root = $('[data-file-tree] ol[role=tree]');
    if (!root) return;
    var dirLi = $('[data-tree-dir]', root), fileLi = $('li[data-name="Makefile"]', root), on = $('a[aria-current]', root);
    var onClass = on && on.className;
    function build(dir, depth) {
      return entries(dir).map(function (e) {
        var li = (e.dir ? dirLi : fileLi).cloneNode(true), a = $('a', li);
        li.dataset.name = e.name;
        $('span.truncate', li).textContent = e.name;
        a.setAttribute('href', href(e.dir ? 'tree' : 'blob', e.path));
        (e.dir ? li.firstElementChild : a).style.paddingLeft = 8 + depth * 12 + 'px';
        if (e.dir) {
          var kids = $('ol', li);
          li.dataset.path = e.path;
          kids.replaceChildren.apply(kids, build(e.path, depth + 1));
          setOpen(li, isOpen(e.path));
        } else if (e.path === path && onClass) {
          a.className = onClass;
          a.setAttribute('aria-current', 'page');
        }
        return li;
      });
    }
    root.replaceChildren.apply(root, build('', 0));
  }

  // The mock's own folder page, opened from the screen list, keeps its content; only its links and open folders change.
  function wireFolder() {
    document.querySelectorAll('[data-file-tree] li[data-name]').forEach(function (li) {
      var names = [], dir = li.hasAttribute('data-tree-dir');
      for (var el = li; el; el = el.parentElement.closest('li[data-name]')) names.unshift(el.dataset.name);
      var full = names.join('/');
      $('a', li).setAttribute('href', href(dir ? 'tree' : 'blob', full));
      if (dir) { li.dataset.path = full; setOpen(li, li.getAttribute('aria-expanded') === 'true' || isOpen(full)); }
    });
    document.querySelectorAll('[data-tree-listing] tbody a').forEach(function (a) {
      var dir = a.getAttribute('href') === 'tree.html';
      a.setAttribute('href', href(dir ? 'tree' : 'blob', (dir ? 'internal/view/' : MOCK_DIR + '/') + a.textContent.trim()));
    });
  }

  function drawFolder() {
    var body = $('[data-tree-listing] tbody'), rows = body.querySelectorAll('tr');
    var find = function (to) { return Array.prototype.find.call(rows, function (r) { return $('a[href="' + to + '"]', r); }); };
    var dirRow = find('tree.html'), fileRow = find('blob.html');
    function list(items) {
      body.replaceChildren.apply(body, items.map(function (e) {
        var row = (e.dir ? dirRow : fileRow).cloneNode(true), a = $('a', row);
        a.textContent = e.name;
        a.setAttribute('href', href(e.dir ? 'tree' : 'blob', e.path));
        $('td:last-child span', row).textContent = e.info[0];
        $('time', row).textContent = e.info[1];
        return row;
      }));
    }
    if (asked) list(entries(path));
    main.querySelectorAll('a[href*="?dir="]').forEach(function (a) { a.setAttribute('href', a.getAttribute('href').replace(MOCK_DIR, path)); });
    var finder = $('#file-finder'), first = Array.prototype.slice.call(rows);
    if (!asked) wireFolder();
    finder.addEventListener('input', function () {
      var q = finder.value.toLowerCase();
      if (!q && !asked) body.replaceChildren.apply(body, first);
      else list(q ? PATHS.filter(function (p) { return p.toLowerCase().indexOf(q) >= 0; }).map(function (p) { return { name: p, path: p, info: FILES[p] }; }) : entries(path));
    });
  }

  function drawFinder() {
    var box = $('[data-finder-results]'), row = $('[data-path]', box);
    main.querySelectorAll('table a[href="tree.html"], table a[href="blob.html"]').forEach(function (a) {
      a.setAttribute('href', href(a.getAttribute('href').replace('.html', ''), a.textContent.trim()));
    });
    box.querySelectorAll('[data-path]').forEach(function (a) { a.remove(); });
    box.prepend.apply(box, PATHS.map(function (p) {
      var a = row.cloneNode(true);
      a.dataset.path = p.toLowerCase();
      a.setAttribute('href', href('blob', p));
      $('.truncate', a).textContent = p;
      return a;
    }));
  }

  // Everything on a file's page that names the file: headings, captions, the delete dialog, placeholders.
  function rename() {
    var name = path.split('/').pop(), walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT), n;
    while ((n = walker.nextNode())) if (n.data.indexOf(MOCK_FILE) >= 0) n.data = n.data.split(MOCK_FILE).join(path);
    main.querySelectorAll('[placeholder], [value], [aria-label]').forEach(function (el) {
      ['placeholder', 'value', 'aria-label'].forEach(function (k) {
        var v = el.getAttribute(k);
        if (v && v.indexOf(MOCK_FILE) >= 0) el.setAttribute(k, v.split(MOCK_FILE).join(path));
      });
    });
    document.title = document.title.split(MOCK_FILE).join(path).replace('router.go', name);
    ['blame', 'raw', 'edit_file', 'blob'].forEach(function (to) {
      main.querySelectorAll('a[href="' + to + '.html"]').forEach(function (a) { if (!a.dataset.ref) a.setAttribute('href', href(to, path)); });
    });
  }

  function drawFile(file) {
    var author = ref && window.CZ_BRANCH_FILES[path] ? 'daisy' : 'malith';
    var text = file[2], lines = text.replace(/\n$/, '').split('\n'), first, next;
    if (page === 'raw') { $('pre').textContent = text; return; }
    if (page === 'edit_file') {
      var editor = $('.cz-editor');
      first = editor.firstElementChild;
      editor.replaceChildren.apply(editor, lines.map(function (l, i) {
        var row = first.cloneNode(true);
        row.firstElementChild.textContent = i + 1;
        row.lastElementChild.textContent = l;
        return row;
      }));
      $('#ef-content').value = text;
      // Those states replay a conflict in router.go.
      main.querySelectorAll('[data-mock-only]').forEach(function (el) { el.hidden = true; });
      return;
    }
    var body = $('#L1').closest('tbody'), rows = body.querySelectorAll('tr');
    var shaOf = function (message) {
      return Array.prototype.reduce.call(message, function (h, c) { return (h * 31 + c.charCodeAt(0)) >>> 0; }, 7).toString(16).padStart(8, '0').slice(0, 7);
    };
    var fill = function (row, l, i) {
      var a = $('a[href^="#L"]', row), holder = row.id ? row : a;
      holder.id = 'L' + (i + 1);
      a.setAttribute('href', '#L' + (i + 1));
      a.textContent = i + 1;
      row.lastElementChild.innerHTML = paint(l, path) || ' ';
      return row;
    };
    if (page === 'blame') {
      next = rows[2];
      var runs = file[3] || [[1, file[0], file[1], author]], people = {}, out = [];
      var credit = function (row, run) {
        row = row.cloneNode(true);
        row.querySelectorAll('a[href="commit.html"]').forEach(function (a) {
          a.textContent = a.classList.contains('font-mono') ? shaOf(run[1]) : run[1];
          if (a.title) a.title = run[1];
        });
        var who = $('a[href="profile.html"]', row), time = $('time', row);
        who.textContent = run[3];
        who.title = run[3] + '@users.noreply.localhost';
        time.textContent = run[2];
        // The mock's script would rewrite it from its own date.
        time.removeAttribute('data-local-time');
        time.removeAttribute('title');
        return row;
      };
      lines.forEach(function (l, i) {
        var run = runs.find(function (r) { return r[0] === i + 1; });
        if (run) { people[run[3]] = true; out.push(credit(rows[0], run)); }
        out.push(fill(run ? credit(rows[1], run) : next.cloneNode(true), l, i));
      });
      body.replaceChildren.apply(body, out);
      var authors = Object.keys(people).length;
      var count = document.createTreeWalker(main, NodeFilter.SHOW_TEXT), t;
      while ((t = count.nextNode())) if (/27 lines · 2 contributors/.test(t.data)) t.data = lines.length + ' lines · ' + authors + (authors === 1 ? ' contributor' : ' contributors');
      return;
    }
    body.replaceChildren.apply(body, lines.map(function (l, i) { return fill(rows[0].cloneNode(true), l, i); }));
    $('[data-meta]').textContent = lines.length + ' lines · ' + new Blob([text]).size + ' B';
    var commit = main.querySelectorAll('section a[href="commit.html"]');
    commit[0].textContent = file[0];
    commit[1].textContent = shaOf(file[0]);
    if (author === 'daisy') commit[0].previousElementSibling.textContent = author;
    $('time', commit[0].parentElement).textContent = file[1];
    if (/\.md$/.test(path)) {
      $('[data-md-preview]').innerHTML = markdown(text, path.replace(/[^/]*$/, ''));
      // The mock's ?state=markdown script names its own sample file.
      document.addEventListener('DOMContentLoaded', function () { $('#blob-heading').textContent = path; });
    }
  }

  function nameBranch() {
    var menu = $('[data-dropdown-panel] [data-ref="main"]', main), walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT), n;
    while ((n = walker.nextNode())) if (n.data.trim() === 'main' && !n.parentElement.closest('[data-ref]')) n.data = n.data.replace('main', ref);
    if (!menu) return;
    menu.closest('[data-dropdown]').querySelector('[data-dropdown-btn]').setAttribute('aria-label', 'Switch branch or tag, current: ' + ref);
    var here = menu.cloneNode(true), rest = $('[data-ref]:not([aria-current])', menu.parentElement).cloneNode(true);
    here.dataset.ref = ref;
    $('.truncate', here).textContent = ref;
    here.lastElementChild.remove();
    here.setAttribute('href', location.pathname.split('/').pop() + location.search);
    rest.dataset.ref = 'main';
    $('.truncate', rest).textContent = 'main';
    rest.append(menu.lastElementChild);
    menu.replaceWith(rest, here);
  }

  if (page === 'pr_files') {
    ref = window.CZ_BRANCH;
    main.querySelectorAll('.diff-file-header a[href="blob.html"]').forEach(function (a) { a.setAttribute('href', href('blob', $('bdi', a.parentElement).textContent.trim())); });
    return;
  }
  if (ref) nameBranch();
  if (page === 'repo') return drawFinder();
  if (page === 'tree') { drawCrumbs(); if (asked) drawSidebar(); drawFolder(); rememberSidebar(); document.title = document.title.replace(MOCK_DIR, path); return; }
  drawSidebar();
  rememberSidebar();
  if (path === MOCK_FILE) { if (page === 'blob' || page === 'blame') drawCrumbs(); if (ref) rename(); return; }
  if (page === 'blob' || page === 'blame') drawCrumbs();
  rename();
  drawFile(FILES[path] || ['Not in this demo', '', 'The demo has no contents for this file.\n']);
})();
