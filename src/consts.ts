export const SITE = {
  name: 'Cloudzilla',
  tagline: 'Self-hosted Git hosting and code review',
  description: 'A self-hosted Git forge in one Go binary. Pull requests, code review, issues and boards on your own server; PostgreSQL is the only dependency.',
  version: 'v0.10.0',
  ogImage: '/og.png',
};

export const LINKS = {
  github: 'https://github.com/mkappworks-dev/cloudzilla-app',
  dockerPackage: 'https://github.com/mkappworks-dev/cloudzilla-app/pkgs/container/cloudzilla-app',
  docs: '/docs',
  changelog: '/changelog',
};

// Curated release notes for the changelog feed, mirroring the release-please
// history in changelog.md. Update per release as new versions ship.
export interface ChangelogGroup {
  kind: 'added' | 'improved' | 'fixed';
  items: string[]; // may contain inline <b> / <span class="mono"> markup
}
export interface ChangelogEntry {
  version: string;
  date: string;
  codename: string;
  /** Only the newest release carries one. */
  tag?: { label: string; tone: 'green' | 'gray' };
  groups: ChangelogGroup[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: 'v0.10.0',
    date: 'DEC 24, 2026',
    codename: 'Stacked pull requests, and a pull request page rebuilt around what needs doing next.',
    tag: { label: 'Latest', tone: 'green' },
    groups: [
      {
        kind: 'added',
        items: [
          '<b>Stacked pull requests</b>: a chain of pull requests that merges from the bottom up, restacked by the server after each merge.',
          '<b><span class="mono">cz stack</span></b>: create, submit, sync and view a Stack from your checkout.',
          '<b>Restack conflicts</b> can be resolved in the browser.',
          '<b>Overview and Conversation tabs</b> on every pull request, with multi-line comments, and reply and resolve on every comment.',
          '<b>Review from any tab</b>, choose which changes show, and find your way with a file panel and marks for new comments and changed files.',
        ],
      },
      {
        kind: 'improved',
        items: [
          'The merge box says what is next and links each blocker to its fix.',
          'Overview and the account tabs show what needs your action.',
          'Separate Branches and Tags tabs, repository lists in columns, and boxed sidebars.',
          'Organization and profile tabs share one header, with white cards and one meaning per button and badge.',
        ],
      },
    ],
  },
  {
    version: 'v0.9.0',
    date: 'DEC 22, 2026',
    codename: 'Large files and tighter control: Git LFS, an IP allowlist, directory group mapping, and a much deeper review flow.',
    groups: [
      {
        kind: 'added',
        items: [
          '<b>Git LFS server</b> over HTTPS and SSH. Imports and pull mirrors fetch LFS objects too.',
          '<b>Pull requests</b>: resolve merge conflicts in the browser, compare across forks, review threads, viewed files, a blocker summary on every tab, and expandable hunks.',
          '<b>CI log viewer</b>: whole-log search, line ranges, timestamps and a jump to the first failure.',
          '<b>Code</b>: branch context, history filters, a commit outline and patch, multi-file upload, per-file collapse, and a split view and file outline on commit diffs.',
          '<b>Dependencies</b>: advisory flags, registry links and the revision each scan read.',
          '<b>IP allowlist</b> for HTTP and SSH, managed at <span class="mono">/admin/access-policies</span> or with <span class="mono">cz-admin ip-allowlist</span>.',
          '<b>LDAP group mapping</b> with periodic role sync and a test connection; <b>SAML</b> IdP-initiated sign-in, NameID format and encrypted assertions.',
          '<b>Self-hosting</b>: <span class="mono">cz-admin migrate-storage</span> moves local storage to S3, plus retention for webhook deliveries and read notifications.',
          '<b>Organizations and people</b>: member roles and search, invite or create users, Follow, <span class="mono">@org/team</span> mentions, and notification routing.',
          'Issue close reasons and template config, discussion search, wiki history and search, a release index, asset download counts and a latest-release redirect.',
          'A <b>command palette</b> on <span class="mono">⌘K</span>, and phone and tablet layouts for forms, code, diffs and boards.',
        ],
      },
      {
        kind: 'improved',
        items: [
          'Clearer green and red diff rows in light mode.',
          'Directory last-commit lookups resolve in one history walk.',
          'Polish across lists, forms, settings, admin pages and the dark theme.',
        ],
      },
      {
        kind: 'fixed',
        items: [
          'SAML sign-in works cross-site, and replay and unsolicited-response holes are closed.',
          'Tokens limited to repositories or organizations stay inside them, including on Git and package routes.',
          'Draft releases are hidden from people without write access to the repository.',
          'Notifications for a repository you can no longer read are hidden from the inbox.',
        ],
      },
    ],
  },
  {
    version: 'v0.8.0',
    date: 'DEC 2, 2026',
    codename: 'Build and ship on your own server: CI, a package registry, secret scanning and signed commits.',
    groups: [
      {
        kind: 'added',
        items: [
          '<b>Built-in CI</b>: workflows in <span class="mono">.cloudzilla/workflows</span> using a subset of GitHub Actions syntax, run in containers on your own runners.',
          '<b>Package registry</b>: push and pull container images with Docker or podman, and upload generic files.',
          '<b>Secret scanning and push protection</b>: pushes that add a high-confidence secret are refused, and each repository gets an alert list.',
          '<b>Signed commits</b> are verified and badged for GPG and SSH keys; the server signs the commits it writes.',
          '<b>Pull requests from forks</b>.',
          '<b>Organization teams</b> with repository grants, org-wide webhooks, and organization rename.',
          '<b>Repository rename</b>: old paths redirect, including Git over HTTP and SSH after a rename.',
          '<b>Release assets</b>: attach, list, and download files.',
          'Preview web edits as a diff, recover from edit conflicts with a three-way merge, or commit to a new branch and open a pull request.',
          'Additional email addresses and a <b>data export</b> in settings.',
        ],
      },
      {
        kind: 'improved',
        items: [
          '<b>Superadmins</b> now act as normal users on repositories and organizations until they enter a time-boxed <b>admin mode</b>.',
          'Issue and pull request lists filter with <b>search qualifiers</b>, and the notifications inbox groups by thread.',
          'Phone-width and responsive fixes, better dark mode contrast, accessibility fixes, and the new Cloudzilla mark.',
          'The Go toolchain is bumped to 1.27.4.',
        ],
      },
      {
        kind: 'fixed',
        items: [
          'Typed content survives errors, and failed actions are reported instead of passing silently.',
          'Merged pull requests keep their commits and diff.',
          'Merge box actions require write access.',
          'A squatted signing key can no longer attribute commits to its squatter.',
        ],
      },
    ],
  },
  {
    version: 'v0.7.0',
    date: 'NOV 6, 2026',
    codename: 'A command line for your forge: the cz client, backups, quotas and a new inbox.',
    groups: [
      {
        kind: 'added',
        items: [
          '<b>The <span class="mono">cz</span> command-line client</b>: repos, issues, and pull requests from your terminal, with browser-approved device login. Download it from each release.',
          '<b>Backup and restore</b>: <span class="mono">cz-admin backup</span> writes the database, repositories, storage, and SSH host key to one archive; <span class="mono">cz-admin restore</span> rebuilds an empty instance from it.',
          '<b>Quotas</b>: cap each user\'s and organization\'s repository count and disk use. Off by default.',
          '<b>Require a pull request</b> on protected branches, so even a writer can\'t push or web-edit straight past it.',
          'A <b>GitHub-style notifications inbox</b> with per-thread subscriptions, and a redesigned <b>projects</b> list, board, and cards.',
          '<b>Search</b> gets live suggestions in the top bar, word-prefix matching, and a redesigned results page.',
          'Markdown <b>image attachments</b>, and a superadmin can add an organization owner.',
        ],
      },
      {
        kind: 'improved',
        items: [
          '<b>Breaking:</b> the operator binary <span class="mono">cloudzilla-cli</span> is now <span class="mono">cz-admin</span>. Update scripts and <span class="mono">docker compose exec</span> calls.',
          'SAML assertions are verified with goxmldsig; the Go toolchain and <span class="mono">x/net</span>, <span class="mono">x/crypto</span> are bumped, with vulnerability scanning in CI.',
        ],
      },
      {
        kind: 'fixed',
        items: [
          'Missing or invalid input now returns 404, 403, or 422 instead of 500; malformed branch-protection patterns and tag names are rejected.',
          'Project boards drop cross-repo cards and hide private issue titles; only writers can set labels and reviewers when opening a PR.',
          'Commits made in the browser now run push side effects; an empty Google sign-in state cookie is refused.',
        ],
      },
    ],
  },
  {
    version: 'v0.6.0',
    date: 'OCT 8, 2026',
    codename: 'Operate it for real: mirrors, admin tools, metrics and rate limits.',
    groups: [
      {
        kind: 'added',
        items: [
          '<b>Pull mirrors</b>: scheduled sync from another Git host, a read-only guard, and credentials sealed with <span class="mono">security.secret_key</span>.',
          '<b>Edit, rename, and delete files</b> straight from the code browser, plus a file tree that stays on blob pages.',
          '<b>Syntax highlighting</b> with per-user code themes, and a create-a-fork page with owner, name, and default-branch options.',
          '<b>Password reset</b> by email with a CLI fallback, a <span class="mono">reset-2fa</span> command for locked-out operators, and reset links issued from the admin user page.',
          '<b>Admin user management</b>: suspend accounts everywhere they sign in.',
          '<b>Avatar uploads</b> on local disk or any S3-compatible storage.',
          '<b>Close issues from closing keywords</b> in commits and pull requests.',
          '<b>Prometheus metrics</b> on a separate listener, plus <span class="mono">/healthz</span> and <span class="mono">/readyz</span> probes and a Docker <span class="mono">HEALTHCHECK</span>.',
          '<b>API rate limits</b> per user and per IP, configurable per resource.',
          'A <b>Checks</b> tab of commit statuses replaces the Actions mockup.',
        ],
      },
      {
        kind: 'fixed',
        items: [
          'Private repositories now answer pages, code search, and Git requests exactly like a missing repo.',
          'Webhooks refuse private addresses at dial time; SSH refuses a key already registered as a deploy key (and vice versa).',
          'Required status checks are evaluated against, and merge, the head commit that passed.',
          'Code browser: annotated tags, nested file-tree filter, escaped refs and paths, and branch switching for refs like <span class="mono">feature/x</span>.',
          'Settings forms show save errors instead of a stale success toast; the footer shows the real build version.',
        ],
      },
    ],
  },
  {
    version: 'v0.5.0',
    date: 'OCT 4, 2026',
    codename: 'Import, seed and faster pull requests, on PostgreSQL 18.',
    groups: [
      {
        kind: 'added',
        items: [
          '<b>Import a repository</b> from another Git host.',
          '<span class="mono">cloudzilla-cli seed</span> fills a dev instance with test data.',
          'Show/hide password toggle on sign-in and sign-up; admin pages linked from the user menu; command-palette items replace the home shortcuts panel.',
        ],
      },
      {
        kind: 'improved',
        items: [
          '<b>Breaking:</b> Docker Compose now runs <b>PostgreSQL 18</b>. Dump the database, remove the <span class="mono">postgres_data</span> volume, and restore. The upgrade notes in the docs walk through it.',
          'Pull requests diff from their merge base, skip the unused diff on the Conversation tab, and stop writing merged trees on page views.',
          'Pushes walk only the commits they add; embedded assets are cached and gzipped, and mermaid loads on demand.',
        ],
      },
      {
        kind: 'fixed',
        items: [
          'Web commits keep existing entries intact and cap path and upload sizes; <span class="mono">.git</span> paths are refused.',
          'Merged trees keep submodules and mode changes; tree entries sort in Git order.',
          'Toasts show after <span class="mono">HX-Redirect</span> and <span class="mono">HX-Refresh</span> responses; left-side PR line comments land on the right line.',
        ],
      },
    ],
  },
  {
    version: 'v0.4.0',
    date: 'OCT 1, 2026',
    codename: 'Security hardening for accounts, auth and Git pushes.',
    groups: [
      {
        kind: 'added',
        items: [
          '<b>Email verification</b> at sign-up, with Google sign-in linked to verified addresses and connect / disconnect from account settings.',
          '<b>Organizations own their repositories</b>; repository transfers must be accepted by the recipient.',
          'Deleted accounts hand their content to a ghost user; commit author email is private by default.',
          'New UI for gists, the dashboard, profiles, and organizations (overhaul phases 7–9).',
        ],
      },
      {
        kind: 'fixed',
        items: [
          'PAT and OAuth-app token scopes are enforced; TOTP is required on API, LDAP, SAML, and Google sign-in.',
          'Branch protection is enforced before receive-pack writes the ref; unreachable, missing, or stale pushes are refused.',
          'Thin packs and delete-only pushes are accepted over HTTP and SSH.',
          'Private issues and repositories no longer leak through search, notifications, pinned lists, or the API.',
        ],
      },
    ],
  },
  {
    version: 'v0.3.0',
    date: 'MAY 20, 2026',
    codename: 'UI overhaul: flagship pages, insights and a new design system.',
    groups: [
      {
        kind: 'added',
        items: [
          '<b>Full UI overhaul</b>: flagship repository, issue, and pull-request pages rebuilt, with PR sub-views, account navigation, and a redesigned milestone view.',
          '<b>Repository Insights</b>: commits, contributors, pulse, and a dependency graph.',
          '<b>Code browser &amp; project boards</b> redesigned, alongside refreshed tracker, Actions, and review-request views.',
          'Profile, organizations, wiki, releases, discussions, and settings pages polished.',
          'Publish step to promote <b>draft releases</b> to published.',
        ],
      },
      {
        kind: 'improved',
        items: [
          'New <b>design-system foundation</b>, with every page ported and the shared component library expanded.',
          'Hardened the GitHub Actions CI workflows.',
        ],
      },
    ],
  },
  {
    version: 'v0.2.0',
    date: 'MAY 12, 2026',
    codename: 'First public alpha: the core forge.',
    groups: [
      {
        kind: 'added',
        items: [
          '<b>Git hosting</b> over smart HTTP and SSH, in pure Go via <span class="mono">go-git</span>, with no <span class="mono">git</span> executable on the box.',
          '<b>Code browser</b>: tree, blob, blame, commit history, and syntax-highlighted diffs.',
          '<b>Pull requests</b>: fast-forward, three-way, and squash merges, draft PRs, and auto-merge.',
          '<b>Code review</b>: inline line comments, one-click suggestions, and <span class="mono">CODEOWNERS</span> auto-assign.',
          '<b>Issues</b>: labels, assignees, milestones, reactions, pinning, locking, templates, and private issues.',
          '<b>Organizations</b>: orgs, collaborators, three-tier permissions, and protected branches.',
          '<b>Authentication</b>: Google OAuth, TOTP 2FA, LDAP / SAML SSO, personal access tokens, and deploy keys.',
          '<b>Notifications</b>: in-app feed plus SMTP email digests, per-repo watch levels, and an activity feed.',
          '<b>Webhooks</b> with HMAC signing, retry / backoff, and redelivery.',
          'Full-text search, explore / trending, project boards, wikis, gists, profile READMEs, topics, stars, and forks.',
          'Single static binary, shipped as a <b>Docker image</b>; <b>PostgreSQL</b> is the only runtime dependency.',
        ],
      },
      {
        kind: 'improved',
        items: [
          'Migrated rendering to <b>templ</b> type-safe components across every page.',
          'Standardized on <b>PostgreSQL</b>: removed SQLite, consolidated migrations, and moved stores to sqlx.',
        ],
      },
      {
        kind: 'fixed',
        items: [
          'Implemented the full git pack protocol for HTTP and SSH transport.',
          'Hardened project-board data isolation and reaction ownership checks.',
          'CSRF tokens now included in hand-rolled <span class="mono">fetch()</span> calls, plus numerous security-review fixes across phases.',
        ],
      },
    ],
  },
];
