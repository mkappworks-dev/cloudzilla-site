#!/usr/bin/env node
// Copies the app's static UI mockups into public/demo/app so /demo can serve them without the app's dev server.
// Usage: node scripts/sync-demo.mjs [path-to-cloudzilla-app]   (default: ../cloudzilla-app, or $CLOUDZILLA_APP)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRANCH, BRANCH_FILES, FILES } from './demo-files.mjs';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.resolve(process.argv[2] ?? process.env.CLOUDZILLA_APP ?? path.join(SITE, '..', 'cloudzilla-app'));
const MOCKS = path.join(APP, 'mockups');
const OUT = path.join(SITE, 'public', 'demo', 'app');
const TAILWIND = process.env.TAILWIND ?? path.join(APP, 'bin', 'tailwindcss');

for (const p of [MOCKS, TAILWIND]) {
  if (!fs.existsSync(p)) {
    console.error(`missing: ${p}\nPass the cloudzilla-app checkout as the first argument; run \`make setup-tailwind\` there if bin/tailwindcss is absent.`);
    process.exit(1);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });

execFileSync(TAILWIND, ['-i', path.join(MOCKS, 'input.css'), '-o', path.join(OUT, 'assets', 'tailwind.css'), '--minify'], {
  stdio: ['ignore', 'ignore', 'inherit'],
});
// The scripts the mock server (mockups/server.js) serves at /assets/, so the list can't drift from what the mocks load.
const ASSET_SCRIPTS = [...fs.readFileSync(path.join(MOCKS, 'server.js'), 'utf8').matchAll(/"static", "([\w-]+\.js)"/g)].map((m) => m[1]);
for (const f of ASSET_SCRIPTS) {
  fs.copyFileSync(path.join(APP, 'cmd', 'server', 'frontend', 'static', f), path.join(OUT, 'assets', f));
}

fs.writeFileSync(
  path.join(OUT, 'assets', 'demo-code.js'),
  `window.CZ_FILES = ${JSON.stringify(FILES)};\nwindow.CZ_BRANCH = ${JSON.stringify(BRANCH)};\nwindow.CZ_BRANCH_FILES = ${JSON.stringify(BRANCH_FILES)};\n${fs.readFileSync(path.join(SITE, 'scripts', 'demo-code.js'), 'utf8')}`,
);
const CODE_PAGES = ['repo.html', 'tree.html', 'blob.html', 'blame.html', 'raw.html', 'edit_file.html', 'pr_files.html'];

// The bar is injected rather than added to the mocks so the app repo's mocks stay a faithful copy of the templ pages.
const BAR = `<div id="cz-demo-bar" style="position:relative;z-index:100;display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;padding:7px 16px;font:500 12px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;background:#16171a;color:#fafaf9">
<span>Static demo of the Cloudzilla UI. Sample data, nothing is saved.</span>
<a href="/demo" style="color:inherit;text-decoration:underline">All screens</a>
<a href="/" style="color:inherit;text-decoration:underline">cloudzilla.dev</a></div>`;

