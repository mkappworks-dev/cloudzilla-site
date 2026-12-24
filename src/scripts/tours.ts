// What each live window on the home page plays. The engine is wireTour in interactions.ts.
// `press` clicks, `type` fills a field, and `point` only moves the pointer onto something worth reading. `view` scrolls
// it into sight and leaves the pointer where it is. `set` clicks a control whose result the mock reads from the URL
// hash, so it is written there without adding history entries. `ms` is how long the result stays on screen; keep it
// under two seconds, because a still pointer reads as a stalled demo. A press on something already open is skipped,
// and `again` presses it to close it. `after` types into the middle of
// a field that already has text. `arrive` brings in a reply that stage.ts holds back, as if someone else just sent it.
// `until` waits for something the page brings up by itself, then points at it. `enter` presses Enter after typing, `drag` drops a card on the place `to` names, and a `phone` act is left out at the
// app's full width. Prefer targets that show without scrolling, so the page's header stays in sight.
export type TourAct = { view: string; ms: number } | { point: string; ms: number; phone?: true } | { press: string; ms: number; phone?: true; again?: true } | { type: string; text: string; after?: string; enter?: true; ms: number } | { until: string; ms: number } | { drag: string; to: string; ms: number } | { arrive: string; ms: number } | { set: string; hash: string; ms: number };
// A step opens through the element on the page before it that `link` finds, by default the link to `page`. A page with
// nothing leading to it fades in on its own. `fresh` marks a page the tour has just created: it shows what was typed on
// the page before and nothing else, so a form must fill in everything its page then shows.
export interface TourStep { page: string; part: string; link?: string; fresh?: true; acts: TourAct[] }

// The hero only looks around: no forms sent, nothing merged. The two windows below it show the features in use, so
// anything added here should be something they don't play.
export const HERO_PARTS: Record<string, string> = {
  Overview: 'Start with what needs you today',
  Code: 'Browse the files, and see who changed each line',
  Issues: 'Track bugs and plans as issues',
  'Pull requests': 'Follow an issue to the pull request that closes it',
  Actions: 'Run CI with live logs',
  Releases: 'Read what changed, and download the files',
};
// Every page is opened by a link on the page before it. Phones hide Blame inside a menu, so they take one more press.
export const HERO_TOUR: TourStep[] = [
  { page: 'home.html', part: 'Overview', acts: [
    { point: '#work-tab-review', ms: 700 },
    { press: '#work-tab-pulls', ms: 700 },
    { press: '#work-tab-issues', ms: 700 },
    { press: '#work-tab-mentions', ms: 700 },
  ] },
  { page: 'repo.html', part: 'Code', link: '[aria-labelledby="repos-heading"] a[href="repo.html"]', acts: [{ type: '#file-finder', text: 'router', ms: 400 }] },
  { page: 'blob.html', part: 'Code', link: 'a[data-path="internal/router/router.go"]', acts: [
    { press: '[data-tree-mobile]', ms: 400, phone: true },
    { press: '#file-tree a[href$="/router_test.go"]', ms: 900 },
    { press: '[data-tree-mobile]', ms: 400, phone: true },
    { press: '#file-tree [data-name="handler"] [data-tree-toggle]', ms: 450 },
    { press: '#file-tree a[href$="/code_handler.go"]', ms: 900 },
    { press: '[data-dropdown]:has(a[href^="blame.html"]) > [data-dropdown-btn]', ms: 300, phone: true },
  ] },
  { page: 'blame.html?path=internal/handler/code_handler.go', part: 'Code', acts: [{ point: 'text:Return 404 for an empty repository', ms: 1100 }] },
  { page: 'issues.html', part: 'Issues', acts: [] },
  { page: 'issue_detail.html', part: 'Issues', link: '[data-shortcut-list] a[href="issue_detail.html"]', acts: [{ view: '#title-text', ms: 1100 }] },
  { page: 'pr.html#ci=running', part: 'Pull requests', link: '#comments a[href="pr.html"]', acts: [{ point: '#desc-prose a[href="issue_detail.html"]', ms: 1100 }] },
  { page: 'actions.html', part: 'Actions', acts: [] },
  { page: 'actions_run.html?state=running', part: 'Actions', acts: [{ point: '#test-3-L3', ms: 1500 }] },
  { page: 'releases.html', part: 'Releases', acts: [] },
  { page: 'release_detail.html', part: 'Releases', link: '#rel-v0-2-0 a[href="release_detail.html"]', acts: [
    { point: '#desc-rendered li:first-child', ms: 900 },
    { view: '[aria-label="Source archives"]', ms: 300 },
    { point: '[data-asset]:nth-child(1) [title^="SHA-256"]', ms: 900 },
    { point: '[aria-label="Source archives"] a', ms: 1000 },
  ] },
];