// Framed by the site (src/components/DemoWindow.astro), a mock drops the bar and follows the site's
// theme instead of its own. `?frag=` reduces it to one component: a CSS selector, `card:<selector>` or `text:<label>`
// (the nearest bordered card around it), and the frame is told the component's height so it can size itself.
const EMBED = `<script>
(function () {
  if (window.self === window.top) return;
  var root = document.documentElement, KEY = 'cz-site-theme';
  function theme() {
    var t = null;
    try { t = localStorage.getItem(KEY); } catch (e) {}
    if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    root.classList.toggle('dark', t === 'dark');
    root.classList.toggle('light', t === 'light');
  }
  theme();
  addEventListener('storage', function (e) { if (e.key === KEY) theme(); });
  addEventListener('message', function (e) { if (e.origin === location.origin && e.data === 'cz-theme') theme(); });
  var bar = document.getElementById('cz-demo-bar');
  if (bar) bar.remove();
  var q = new URLSearchParams(location.search), frag = q.get('frag');
  if (!frag) return;
  function card(el) {
    while (el && el !== document.body && !(el.classList.contains('border') && /rounded/.test(el.className))) el = el.parentElement;
    return el === document.body ? null : el;
  }
  function resolve(spec, scope) {
    scope = scope || document.querySelector('main') || document.body;
    if (spec.indexOf('text:') === 0) {
      var want = spec.slice(5), w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) if (n.textContent.trim() === want) return card(n.parentElement);
      return null;
    }
    if (spec.indexOf('card:') === 0) return card(scope.querySelector(spec.slice(5)));
    return scope.querySelector(spec);
  }
  // Fields stay in the document, unseen, because the page's own scripts read them.
  function drop(n) { if (n.querySelector('input, select, textarea')) n.style.display = 'none'; else n.remove(); }
  // '&click' puts a mock into one of its states first; '&hide' drops elements (comma-separated selectors).
  if (q.get('click')) { var c = document.querySelector(q.get('click')); if (c) c.click(); }
  (q.get('hide') || '').split(',').filter(Boolean).forEach(function (sel) {
    try { document.querySelectorAll(sel).forEach(drop); } catch (e) { /* a bad selector hides nothing */ }
  });
  var el = resolve(frag);
  if (!el) return;
  // A narrower-than-frame component (the sign-in card) sits centered, as it does on its own page.
  el.style.margin = '0 auto';
  // The page's own dialogs come along, closed, so a story can go through a confirmation. Inert, they never take focus
  // from the site around the frame.
  var dialogs = Array.prototype.filter.call(document.querySelectorAll('dialog'), function (d) { return !el.contains(d); });
  dialogs.forEach(function (d) { d.inert = true; });
  document.body.replaceChildren.apply(document.body, [el].concat(dialogs));
  document.body.className = 'antialiased font-sans text-foreground';
  document.body.style.cssText = 'margin:0;padding:1px;background:transparent';
  root.style.background = 'transparent';
  document.body.inert = true;
  // '&wrap' lets long code lines wrap instead of running out of a narrow frame.
  if (new URLSearchParams(location.search).has('wrap')) {
    var css = document.createElement('style');
    css.textContent = 'td:not(:has(div, p, button, table)), pre, code { white-space: pre-wrap !important; overflow-wrap: anywhere; }';
    document.head.appendChild(css);
  }
  function post() {
    // The rect is already in zoomed pixels; scrollHeight would never report less than the frame's current height.
    parent.postMessage({ czFrame: true, h: Math.ceil(document.body.getBoundingClientRect().height) }, location.origin);
  }
  var pending = 0;
  function refit() { clearTimeout(pending); pending = setTimeout(fit, 50); }
  // '&until' ends the fragment at the bottom edge of an element inside it, so a long page stops on a card boundary.
  function trim(z) {
    if (!q.get('until')) return;
    el.style.height = '';
    var t = resolve(q.get('until'), el);
    if (!t) return;
    // The target can grow after layout settles (web fonts, script-drawn graphs) without any DOM mutation.
    if (!t.czWatched) { t.czWatched = true; new ResizeObserver(refit).observe(t); }
    // Rects come back in zoomed pixels; the height is set in CSS pixels.
    el.style.height = Math.ceil((t.getBoundingClientRect().bottom - el.getBoundingClientRect().top) / z + 2) + 'px';
    el.style.overflow = 'hidden';
  }
  // A component wider than the frame (a fixed-width job graph, say) is scaled down to fit rather than clipped.
  function fit() {
    // Measure unzoomed: trim() sets a CSS height, and rects taken under zoom would come back scaled.
    document.body.style.zoom = '';
    trim(1);
    var extra = 0, cut = el.getBoundingClientRect().bottom;
    el.querySelectorAll('*').forEach(function (n) {
      // Content below the '&until' cut is hidden, so its wide log lines mustn't shrink what is shown.
      if (n.getBoundingClientRect().top >= cut) return;
      // Tab strips scroll sideways in the app too.
      if (n.closest('nav')) return;
      var d = n.scrollWidth - n.clientWidth;
      if (d > extra && /auto|scroll/.test(getComputedStyle(n).overflowX)) extra = d;
    });
    var w = el.clientWidth;
    if (extra > 4) {
      var z = Math.max(0.5, w / (w + extra));
      document.body.style.zoom = String(z);
      trim(z);
    }
    post();
  }
  addEventListener('resize', fit);
  // Some components (the CI job graph) are drawn by script after load; refit when they change.
  new MutationObserver(refit).observe(el, { childList: true, subtree: true });
  if (document.fonts) document.fonts.ready.then(refit);
  fit();
  new ResizeObserver(post).observe(document.body);
  post();
  // The parent's listener is a deferred module and may miss the first report.
  addEventListener('load', post);
  setTimeout(post, 600);
})();
</script>`;

// Run in <head> so a mock paints in the site's theme from the first frame, framed or opened on its own.
// The mocks draw their header from a script at the end of <body>; `expect` holds the first paint until it has run, so
// moving between pages doesn't flash one without its header.
const EMBED_HEAD = `<link rel="expect" href="#cz-demo-end" blocking="render" />
<script>(function () { var t = null; try { t = localStorage.getItem('cz-site-theme'); } catch (e) {} if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; document.documentElement.className = t; })();</script>`;

// The site's mark replaces the app's "cz" monogram wherever the mocks draw it (shell.js's header, the sign-in pages),
// keeping each <svg>'s own size. Matched on the monogram's first path command.
const MARK = '<path fill="currentColor" d="M10.5 8.5A5.5 5.5 0 0 1 21.5 8.5ZM23.5 10.5A5.5 5.5 0 0 1 23.5 21.5ZM21.5 23.5A5.5 5.5 0 0 1 10.5 23.5ZM8.5 21.5A5.5 5.5 0 0 1 8.5 10.5Z"></path><rect x="10.2" y="10.2" width="11.6" height="11.6" rx="1.2" fill="currentColor"></rect>';
const MONOGRAM = /(<svg[^>]*>)(?:(?!<\/svg>)[\s\S])*?M11\.09 21\.77(?:(?!<\/svg>)[\s\S])*?<\/svg>/g;

// code-nav.js browses the mocks' files with placeholder contents; these swap in the demo's own (scripts/demo-code.js).
const CODE_NAV = [
  [/var FILES = \[[\s\S]*?\n  \];/, 'var FILES = window.CZ_PATHS;'],
  ["if (path === 'internal/router/router.go') return;", 'return;'],
  ['function setup() {', 'function setup() {\n    mockSetup();\n    window.czDrawCode(path, page);\n  }\n  function mockSetup() {'],
];

// A browser offers to save whatever sits in a password field when a page or form goes away, even one that only a demo
// filled in, and remembers a field that ever had that type. So the mocks get text fields masked by CSS from the start.
const unpassword = (src) => src
  .replaceAll('type="password"', 'type="text" data-masked="on" data-1p-ignore data-lpignore="true"')
  .replace(/autocomplete="(?:current-password|new-password|one-time-code|username)"/g, 'autocomplete="off"')
  .replace(/(\w+)\.type\s*===\s*'password'/g, "$1.dataset.masked==='on'")
  .replace(/(\w+)\.type\s*=\s*show\s*\?\s*'text'\s*:\s*'password'/g, "$1.dataset.masked=show?'off':'on'");
const MASK = '<style>[data-masked="on"] { -webkit-text-security: disc; }</style>';

// The mocks' own style guide: reference pages for the app's developers, not screens of the product.
const mockIndex = fs.readFileSync(path.join(MOCKS, 'index.html'), 'utf8');
const [GUIDE] = mockIndex.match(/\s*<section aria-labelledby="g-design">[\s\S]*?<\/section>/) ?? [];
if (!GUIDE) throw new Error('index.html no longer has the Design system section');
const GUIDE_PAGES = [...GUIDE.matchAll(/<a href="([^"]+\.html)"/g)].map((m) => m[1]);
const cards = mockIndex.replace(GUIDE, '');
const index = cards.replace(/\d+(?= mockups, grouped)/, String(cards.match(/<h3/g).length));