export const STACK_PARTS = [
  { title: 'Split a big change', body: 'Base each pull request on the branch below it, in the browser or with cz stack submit.' },
  { title: 'Review one layer at a time', body: 'Every pull request shows only its own changes, with its own reviews and checks.' },
  { title: 'Fix what fails', body: 'The log shows what broke. Commit the fix to the same branch, and the checks run again.' },
  { title: 'Merge from the bottom up', body: 'Merging takes a pull request and everything below it, or nothing. Auto-merge waits until all of them are ready.' },
];
const [SPLIT, REVIEW, FIX, MERGE] = STACK_PARTS.map((p) => p.title);
export const STACK_TOUR: TourStep[] = [
  { page: 'pull_new.html', part: SPLIT, acts: [
    { press: '#base_branch-trigger', ms: 450 },
    { press: '#base_branch-listbox [data-index="1"]', ms: 600 },
    { type: '#title', text: 'Add OAuth scopes to access tokens', ms: 200 },
    { type: '#body', text: 'Adds OAuth scopes to access tokens (PATs). Closes #298.\n\nNew tokens pick their scopes, and the API rejects any request outside them.', ms: 400 },
  ] },
  { page: 'pr.html#ci=running&viewer=author', part: SPLIT, fresh: true, link: 'button[data-needs-commits]:not([name])', acts: [
    { point: '[data-stack-card] [aria-current]', ms: 900 },
    { set: '[data-stack-card] a[data-pull="340"]', hash: 'pull=340&ci=success&viewer=author', ms: 600 },
    { point: '[data-base-label]', ms: 900 },
    { set: '[data-stack-card] a[data-pull="341"]', hash: 'pull=341&ci=running&viewer=author', ms: 400 },
  ] },
  { page: 'pr.html#tab=conversation&ci=running&viewer=author', part: REVIEW, fresh: true, link: 'a[data-tab="conversation"]', acts: [
    { arrive: '#conv-migration', ms: 1100 },
    { press: '#conv-migration [data-reply]', ms: 250 },
    { type: '#conv-migration [data-reply-form] textarea', text: 'Yes. The migration gives them every scope.', ms: 250 },
    { press: '#conv-migration [data-reply-form] button[type="submit"]:not([value])', ms: 700 },
    { press: '#conv-migration [data-resolve]', ms: 500 },
    { point: '#conv-resolved summary', ms: 700 },
    { arrive: '[data-approval]', ms: 900 },
    { arrive: '[data-pull-header] a[data-when="ci=failure"]', ms: 900 },
  ] },
  { page: 'pr_checks.html?state=failing', part: FIX, link: 'nav[aria-label="Pull request views"] a[href^="pr_checks"]', acts: [{ point: 'text:TestRequireScope', ms: 800 }] },
  { page: 'actions_run.html?state=failed', part: FIX, link: '#cards ol li:first-child a', acts: [{ point: 'text:got status 500, want 403', ms: 1600 }] },
  { page: 'edit_file.html?path=internal/middleware/auth.go&ref=daisy/oauth-scopes', part: FIX, acts: [
    { type: '[data-tour-line]', after: 'if ', text: 'token == nil || ', ms: 700 },
    { type: '#ef-message', text: 'Reject requests without a token', ms: 250 },
  ] },
  { page: 'pr_checks.html?state=running', part: FIX, link: '#ef-submit', acts: [
    { point: '#cards ol li:first-child', ms: 900 },
    { arrive: '[data-pull-header] a[data-when="passing"]', ms: 1500 },
  ] },
  { page: 'pr.html#viewer=author', part: MERGE, link: 'a[href="pr.html"]', acts: [
    { point: '[data-stack-card] [aria-current]', ms: 500 },
    { arrive: '[data-stack-card] li:has([data-pull="342"])', ms: 1100 },
    { point: '#stack-stack + ol li:first-child', ms: 700 },
    { press: '[data-begin]', ms: 700 },
    { press: '#merge-confirm-dialog button[type="button"]', ms: 900 },
    { point: '[data-stack-card] a[data-pull="340"]', ms: 900 },
    { set: '[data-stack-card] a[data-pull="342"]', hash: 'pr=merged&pull=342&viewer=author', ms: 700 },
    { point: '[data-base-label]', ms: 900 },
    { press: '[data-ready]', ms: 700 },
    { press: '[data-begin]', ms: 500 },
    { press: '#merge-confirm-dialog button[type="button"]', ms: 900 },
    { point: '[data-stack-card] [aria-current]', ms: 1400 },
  ] },
];