let pages = 0;
for (const f of fs.readdirSync(MOCKS)) {
  if (!/\.(html|js)$/.test(f) || f === 'server.js' || GUIDE_PAGES.includes(f)) continue;
  let src = f === 'index.html' ? index : fs.readFileSync(path.join(MOCKS, f), 'utf8');
  src = src.replace(MONOGRAM, (_, open) => `${open}${MARK}</svg>`);
  // shell.js injects these as root-absolute URLs, which on the site would miss the /demo/app prefix.
  if (f.endsWith('.js')) src = src.replaceAll("'/assets/", "'/demo/app/assets/");
  // Palette file results open that file rather than the mocks' one sample file.
  if (f === 'shell.js') src = src.replaceAll(' aria-selected:shadow-[inset_3px_0_0_var(--color-primary)]', '');
  if (f === 'shell.js') src = src.replace("['file', f, 'blob.html', '']", "['file', f, 'blob.html?path=' + f, '']");
  // One theme key for the site and the demo, so a mock opened full screen keeps the theme of the page it came from.
  if (f.endsWith('.js')) src = src.replaceAll("'cz-theme'", "'cz-site-theme'");
  src = unpassword(src);
  // The feature tour ends on the finished import, so a framed one stays there until its link is followed.
  if (f === 'repo_import.html') {
    const stays = src.replace("setTimeout(function () { location.href = 'repo.html'; }", "if (window.self === window.top) $&");
    if (stays === src) throw new Error('repo_import.html no longer redirects when an import is done');
    // Framed, it also goes faster: nothing should stand still for long in the tour.
    src = stays.replace('}, 1200);', '}, window.self === window.top ? 1200 : 800);');
    if (src === stays) throw new Error('repo_import.html no longer steps every 1200 ms');
  }
  // The mock dates these files six months after the release they belong to.
  if (f === 'release_detail.html') {
    src = src.replaceAll('2026-11-10T09:30:00Z', '2026-05-12T09:30:00Z').replaceAll('Nov 10, 2026', 'May 12, 2026').replace('1204 downloads', '1,204 downloads');
  }
  // On phones the button sits at the left, so a menu hung from its right edge runs off the screen.
  if (f === 'security_secret_alert.html') src = src.replace(/(data-close-menu class="hidden absolute) right-0/, '$1 left-0 sm:left-auto sm:right-0');
  if (f === 'code-nav.js') {
    for (const [from, to] of CODE_NAV) {
      const patched = src.replace(from, to);
      if (patched === src) throw new Error(`code-nav.js no longer matches ${from}`);
      src = patched;
    }
  }
  if (f.endsWith('.html')) {
    src = src
      .replaceAll('"/assets/', '"assets/')
      // In a frame, a field that takes focus scrolls the whole site to it.
      .replace(/(<input[^>]*?) autofocus\b/g, '$1')
      .replace('<head>', `<head>\n<meta name="robots" content="noindex" />\n${MASK}\n${EMBED_HEAD}`)
      .replace(/<body([^>]*)>/, (m) => `${m}\n${BAR}`)
      .replace(/<\/body>(?![\s\S]*<\/body>)/, `${EMBED}\n<i id="cz-demo-end" hidden></i>\n</body>`);
    // Two settings pages link to the live profile routes, which don't exist under /demo/app.
    src = src.replaceAll('href="/mkappworks"', 'href="profile.html"').replaceAll('href="/acme-corp"', 'href="org_profile.html"');
    if (CODE_PAGES.includes(f)) {
      // Right after the content it redraws, so before the mocks' page scripts bind to it.
      const script = '<script src="assets/demo-code.js"></script>\n';
      const after = src.includes('</main>') ? '</main>' : '</pre>';
      src = src.replace(after, `${after}\n${script}`);
    }
    pages++;
  }
  fs.writeFileSync(path.join(OUT, f), src);
}

const groups = [...index.matchAll(/<section aria-labelledby="g-[^"]+">([\s\S]*?)<\/section>/g)].map(([, body]) => ({
  title: body.match(/<h2[^>]*>([^<]+)<\/h2>/)[1].trim(),
  screens: [...body.matchAll(/<a href="([^"]+\.html)"[^>]*>\s*<p[^>]*>([^<]*)<\/p>\s*<h3[^>]*>([^<]+)<\/h3>/g)].map(([, file, route, title]) => ({
    file,
    route: route.replace(/&amp;/g, '&'),
    title: title.replace(/&amp;/g, '&').trim(),
  })),
}));
const manifest = path.join(SITE, 'src', 'data', 'demo.json');
fs.mkdirSync(path.dirname(manifest), { recursive: true });
fs.writeFileSync(manifest, JSON.stringify(groups, null, 2) + '\n');

const screens = groups.reduce((n, g) => n + g.screens.length, 0);
console.log(`synced ${pages} mock pages (${screens} indexed screens) from ${MOCKS} -> ${path.relative(SITE, OUT)}`);