export const FEATURE_GROUPS = [
  { name: 'Plan and discuss', items: [
    { title: 'Issues', body: 'Labels, assignees, priorities and templates.' },
    { title: 'Milestones', body: 'Group work toward a date and watch the progress.' },
    { title: 'Discussions', body: 'Questions and ideas, with accepted answers.' },
    { title: 'Project boards', body: 'Columns of cards, linked to issues or on their own.' },
    { title: 'Wiki', body: 'Markdown pages, with every save kept as a commit.' },
  ] },
  { name: 'Build and release', items: [
    { title: 'Actions', body: 'CI from a documented subset of GitHub Actions, on your own runners.' },
    { title: 'Releases', body: 'Notes and downloadable files on every tag.' },
    { title: 'Packages', body: 'A container registry and generic packages.' },
    { title: 'Insights', body: 'Activity, contributors, and dependencies with known vulnerabilities.' },
    { title: 'Security', body: 'Every push is scanned for secrets, and known types are blocked.' },
  ] },
  { name: 'Administer and secure', items: [
    { title: 'Users', body: 'Create accounts, or suspend one everywhere at once.' },
    { title: 'Audit log', body: 'A record of what admins changed, and when.' },
    { title: 'Single sign-on', body: 'Google, LDAP and SAML 2.0, with two-factor.' },
    { title: 'Access policies', body: 'Limit the web, Git and SSH to your own networks.' },
    { title: 'Import and mirrors', body: 'Copy a repository from another host, or mirror it.' },
  ] },
];
// Work starts from its list, as it does in the app: open the list, create one, then use it.
export const FEATURE_TOUR: TourStep[] = [
  { page: 'issues.html', part: 'Issues', acts: [] },
  { page: 'issue_new.html', part: 'Issues', acts: [
    { type: '#title', text: 'OAuth scopes for personal access tokens', ms: 200 },
    { type: '#body', text: 'A personal access token can do everything its owner can. A deploy job should not hold a token that can push.\n\n- Pick scopes such as `repo:read` when creating a token.\n- Reject API requests outside those scopes with `403`.', ms: 300 },
    { press: '[aria-label="Edit labels"]', ms: 350 },
    { press: '[role="menuitemcheckbox"][data-key="enhancement"]', ms: 350 },
    { press: '[aria-label="Edit labels"]', again: true, ms: 300 },
  ] },
  { page: 'issue_detail.html', part: 'Issues', fresh: true, link: '#issue-new-form button[type="submit"]', acts: [
    { view: '#title-text', ms: 900 },
    { arrive: '#comments > li:nth-child(1)', ms: 1000 },
    { type: '#comment-body', text: 'Yes. Only new tokens ask for scopes.', ms: 250 },
    { press: 'form:has(#comment-body) button[type="submit"]', ms: 800 },
    { arrive: '#comments > li:last-child', ms: 1500 },
  ] },
  { page: 'milestones.html', part: 'Milestones', acts: [] },
  { page: 'milestone_new.html', part: 'Milestones', acts: [
    { type: '#title', text: 'v1.1 hardening', ms: 200 },
    { type: '#due_date', text: '2026-07-31', ms: 300 },
    { type: '#description', text: 'Tighten access before 1.1 ships.\n\n- Tokens that hold only the scopes they need.\n- A migration guide for older tokens.', ms: 300 },
  ] },
  { page: 'milestone_detail.html', part: 'Milestones', fresh: true, link: 'main form button[type="submit"]:not([aria-label])', acts: [{ point: '[aria-labelledby="ms-progress"] li', ms: 900 }] },
  { page: 'issues.html', part: 'Milestones', acts: [] },
  { page: 'issue_detail.html', part: 'Milestones', link: '[data-shortcut-list] a[href="issue_detail.html"]', acts: [
    { press: 'details:has([data-meta]) > summary', ms: 300, phone: true },
    { press: '[aria-label="Set milestone"]', ms: 350 },
    { press: '[role="menuitemradio"][data-key="m2"]', ms: 700 },
  ] },
  { page: 'pr.html', part: 'Milestones', link: '[data-entry="350"] a', acts: [
    { press: 'details:has([data-pick="milestone"]) > summary', ms: 300, phone: true },
    { press: '[data-pick="milestone"] > button', ms: 350 },
    { press: '[data-pick="milestone"] [data-val="v1.0"]', ms: 700 },
  ] },
  { page: 'milestone_detail.html?linked=1', part: 'Milestones', fresh: true, link: 'section:has([data-pick="milestone"]) a[href^="milestone_detail"]', acts: [
    { point: '[data-panel="issues-open"] li a', ms: 900 },
    { press: '[data-tab="pulls"]', ms: 500 },
    { point: '[data-panel="pulls-open"] li a', ms: 1100 },
  ] },
  { page: 'discussions.html', part: 'Discussions', acts: [] },
  { page: 'discussion_new.html', part: 'Discussions', acts: [
    { press: '[data-category="2"]', ms: 350 },
    { type: '#title', text: 'RFC: Should we add OpenTelemetry tracing to the git transport layer?', ms: 200 },
    { type: 'textarea[name="body"]', text: 'Fetching a large repository can be slow, and we can’t see why.\n\n- Export traces to an OTLP collector, or keep them behind a debug flag?\n- Is the overhead acceptable on every fetch?', ms: 300 },
  ] },
  { page: 'discussion_detail.html', part: 'Discussions', fresh: true, link: 'form button[type="submit"]:not([aria-label])', acts: [
    { view: '#title-text', ms: 900 },
    { arrive: '#thread-1', ms: 1100 },
    { press: '#reply-1 [data-reply-to]', ms: 250 },
    { type: '[data-reply-form="1"] textarea', after: '@daisy ', text: 'Flag it is. I’ll trace one fetch in 100.', ms: 250 },
    { press: '[data-reply-form="1"] button[type="submit"]', ms: 700 },
    { press: '[data-mark-answer]', ms: 600 },
    { view: '#title-text', ms: 1300 },
  ] },
  { page: 'project.html', part: 'Project boards', acts: [] },
  { page: 'project_board.html', part: 'Project boards', acts: [
    { press: '[data-column-id="1"] [data-add-card]', ms: 350 },
    { type: '#card-title-input', text: 'Write the token migration guide', ms: 200 },
    { type: '#desc-editor textarea', text: 'Explain how to replace an older token with one that has scopes.', ms: 200 },
    { press: '[data-multi="assignees"] > button', ms: 250 },
    { press: '[data-multi-opt="yumi"]', ms: 300 },
    { press: '[data-multi="labels"] > button', ms: 250 },
    { press: '[data-multi="labels"] [data-multi-opt="4"]', ms: 300 },
    { type: '#card-due-input', text: '2026-07-15', ms: 200 },
    { type: '#card-link-input', text: '#298', enter: true, ms: 600 },
    { press: '#create-submit', ms: 700 },
    { drag: '[data-card-id="101"]', to: '[data-column-id="2"] [data-cards] > li:first-child', ms: 1100 },
    { press: '[data-card-id="101"] [data-move]', ms: 350, phone: true },
    { press: '[data-card-id="101"] [data-move-to="2"]', ms: 350, phone: true },
    { press: '[data-stage="2"]', ms: 300, phone: true },
    { point: '[data-card-id="101"]', ms: 1100, phone: true },
  ] },
  { page: 'wiki.html', part: 'Wiki', acts: [{ press: '[aria-controls="wiki-pages"]', ms: 300, phone: true }] },
  { page: 'wiki_new.html', part: 'Wiki', acts: [
    { type: '#wiki-page-title', text: 'Token scopes', ms: 200 },
    { type: 'textarea[name="body"]', text: 'Every new access token picks what it may do.\n\n- `repo:read` can fetch code.\n- `repo:write` can push as well.\n\nOn a new machine? Start with [Setup-on-mac](Setup-on-mac).', ms: 300 },
    { type: '#wiki-message', text: 'Explain token scopes', ms: 250 },
  ] },
  { page: 'wiki_setup_on_mac.html', part: 'Wiki', fresh: true, link: '#wiki-form button[type="submit"]:not([aria-label])', acts: [{ point: '#wiki-page-list [aria-current]', ms: 1300 }] },
  { page: 'actions.html', part: 'Actions', acts: [] },
  { page: 'actions_run.html?state=running', part: 'Actions', acts: [
    { type: '#log-search', text: 'internal/service', ms: 300 },
    { point: 'main mark', ms: 1500 },
  ] },
  { page: 'releases.html', part: 'Releases', acts: [] },
  { page: 'release_new.html', part: 'Releases', acts: [
    { type: '#r-tag', text: 'v0.2.0', ms: 200 },
    { type: '#r-name', text: 'Phase 15.3 — Dependency graph', ms: 200 },
    { type: 'textarea[name="body"]', text: 'Shows what each repository depends on.\n\n- Parses `go.mod` and `package.json` on every push.\n- Lists direct and transitive dependencies per manifest.', ms: 300 },
    { press: '#asset-choose', ms: 150 },
    { view: '#asset-queue', ms: 900 },
  ] },
  { page: 'releases.html', part: 'Releases', fresh: true, link: '#release-form button[type="submit"]', acts: [{ point: '#rel-v0-2-0 [aria-label="Files"] li:first-child', ms: 1300 }] },
  { page: 'repo_packages.html', part: 'Packages', acts: [] },
  // Its copy button isn't pressed: that would overwrite the visitor's own clipboard.
  { page: 'package_detail.html?state=container', part: 'Packages', acts: [
    { point: '#pull-cmd', ms: 1300 },
    { point: '#tags-heading, table tbody tr:nth-child(4) code', ms: 1200 },
  ] },
  { page: 'pulse.html', part: 'Insights', acts: [{ point: '[aria-labelledby="stats-heading"] figure', ms: 1100 }] },
  { page: 'contributors.html', part: 'Insights', acts: [{ point: 'tbody tr:nth-child(2) th', ms: 1000 }] },
  { page: 'dependencies.html', part: 'Insights', acts: [] },
  { page: 'dependencies.html?show=vulnerable', part: 'Insights', link: 'a[href="?show=vulnerable"]', acts: [{ press: 'details > summary', ms: 1700 }] },
  { page: 'security_secrets.html', part: 'Security', acts: [] },
  { page: 'security_secret_alert.html?state=open', part: 'Security', acts: [
    { point: 'text:How to fix', ms: 1100 },
    { press: 'main [data-dropdown] > [aria-haspopup="menu"]', ms: 400 },
    { press: '[data-close-as="revoked"]', ms: 500 },
    { point: '[data-f="reason"]', ms: 1100 },
  ] },
  { page: 'admin_users.html', part: 'Users', acts: [
    { press: '[data-admin-dialog="newuser-dialog"]', ms: 350 },
    { type: '#newuser-username', text: 'noor', ms: 100 },
    { type: '#newuser-email', text: 'noor@example.test', ms: 100 },
    { press: '#newuser-dialog button[type="submit"]', ms: 350 },
    { type: '#cz-identity-password', text: 'correct horse', ms: 100 },
    { type: '#cz-identity-code', text: '482913', ms: 150 },
    { press: '[data-identity-ok]', ms: 1300 },
    { press: 'text:Done', ms: 250 },
    { point: '[data-user="noor"] td', ms: 1000 },
  ] },
  { page: 'audit_log.html', part: 'Audit log', acts: [
    { press: '#audit-filters-toggle', ms: 350, phone: true },
    { type: '#filter-actor', text: 'malith', ms: 200 },
    { press: '#audit-filter button[type="submit"]', ms: 700 },
    { point: 'table tbody tr:not([hidden]) td', ms: 1200 },
  ] },
  { page: 'sso_settings.html', part: 'Single sign-on', acts: [
    { set: 'a[href="#saml"]', hash: 'saml', ms: 250 },
    { type: '#saml_entity_id', text: 'https://git.example.test/auth/saml/metadata', ms: 80 },
    { type: '#saml_sso_url', text: 'https://idp.example.test/sso/saml', ms: 80 },
    { type: '#saml_acs_url', text: 'https://git.example.test/auth/saml/callback', ms: 80 },
    { type: '#saml_idp_cert', text: 'MIIDdzCCAl+gAwIBAgIEb2QwDQYJKoZIhvcNAQELBQAwbDEQMA4GA1UEBhMH', ms: 150 },
    { press: '[data-sso-save][form="sso-saml-form"]', ms: 450 },
    { press: '#cz-confirm-ok', ms: 700 },
    { press: '#saml_enabled', ms: 450 },
    { press: '#cz-confirm-ok', ms: 1200 },
  ] },
  { page: 'admin_access_policies.html', part: 'Access policies', acts: [
    { type: '#ip-allowlist-cidr', text: '192.0.2.0/24', ms: 100 },
    { type: '#ip-allowlist-label', text: 'Office VPN', ms: 200 },
    { press: 'form:has(#ip-allowlist-cidr) button', ms: 400 },
    { type: '#cz-identity-password', text: 'correct horse', ms: 100 },
    { type: '#cz-identity-code', text: '482913', ms: 200 },
    { press: '[data-identity-ok]', ms: 500 },
    { point: 'text:192.0.2.0/24', ms: 1200 },
  ] },
  { page: 'repo_import.html', part: 'Import and mirrors', acts: [
    { type: '#import-url', text: 'https://git.example.test/acme/billing.git', ms: 250 },
    { press: '#import-mirror', ms: 500 },
    { press: '#import-submit', ms: 200 },
    { point: '#st-label', ms: 300 },
    { until: 'text:Import complete.', ms: 1300 },
  ] },
  { page: 'admin_mirrors.html', part: 'Import and mirrors', acts: [{ point: '[data-tour-mirror] td:nth-child(2)', ms: 1900 }] },
];
