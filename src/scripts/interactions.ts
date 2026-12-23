// Site-wide client behaviour: theme toggle, copy buttons, demo window, mobile menu.
// Every wiring guards on its DOM, so this loads safely on every page.
import { bottomSheet } from './sheet';

const THEME_KEY = 'cz-site-theme';

function wireTheme() {
  const root = document.documentElement;
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]');
  const sync = () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    buttons.forEach((b) => b.setAttribute('aria-label', `Switch to ${next} theme`));
  };
  buttons.forEach((btn) =>
    btn.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(THEME_KEY, root.dataset.theme); } catch { /* storage blocked: theme lasts this page only */ }
      // Framed demo pages also hear the storage event; the message covers browsers that block storage.
      document.querySelectorAll('iframe').forEach((f) => f.contentWindow?.postMessage('cz-theme', location.origin));
      sync();
    }),
  );
  const follow = () => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch { /* storage blocked */ }
    if (saved === 'light' || saved === 'dark') { root.dataset.theme = saved; sync(); }
  };
  // The demo's own theme toggle writes the same key, from a frame, another tab, or before Back restores this page.
  addEventListener('storage', (e) => { if (e.key === THEME_KEY) follow(); });
  addEventListener('pageshow', (e) => { if (e.persisted) follow(); });
  sync();
}

function wireCopy() {
  document.querySelectorAll<HTMLElement>('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const label = btn.querySelector<HTMLElement>('[data-copy-label]');
      const original = btn.dataset.orig ?? label?.textContent ?? '';
      btn.dataset.orig = original;
      let ok = false;
      try {
        await navigator.clipboard.writeText(btn.dataset.copy ?? '');
        ok = true;
      } catch { /* clipboard denied or unavailable */ }
      btn.classList.toggle('copied', ok);
      if (label) label.textContent = ok ? 'Copied' : 'Copy failed';
      setTimeout(() => {
        btn.classList.remove('copied');
        if (label) label.textContent = original;
      }, 1600);
    });
  });
}

// Framed components report their height so each frame fits its content exactly.
function wireFrames() {
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data?.czFrame) return;
    const frame = Array.from(document.querySelectorAll<HTMLIFrameElement>('.live iframe')).find((f) => f.contentWindow === e.source);
    if (frame) frame.style.height = `${e.data.h}px`;
  });
}

// Two stacked frames: the next page loads into the hidden one and is swapped in once it has loaded, so switching
// pages never shows the blank document an iframe paints between loads. Links inside the app go through the same swap.
function bufferedFrame(frame: HTMLIFrameElement, hooks: { ready?(f: HTMLIFrameElement): void; shown?(f: HTMLIFrameElement): void; replace?: boolean; fade?: number } = {}) {
  const twin = frame.cloneNode(false) as HTMLIFrameElement;
  ['id', 'src', 'data-db-frame'].forEach((a) => twin.removeAttribute(a));
  const parent = frame.parentElement;
  if (parent && getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
  twin.style.position = 'absolute';
  frame.after(twin);
  // The original frame stays in the flow and sizes the box; the twin is laid over it.
  const place = () => Object.assign(twin.style, { left: `${frame.offsetLeft}px`, top: `${frame.offsetTop}px`, width: `${frame.offsetWidth}px`, height: `${frame.offsetHeight}px` });
  new ResizeObserver(place).observe(frame);
  place();
  const setShown = (f: HTMLIFrameElement, on: boolean) => {
    f.style.visibility = on ? '' : 'hidden';
    if (on) { f.removeAttribute('aria-hidden'); f.removeAttribute('tabindex'); } else { f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; }
  };
  setShown(twin, false);
  let shown = frame;
  let pending = 0;
  let fading: Promise<unknown> = Promise.resolve();
  // `gate` holds a page that has loaded back until its moment, so it can load ahead of the click that opens it.
  const load = (url: string, gate?: (next: HTMLIFrameElement) => Promise<void>) => new Promise<void>(async (resolve) => {
    const id = ++pending;
    await fading;
    if (id !== pending) return resolve();
    const next = shown === frame ? twin : frame;
    next.addEventListener('load', async () => {
      if (id === pending) hooks.ready?.(next);
      await gate?.(next);
      if (id !== pending) return resolve();
      const last = shown;
      shown = next;
      setShown(next, true);
      hooks.shown?.(next);
      if (hooks.fade && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        // Only the twin, which is on top, changes opacity: fading both would let the page behind show through.
        const fade = twin.animate({ opacity: next === twin ? [0, 1] : [1, 0] }, { duration: hooks.fade, easing: 'ease-in-out', fill: 'both' });
        fading = fade.finished.then(() => { setShown(last, false); fade.cancel(); });
        await fading;
      } else setShown(last, false);
      resolve();
    }, { once: true });
    const to = new URL(url, location.href);
    const view = next.contentWindow;
    // A page the hidden frame already holds, asked for at another hash, would only scroll there and never fire `load`.
    const held = !!view && !!to.hash && view.location.pathname === to.pathname && view.location.search === to.search;
    if (view && (hooks.replace || held)) view.location.replace(to.href);
    else next.src = url;
    if (held) view?.location.reload();
  });
  const route = (f: HTMLIFrameElement) => f.addEventListener('load', () => {
    const doc = f.contentDocument;
    hooks.ready?.(f);
    doc?.addEventListener('click', (e) => {
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target && a.target !== '_self') return;
      const url = new URL(a.getAttribute('href') ?? '', doc.baseURI);
      if (url.origin !== location.origin || !url.pathname.startsWith('/demo/app/') || (url.pathname === f.contentWindow?.location.pathname && url.hash)) return;
      e.preventDefault();
      void load(url.href);
    });
  });
  route(frame);
  route(twin);
  return { load, active: () => shown };
}

// The hero tour: a drawn pointer walks one repository from code to release by clicking the app's own links, with a
// caption under the window naming each part. Every page after the first is opened by the link on the page before it, so
// `page` must match that link's href exactly; `link` narrows down which one when several share it.
// It runs only while the window is on screen; the pause button (moving content past five seconds must be stoppable)
// hands the window back to the visitor.
// The pointer moves only to what it clicks. `view` scrolls something into sight and leaves the pointer where it is.
// `set` clicks a control whose result the mock reads from the URL hash (a merge, an applied suggestion), so it is
// written there without opening dialogs or adding history entries. `ms` is how long the result stays on screen.
type TourAct = { view: string; ms: number } | { press: string; ms: number; phone?: true } | { type: string; text: string; ms: number } | { set: string; hash: string; ms: number };
interface TourStep { page: string; part: keyof typeof PARTS; link?: string; acts: TourAct[] }
const PARTS = {
  Code: 'Your code, on your own server',
  Issues: 'Track bugs and plans as issues',
  'Pull requests': 'Review and merge pull requests',
  Actions: 'Run CI with live logs',
  Packages: 'Publish packages and containers',
  Releases: 'Ship releases with notes and files',
  Security: 'Catch leaked secrets in every push',
};
// Phones hide the file tree behind a Files button and Blame inside a menu, so they take two more presses.
const TOUR: TourStep[] = [
  { page: 'repo.html', part: 'Code', acts: [{ view: 'table a[href^="tree.html"]', ms: 700 }, { type: '#file-finder', text: 'router', ms: 350 }] },
  { page: 'blob.html', part: 'Code', link: '[data-finder-results] a[data-path="internal/router/router.go"]', acts: [{ view: 'text:NewRouter', ms: 1000 }, { press: '[data-tree-mobile]', ms: 500, phone: true }, { press: '[data-name="handler"] > div [data-tree-toggle]', ms: 500 }] },
  { page: 'blob.html?path=internal/handler/code_handler.go', part: 'Code', acts: [{ view: 'text:PageBlob', ms: 1400 }, { press: '[data-dropdown]:has(a[href^="blame.html"]) > [data-dropdown-btn]', ms: 500, phone: true }] },
  { page: 'blame.html?path=internal/handler/code_handler.go', part: 'Code', acts: [{ view: 'text:PageBlob', ms: 1800 }] },
  { page: 'issues.html', part: 'Issues', acts: [] },
  { page: 'issue_detail.html', part: 'Issues', link: '[data-shortcut-list] a[href="issue_detail.html"]', acts: [{ view: '#title-text', ms: 1500 }] },
  { page: 'pr.html', part: 'Pull requests', link: '#comments a[href="pr.html"]', acts: [] },
  { page: 'pr_files.html', part: 'Pull requests', acts: [{ set: '#thread-1 [data-set="applied"]', hash: 'sugg=applied', ms: 1100 }] },
  { page: 'pr.html', part: 'Pull requests', acts: [{ set: '[data-begin]', hash: 'pr=merged', ms: 1200 }] },
  { page: 'actions.html', part: 'Actions', acts: [] },
  { page: 'actions_run.html?state=running', part: 'Actions', acts: [{ view: '#test-3-L3', ms: 2300 }] },
  { page: 'repo_packages.html', part: 'Packages', acts: [] },
  { page: 'package_detail.html?state=container', part: 'Packages', acts: [{ view: '#pull-cmd', ms: 1500 }] },
  { page: 'releases.html', part: 'Releases', acts: [{ view: '#rel-v0-2-0 [aria-label="Files"] li:first-child', ms: 1600 }] },
  { page: 'security_secrets.html', part: 'Security', acts: [] },
  { page: 'security_secret_alert.html?state=open', part: 'Security', acts: [{ view: 'text:How to fix', ms: 2200 }] },
];
// The sample pages show unrelated work. In the tour they follow one change: the first issue and its page become #298,
// which the pull request says it closes, with links to that pull request, and the running CI build is for its merge.
function tellStory(doc: Document) {
  const set = (sel: string, html: string) => doc.querySelectorAll(sel).forEach((el) => { el.innerHTML = html; });
  const title = 'OAuth scopes for personal access tokens';
  const row = doc.querySelector('[data-shortcut-list] a[href="issue_detail.html"]');
  if (row) {
    const swaps: Record<string, string> = { '#138': '#298', D: 'Y', daisy: 'yumi', performance: 'feature', db: 'auth' };
    row.querySelectorAll('span').forEach((el) => { const to = swaps[el.textContent ?? '']; if (to) el.textContent = to; });
    const heading = row.querySelector('p');
    if (heading) heading.textContent = title;
  }
  if (/\/actions(_run)?\.html$/.test(doc.location.pathname)) {
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent ?? '';
      const told = text.replace('feat(ci): cache Go modules between runs', 'Add OAuth scopes to access tokens (#341)').replace('7d1e0a2', '3f9a1c2');
      if (told !== text) n.textContent = told;
    }
  }
  if (!doc.getElementById('issue-heading')) return;
  const linked = doc.querySelector<HTMLElement>('li[data-entry="350"]');
  if (linked) {
    linked.hidden = false;
    linked.closest('section')?.querySelector('[data-empty]')?.setAttribute('hidden', '');
    const a = linked.querySelector('a');
    const pull = '<span class="font-mono text-muted-foreground">#341</span> Add OAuth scopes to access tokens';
    if (a) a.innerHTML = pull;
    const option = doc.querySelector('[data-key="350"]');
    option?.setAttribute('aria-checked', 'true');
    option?.querySelector('[data-check]')?.removeAttribute('hidden');
    const label = option?.querySelector('span');
    if (label) label.innerHTML = pull;
  }
  set('#title-text', title);
  set('#title-text ~ span, [aria-current="page"]:not(a)', '#298');
  // The edit form and the close dialog repeat the issue, and a visitor who pauses the tour can open both.
  doc.querySelector('#title-text ~ span')?.setAttribute('aria-label', 'Issue number 298');
  doc.querySelectorAll('strong').forEach((el) => { if (el.textContent === '#214') el.textContent = '#298'; else if (el.textContent?.startsWith('SSH host key')) el.textContent = title; });
  const titleInput = doc.querySelector<HTMLInputElement>('#title-input');
  if (titleInput) titleInput.value = titleInput.defaultValue = title;
  set('[data-entry="bug"]', 'feature');
  set('[data-entry="security"]', 'auth');
  set('details > summary > .flex-1', 'malith · feature, auth · P1 · v1.0 release');
  set('#desc-rendered', '<p>A personal access token can do everything its owner can. A deploy job that only reads a repository should not hold a token that can also push to it.</p><p>Two things would help:</p><ul><li>Pick scopes such as <code>repo:read</code> when creating a token.</li><li>Reject API requests outside those scopes with <code>403</code>.</li></ul>');
  const body = doc.querySelector<HTMLTextAreaElement>('#issue-body-textarea');
  if (body) body.value = body.defaultValue = 'A personal access token can do everything its owner can. A deploy job that only reads a repository should not hold a token that can also push to it.\n\nTwo things would help:\n\n- Pick scopes such as `repo:read` when creating a token.\n- Reject API requests outside those scopes with `403`.';
  set('#comments > li:first-child .prose', '<p>Agreed. Tokens that exist today should keep working as they are.</p>');
  set('#comments > li:nth-child(2) .prose', '<p>I opened a pull request for this: <a href="pr.html">#341 Add OAuth scopes to access tokens</a>.</p>');
}
// The merge box sits under a long description and history, so reaching it would scroll through most of the page. The
// tour keeps the summary and the approval.
function shortenPull(doc: Document) {
  const timeline = doc.getElementById('pr-timeline');
  if (!timeline) return;
  Array.from(timeline.children).forEach((li) => { if (!/Approved|merged this pull request/.test(li.textContent ?? '')) (li as HTMLElement).style.display = 'none'; });
  let el = Array.from(doc.querySelectorAll('.prose > *')).find((n) => n.textContent?.trim() === 'How to test:') ?? null;
  for (; el; el = el.nextElementSibling) (el as HTMLElement).style.display = 'none';
}
function findIn(doc: Document, spec: string): HTMLElement | null {
  const visible = (el: Element | null): el is HTMLElement => !!el && el.getBoundingClientRect().width > 0 && (el.checkVisibility?.() ?? true);
  if (!spec.startsWith('text:')) {
    return Array.from(doc.querySelectorAll<HTMLElement>(spec)).find(visible) ?? null;
  }
  const want = spec.slice(5);
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (n.textContent?.includes(want) && visible(el)) return el.closest<HTMLElement>('a, button, li, tr') ?? el;
  }
  return null;
}
const APP_WIDTH = 1400;
function wireDemoWindow() {
  const win = document.querySelector<HTMLElement>('[data-demo-window]');
  const frame = win?.querySelector('iframe');
  const pointer = win?.querySelector<HTMLElement>('.window-pointer');
  const toggle = win?.querySelector<HTMLButtonElement>('[data-tour-toggle]');
  if (!win || !frame || !pointer || !toggle) return;
  // The app's pages are laid out for 1400px. A desktop window is narrower, so it shows them at that width, scaled to fit;
  // below 1000px the text would be too small to read, and the pages' own narrow layouts take over.
  const fit = () => {
    const scaled = win.clientWidth >= 1000 && win.clientWidth < APP_WIDTH;
    win.classList.toggle('is-scaled', scaled);
    win.style.setProperty('--app-scale', String(scaled ? win.clientWidth / APP_WIDTH : 1));
  };
  fit();
  new ResizeObserver(fit).observe(win);
  // Scrollbars are hidden in the toured window: the pointer scrolls it, so the bar is noise, and paused it still scrolls.
  // The mock-state pill belongs to the mocks, not the app, and would sit under the pause button. The files page's list of
  // merge blockers is for a different state of the pull request than the approved one the tour merges. Its outdated thread
  // only pushes the suggestion down, and its own Wrap lines option keeps the suggested lines from being cut off.
  const buffer = bufferedFrame(frame, { replace: true, fade: 380, ready: (f) => {
    const d = f.contentDocument;
    if (!d || d.getElementById('cz-tour-css')) return;
    const css = d.createElement('style');
    css.id = 'cz-tour-css';
    css.textContent = 'html { scrollbar-width: none; } html::-webkit-scrollbar { display: none; } [aria-controls="mock-sheet"], [aria-label="Merge blockers"], [data-outdated-thread], body > footer { display: none !important; }';
    d.head.append(css);
    tellStory(d);
    shortenPull(d);
    d.querySelector<HTMLElement>('#diff-wrap-toggle[aria-pressed="false"]')?.click();
  } });
  const caption = document.querySelector<HTMLElement>('[data-tour-caption]');
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let paused = false;
  let onScreen = false;
  let run = 0;
  let step = 0;
  const live = (id: number) => id === run && !paused && onScreen;
  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const doc = () => buffer.active().contentDocument;
  const strip = (f: HTMLIFrameElement) => f.contentDocument?.querySelector<HTMLElement>('nav[aria-label="Repository sections"]');

  const buttons = new Map<TourStep['part'], HTMLButtonElement>();
  // Real times vary with the window and the network, so each step fills its share of the line over an estimate and the
  // next step picks up from wherever the fill got to.
  const estimate = (s: TourStep) => s.acts.filter((act) => !('phone' in act) || win.clientWidth < 768).reduce((ms, act) => ms + act.ms + ('view' in act ? 200 : 'type' in act ? 1500 : 1000), 1600);
  const fillOf = (part: TourStep['part']) => buttons.get(part)?.querySelector<HTMLElement>('i');
  // As a scaleX, not the computed matrix: browsers can't animate from a matrix with a zero scale.
  const filled = (el: HTMLElement) => `scaleX(${new DOMMatrix(getComputedStyle(el).transform).a})`;
  const setFill = (el: HTMLElement | null | undefined, to: number, ms = 0) => {
    if (!el) return;
    const from = ms ? filled(el) : `scaleX(${to})`;
    el.style.transition = 'none';
    el.style.transform = from;
    if (!ms) return;
    void el.offsetWidth;
    el.style.transition = `transform ${ms}ms linear`;
    el.style.transform = `scaleX(${to})`;
  };
  const freeze = () => { const el = fillOf(TOUR[step].part); if (el) { el.style.transform = filled(el); el.style.transition = 'none'; } };
  const showProgress = () => {
    const { part } = TOUR[step];
    const parts = Object.keys(PARTS) as TourStep['part'][];
    parts.forEach((p) => { if (p !== part) setFill(fillOf(p), parts.indexOf(p) < parts.indexOf(part) ? 1 : 0); });
    const steps = TOUR.filter((s) => s.part === part);
    const total = steps.reduce((ms, s) => ms + estimate(s), 0);
    const done = steps.slice(0, steps.indexOf(TOUR[step]) + 1).reduce((ms, s) => ms + estimate(s), 0);
    setFill(fillOf(part), done / total, estimate(TOUR[step]));
  };
  let said = 0;
  const say = async (part: TourStep['part']) => {
    buttons.forEach((b, name) => (name === part ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    const text = PARTS[part];
    if (!caption || (caption.textContent === text && caption.classList.contains('is-shown'))) { said += 1; return; }
    const id = ++said;
    if (caption.classList.contains('is-shown')) { caption.classList.remove('is-shown'); await sleep(200); }
    if (id !== said) return;
    caption.textContent = text;
    caption.classList.add('is-shown');
  };
  const click = (el: HTMLElement) => {
    pointer.querySelector('svg')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(.8)' }, { transform: 'scale(1)' }], { duration: 220 });
    el.animate({ opacity: [1, .5, 1] }, { duration: 260 });
  };
  const spot = { x: win.clientWidth * .5, y: win.clientHeight * .6 };
  const place = () => { pointer.style.transform = `translate(${spot.x}px, ${spot.y}px)`; };
  // Brings an element into sight and, with `aim`, the pointer onto it, as one movement: the page, the tab strip and the
  // pointer share a clock, so the pointer heads for where the element will end up and never corrects itself afterwards.
  // Eased by hand because el.scrollIntoView would also scroll the page around the hero.
  const reach = (el: HTMLElement, id: number, aim?: 'link' | 'button') => new Promise<void>((resolve) => {
    const view = buffer.active().contentWindow;
    if (!view) return resolve();
    const h = view.innerHeight, r = el.getBoundingClientRect();
    const y0 = view.scrollY, end = view.document.documentElement.scrollHeight - h;
    let y1 = y0;
    // A link that is visible from the top is clicked there, since the page it opens starts at the top too.
    if (aim === 'link' && y0 + r.bottom <= h - 60) y1 = 0;
    // Otherwise the page moves only as far as it must, leaving what comes before the element in sight above it.
    else if (r.top < 40) y1 = Math.max(0, y0 + r.top - 80);
    else if (r.bottom > h - 60) y1 = Math.min(end, y0 + r.bottom - h * (aim ? .82 : .7));
    // The section tabs run past the window's side, on phones most of them.
    const nav = strip(buffer.active());
    const tabs = nav?.contains(el) ? nav : null;
    const x0 = tabs?.scrollLeft ?? 0;
    let x1 = x0;
    if (tabs && (r.left < 30 || r.right > tabs.clientWidth - 50)) x1 = Math.min(tabs.scrollWidth - tabs.clientWidth, Math.max(0, x0 + r.left - (tabs.clientWidth - r.width) / 2));

    const from = { ...spot };
    const target = () => {
      // A wrapped link is clicked on its first line; its middle can be a gap.
      const w = win.getBoundingClientRect(), f = frame.getBoundingClientRect(), b = el.getClientRects()[0] ?? r;
      const scale = f.width / view.innerWidth;
      return {
        x: f.left - w.left + scale * (b.left + Math.min(b.width / 2, 60) - (x1 - (tabs?.scrollLeft ?? 0))),
        y: f.top - w.top + scale * (b.top + b.height / 2 - 2 - (y1 - view.scrollY)),
      };
    };
    const first = target();
    const travel = aim ? Math.hypot(first.x - from.x, first.y - from.y) : 0;
    const scroll = Math.max(Math.abs(y1 - y0), Math.abs(x1 - x0));
    if (travel < 2 && scroll < 2) return resolve();
    const ms = Math.min(1000, Math.max(travel ? 420 + travel * .6 : 0, scroll ? 400 + scroll * .5 : 0));
    const t0 = performance.now();
    const tick = (t: number) => {
      if (!live(id)) return resolve();
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      const e = k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      if (y1 !== y0) view.scrollTo({ top: y0 + (y1 - y0) * e, behavior: 'instant' });
      if (tabs && x1 !== x0) tabs.scrollTo({ left: x0 + (x1 - x0) * e, behavior: 'instant' });
      if (aim) {
        const to = target();
        const dx = to.x - from.x, dy = to.y - from.y;
        const bow = .3 * e * (1 - e);
        spot.x = Math.min(win.clientWidth - 16, Math.max(4, from.x + dx * e - dy * bow));
        spot.y = Math.min(win.clientHeight - 16, Math.max(4, from.y + dy * e + dx * bow));
        place();
      }
      if (k < 1) requestAnimationFrame(tick); else resolve();
    };
    requestAnimationFrame(tick);
  });
  // The hash is made absolute because a bare one would resolve against this page and load it inside the window.
  const setHash = async (d: Document, hash: string) => {
    const change = () => new Promise<void>((done) => {
      d.defaultView?.addEventListener('hashchange', () => done(), { once: true });
      setTimeout(done, 300);
      d.location.replace(new URL(`#${hash}`, d.location.href).href);
    });
    if (d.startViewTransition) await d.startViewTransition(change).finished.catch(() => {}); else await change();
  };

  const at = (s: TourStep) => {
    const here = buffer.active().contentWindow?.location;
    return !!here && `${here.pathname}${here.search}`.endsWith(`/${s.page}`);
  };
  // The code pages remember open folders, and the tour opens one on every lap.
  const closeFolders = () => { const d = doc(); if (d) d.cookie = 'cz_tree_open=; path=/demo/app; max-age=0'; };
  // Opens the next page through its link here. It loads while the pointer travels, so the click answers at once.
  const follow = async (to: number, id: number) => {
    const s = TOUR[to];
    if (to === 0) closeFolders();
    const link = doc() && findIn(doc() as Document, s.link ?? `a[href="${s.page}"]`);
    let clicked = () => {};
    const linkClicked = new Promise<void>((r) => { clicked = r; });
    const opened = buffer.load(`/demo/app/${s.page}`, async (next) => {
      await linkClicked;
      // The tab strip keeps its place across the change, or the tab would jump away from the pointer that clicked it.
      const before = strip(buffer.active()), after = strip(next);
      if (before && after) after.scrollLeft = before.scrollLeft;
    });
    if (link) {
      await reach(link, id, 'link'); if (!live(id)) return;
      await sleep(140); if (!live(id)) return;
      click(link);
      await sleep(120); if (!live(id)) return;
    }
    if (TOUR[to].part !== TOUR[step].part) setFill(fillOf(TOUR[to].part), 0);
    step = to;
    showProgress();
    clicked();
    void say(s.part);
    await opened;
  };
  const tour = async (id: number, jumped: boolean) => {
    // Resumed after the visitor wandered off, or before the first page has loaded. A jump always loads, which also
    // cancels a page change still under way.
    if (step === 0) closeFolders();
    if (jumped || !at(TOUR[step])) await buffer.load(`/demo/app/${TOUR[step].page}`);
    if (!live(id)) return;
    void say(TOUR[step].part);
    showProgress();
    pointer.style.opacity = '1';
    await sleep(400);
    while (live(id)) {
      for (const act of TOUR[step].acts) {
        const d = doc();
        const el = d && findIn(d, 'view' in act ? act.view : 'press' in act ? act.press : 'type' in act ? act.type : act.set);
        if (!d || !el) continue;
        // Resuming runs a step's acts again, and a second press would close what the first one opened.
        if ('press' in act && el.closest('[aria-expanded]')?.getAttribute('aria-expanded') === 'true') continue;
        await reach(el, id, 'view' in act ? undefined : 'button'); if (!live(id)) return;
        if (!('view' in act)) {
          await sleep(140); if (!live(id)) return;
          click(el);
          await sleep(120); if (!live(id)) return;
          if ('press' in act) el.click();
          else if ('set' in act) await setHash(d, act.hash);
          else {
            // Typed without focusing the field, which would take the keyboard away from the visitor.
            const field = el as HTMLInputElement;
            for (let i = 1; i <= act.text.length; i++) {
              field.value = act.text.slice(0, i);
              field.dispatchEvent(new Event('input', { bubbles: true }));
              await sleep(80); if (!live(id)) return;
            }
          }
          if (!live(id)) return;
        }
        await sleep(act.ms); if (!live(id)) return;
      }
      await follow((step + 1) % TOUR.length, id); if (!live(id)) return;
      await sleep(150);
    }
  };
  const start = (jumped = false) => { if (paused || !onScreen) return; run += 1; win.classList.add('is-touring'); void tour(run, jumped); };
  const stop = () => { run += 1; pointer.style.opacity = '0'; freeze(); };
  place();

  const jump = (part: TourStep['part']) => {
    stop();
    step = TOUR.findIndex((s) => s.part === part);
    void say(part);
    showProgress();
    setFill(fillOf(part), 0);
    if (paused) void buffer.load(`/demo/app/${TOUR[step].page}`); else start(true);
  };
  (Object.keys(PARTS) as TourStep['part'][]).forEach((part) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<i></i><span>${part}</span>`;
    b.addEventListener('click', () => jump(part));
    buttons.set(part, b);
  });
  document.querySelector('[data-tour-parts]')?.append(...buttons.values());

  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    paused = !paused;
    toggle.setAttribute('aria-pressed', String(paused));
    const label = toggle.querySelector('[data-tour-label]');
    if (label) label.textContent = paused ? 'Resume tour' : 'Pause tour';
    win.classList.toggle('is-touring', !paused);
    if (paused) stop(); else start();
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => { if (e.matches && !paused) toggle.click(); });
  new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen) start(); else stop();
  }, { threshold: 0.3 }).observe(win);
}

// /demo: the index loads screens into the live window, follows navigation inside it, and filters.
function wireDemoBrowser() {
  const root = document.querySelector<HTMLElement>('[data-demo-browser]');
  if (!root) return;
  const frame = root.querySelector<HTMLIFrameElement>('[data-db-frame]');
  const open = root.querySelector<HTMLAnchorElement>('[data-window-open]');
  const nowTitle = root.querySelector<HTMLElement>('[data-db-now-title]');
  const nowRoute = root.querySelector<HTMLElement>('[data-db-now-route]');
  const links = Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-db-screen]'));
  const wide = window.matchMedia('(min-width: 901px)');
  const indexPanel = root.querySelector<HTMLElement>('#db-index');
  const sheetOpeners = Array.from(root.querySelectorAll<HTMLElement>('[data-db-sheet]'));
  const sheet = indexPanel ? bottomSheet(indexPanel, '(max-width: 900px)', 'Screens', sheetOpeners) : null;
  // Wherever the frame lands, including links inside the mocks, the index follows.
  const buffer = frame ? bufferedFrame(frame, { shown: (f) => {
    const file = f.contentWindow?.location.pathname.split('/').pop() ?? '';
    mark(file.endsWith('.html') ? file : `${file}.html`);
    if (open && f.contentWindow) open.href = f.contentWindow.location.href;
  } }) : null;
  const mark = (file: string) => {
    const hit = links.find((a) => a.dataset.dbScreen === file);
    if (!hit) return;
    links.forEach((a) => (a === hit ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    if (nowTitle) nowTitle.textContent = hit.dataset.dbTitle ?? '';
    if (nowRoute) nowRoute.textContent = hit.dataset.dbRoute ?? '';
    if (open) open.href = `/demo/app/${file}`;
    // replaceState, not pushState: the frame's own navigations already give Back/Forward their steps.
    const url = new URL(location.href);
    url.searchParams.set('screen', file.replace(/\.html$/, ''));
    history.replaceState(null, '', url);
    // Scroll only the index; scrollIntoView would also scroll the page to it.
    const index = root.querySelector<HTMLElement>('.db-index');
    if (index && wide.matches) {
      const y = hit.offsetTop;
      if (y < index.scrollTop + 60 || y > index.scrollTop + index.clientHeight - 60) index.scrollTop = y - index.clientHeight / 3;
    }
  };
  links.forEach((a) =>
    a.addEventListener('click', (e) => {
      if (!frame || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      void buffer?.load(a.getAttribute('href') ?? '');
      mark(a.dataset.dbScreen ?? '');
      // Below 900px the list is a bottom sheet: close it and bring the window into view (61px clears the site nav).
      if (!wide.matches) {
        sheet?.close();
        window.scrollTo({ top: root.getBoundingClientRect().top + window.scrollY - 61 });
      }
    }),
  );
  // A shared /demo?screen=… link opens on that screen.
  const wanted = new URLSearchParams(location.search).get('screen');
  if (wanted && frame && links.some((a) => a.dataset.dbScreen === `${wanted}.html`)) {
    void buffer?.load(`/demo/app/${wanted}.html`);
    mark(`${wanted}.html`);
  }
  const collapse = root.querySelector<HTMLButtonElement>('[data-db-collapse]');
  collapse?.addEventListener('click', () => {
    const hide = root.classList.toggle('is-collapsed');
    collapse.setAttribute('aria-expanded', String(!hide));
    collapse.setAttribute('aria-label', hide ? 'Show the screen list' : 'Hide the screen list');
  });
  const filter = root.querySelector<HTMLInputElement>('[data-db-filter]');
  const empty = root.querySelector<HTMLElement>('[data-db-empty]');
  filter?.addEventListener('input', () => {
    const q = filter.value.trim().toLowerCase();
    let shown = 0;
    root.querySelectorAll<HTMLElement>('[data-db-group]').forEach((g) => {
      let any = false;
      g.querySelectorAll<HTMLAnchorElement>('[data-db-screen]').forEach((a) => {
        const hit = !q || `${a.dataset.dbTitle} ${a.dataset.dbRoute}`.toLowerCase().includes(q);
        (a.parentElement as HTMLElement).hidden = !hit;
        if (hit) { any = true; shown++; }
      });
      g.hidden = !any;
    });
    if (empty) empty.hidden = shown > 0;
  });
}

function wireMenu() {
  document.querySelectorAll<HTMLDetailsElement>('.nav-menu').forEach((menu) => {
    menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { menu.open = false; }));
    document.addEventListener('click', (e) => { if (!menu.contains(e.target as Node)) menu.open = false; });
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary')?.focus(); }
    });
  });
}

// The closing diagram plays each time it comes into view, and resets only once fully off screen
// so it never jumps back while partly visible.
// There is one diagram per layout; the hidden one never intersects, so it waits in its start state until shown.
function wireCtaDiagram() {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll<SVGElement>('.cta-net').forEach((diagram) => {
    diagram.dataset.anim = 'ready';
    new IntersectionObserver((entries) => {
      const ratio = entries[entries.length - 1].intersectionRatio;
      if (ratio >= 0.6 && diagram.dataset.anim !== 'play') diagram.dataset.anim = 'play';
      else if (ratio === 0) diagram.dataset.anim = 'ready';
    }, { threshold: [0, 0.6] }).observe(diagram);
  });
}

type Step = readonly [el: HTMLElement, at: number];
interface Story { prepare?(doc: Document): Promise<void>; reset(doc: Document): void; play(doc: Document): void }
const shown = (el: Element | null | undefined): el is HTMLElement => !!el && el.getBoundingClientRect().height > 0;
const seq = (els: Element[], start: number, gap: number): Step[] => els.filter(shown).map((el, i) => [el, start + i * gap] as const);
const endOf = (steps: Step[], fallback: number) => (steps.length ? steps[steps.length - 1][1] : fallback);
const ease = 'cubic-bezier(.16, 1, .3, 1)';

// A story that fades and lifts the given elements in, in order.
const reveal = (steps: (doc: Document) => Step[]): Story => ({
  reset: (doc) => steps(doc).forEach(([el]) => { el.style.transition = 'none'; el.style.opacity = '0'; el.style.transform = 'translateY(10px)'; }),
  play: (doc) => {
    const at = steps(doc);
    requestAnimationFrame(() => at.forEach(([el, delay]) => {
      el.style.transition = `opacity .5s ease ${delay}ms, transform .5s ${ease} ${delay}ms`;
      el.style.opacity = '1';
      el.style.transform = 'none';
    }));
  },
});

// The pull request's merge box steps through the states a real review passes through, rewritten in place so the
// frame's trimmed height never changes: changes requested, then waiting on the re-review, then ready to merge.
type Merge = 'changes' | 'pending' | 'ready';
const TONES = {
  changes: ['bg-destructive/10', 'bg-destructive-fill text-destructive-fill-foreground', 'text-destructive'],
  pending: ['bg-warning/10', 'bg-warning text-warning-foreground', 'text-warning'],
  ready: ['bg-success/10', 'bg-success-fill text-success-fill-foreground', 'text-success'],
} as const;
const TONE_CLASSES = Object.values(TONES).flatMap((t) => t.join(' ').split(' '));
const ALERT_ICON = '<circle cx="12" cy="12" r="9"></circle><path d="M12 8v4M12 16h.01"></path>';
const waitRow = (text: string) => `<svg class="text-warning shrink-0" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">${ALERT_ICON}</svg><span class="flex-1">${text}</span>`;
const mergeBox = (doc: Document) => Array.from(doc.querySelectorAll<HTMLElement>('section')).find((sec) => {
  const h3 = sec.querySelector('h3');
  return shown(sec) && !!h3 && (h3.dataset.czTitle !== undefined || /Ready to merge/.test(h3.textContent ?? ''));
});

function setMerge(box: HTMLElement, state: Merge, checksDone: boolean) {
  const header = box.querySelector('header');
  const icon = header?.querySelector<HTMLElement>('span');
  const h3 = header?.querySelector('h3');
  const note = header?.querySelector('p');
  if (!header || !icon || !h3 || !note) return;
  if (h3.dataset.czTitle === undefined) {
    h3.dataset.czTitle = h3.textContent ?? '';
    note.dataset.czNote = note.textContent ?? '';
    icon.dataset.czIcon = icon.querySelector('svg')?.innerHTML ?? '';
    box.querySelectorAll<HTMLElement>('ul > li').forEach((li) => { li.dataset.czRow = li.innerHTML; });
  }
  const [bg, fill, text] = TONES[state];
  [header, icon, h3].forEach((el) => { el.classList.remove(...TONE_CLASSES); el.style.transition = 'background-color .4s, color .4s'; });
  header.classList.add(bg);
  icon.classList.add(...fill.split(' '));
  h3.classList.add(text);
  const title = h3.dataset.czTitle ?? '';
  if (state === 'ready') h3.textContent = title;
  else h3.textContent = state === 'changes' ? 'Changes requested' : 'Review required';
  note.textContent = state === 'changes' ? 'review-bot asked for changes, so merging is blocked.'
    : state === 'pending' ? 'The fix is pushed. Waiting for review-bot to look again.' : note.dataset.czNote ?? '';
  const svg = icon.querySelector('svg');
  if (svg) svg.innerHTML = state === 'ready' ? icon.dataset.czIcon ?? '' : ALERT_ICON;
  box.querySelectorAll<HTMLElement>('ul > li').forEach((li) => {
    const row = li.dataset.czRow ?? '';
    if (/review/i.test(row)) {
      li.innerHTML = state === 'ready' ? row : waitRow(state === 'changes' ? 'Changes requested by review-bot' : 'Waiting for review-bot to re-review');
    } else if (/required checks/i.test(row)) {
      li.innerHTML = state === 'pending' && !checksDone ? waitRow('Checks running on the fix') : row;
    }
  });
  const footer = box.querySelector<HTMLElement>('footer');
  if (footer) { footer.style.transition = 'opacity .4s'; footer.style.opacity = state === 'ready' ? '' : '.4'; }
}

// Timed steps for a state-based story; cancelled on reset so a story left mid-way never lands late.
function timeline() {
  let ids: number[] = [];
  return {
    clear: () => { ids.forEach(clearTimeout); ids = []; },
    at: (ms: number, fn: () => void) => { ids.push(window.setTimeout(fn, ms)); },
  };
}

const reviewTimes = timeline();
const reviewStory: Story = {
  reset: (doc) => {
    reviewTimes.clear();
    const talk = Array.from(doc.querySelectorAll<HTMLElement>('#pr-timeline > li')).filter(shown);
    talk.forEach((li, i) => { li.style.transition = 'none'; li.style.opacity = i === 0 ? '' : '.25'; });
    const box = mergeBox(doc);
    if (box) setMerge(box, 'changes', false);
  },
  play: (doc) => {
    const talk = Array.from(doc.querySelectorAll<HTMLElement>('#pr-timeline > li')).filter(shown);
    const box = mergeBox(doc);
    const arrive = (li: HTMLElement | undefined) => { if (li) { li.style.transition = 'opacity .25s ease'; li.style.opacity = ''; } };
    const after = reviewTimes.at;
    after(400, () => { arrive(talk[1]); if (box) setMerge(box, 'pending', false); });
    after(850, () => { if (box) setMerge(box, 'pending', true); });
    after(1300, () => { talk.slice(2).forEach(arrive); if (box) setMerge(box, 'ready', true); });
  },
};

// A new image version is pushed: the tags stop at v0.4.0, a v0.4.1 row arrives publishing, then becomes the latest
// tag and the pull command follows it. The tags card keeps its full height so the frame never changes size.
const PUBLISHING = '<span class="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.2-8.6"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur=".9s" repeatCount="indefinite"/></path></svg>Publishing</span>';
const packageTimes = timeline();
function packageParts(doc: Document) {
  const tags = doc.querySelector<HTMLElement>('section:has(#tags-heading)');
  const rows = tags ? Array.from(tags.querySelectorAll<HTMLElement>('tbody tr')) : [];
  const badges = (row?: HTMLElement) => row?.querySelector<HTMLElement>('th div') ?? row?.querySelector<HTMLElement>('th');
  const header = doc.querySelector<HTMLElement>('[data-cz-version]') ?? Array.from(doc.querySelectorAll<HTMLElement>('span.font-mono')).find((el) => el.textContent === 'v0.4.1' && el.parentElement?.textContent?.includes('latest'));
  const pin = Array.from(doc.querySelectorAll<HTMLElement>('p span.font-mono')).find((el) => el.dataset.czPin !== undefined || el.textContent?.startsWith('cloudzilla-server@'));
  const pullsHead = Array.from(doc.querySelectorAll<HTMLElement>('span')).find((el) => /^[\d,]+ pulls$/.test(el.textContent?.trim() ?? ''));
  const pullsCell = rows[0]?.querySelectorAll<HTMLElement>('td')[2];
  return { tags, rows, newest: rows[0], prev: rows[1], badges, count: tags?.querySelector<HTMLElement>('header span'), cmd: doc.querySelector<HTMLInputElement>('#pull-cmd'), header, pin, pullsHead, pullsCell };
}
// After the release lands, the new tag's pull count and the package total tick up to their real values.
const PULLS_BEHIND = 3;
function setPulls(doc: Document, behind: number, flash = false) {
  const { pullsHead, pullsCell } = packageParts(doc);
  const show = (el: HTMLElement | undefined, suffix: string) => {
    if (!el) return;
    if (el.dataset.czPulls === undefined) el.dataset.czPulls = (el.textContent ?? '').replace(/[^\d]/g, '');
    el.textContent = `${(Number(el.dataset.czPulls) - behind).toLocaleString('en-US')}${suffix}`;
    if (flash) {
      el.style.transition = 'none';
      el.style.color = 'hsl(150 58% 42%)';
      requestAnimationFrame(() => { el.style.transition = 'color .6s ease'; el.style.color = ''; });
    }
  };
  show(pullsHead, ' pulls');
  show(pullsCell, '');
}
function setPackage(doc: Document, state: 'before' | 'publishing' | 'after') {
  const { tags, newest, prev, badges, count, cmd, header, pin } = packageParts(doc);
  if (!tags || !newest) return;
  const tag = badges(newest);
  if (tag && tag.dataset.czBadges === undefined) {
    tag.dataset.czBadges = tag.innerHTML;
    if (cmd) cmd.dataset.czCmd = cmd.value;
    if (header) header.dataset.czVersion = header.textContent ?? '';
    if (pin) pin.dataset.czPin = pin.textContent ?? '';
  }
  newest.style.display = state === 'before' ? 'none' : '';
  newest.style.transition = 'opacity .5s ease';
  newest.style.opacity = state === 'before' ? '0' : '1';
  // The spinner sits in the digest cell, which is wider than it, so no column changes width mid-story.
  const digest = newest.querySelector<HTMLElement>('td');
  if (digest && digest.dataset.czDigest === undefined) digest.dataset.czDigest = digest.innerHTML;
  if (digest) digest.innerHTML = state === 'publishing' ? PUBLISHING : digest.dataset.czDigest ?? '';
  newest.querySelectorAll<HTMLElement>('td').forEach((td) => { td.style.transition = 'opacity .5s ease'; td.style.opacity = state === 'after' || (state === 'publishing' && td === digest) ? '' : '0'; });
  if (tag) tag.innerHTML = state === 'after' ? tag.dataset.czBadges ?? '' : tag.querySelector('code')?.outerHTML ?? '';
  // v0.4.0 wears the 'latest' badge until v0.4.1 lands, in the same wrapping row the real badges use.
  const prevCell = prev?.querySelector<HTMLElement>('th');
  if (prevCell) {
    if (prevCell.dataset.czCell === undefined) prevCell.dataset.czCell = prevCell.innerHTML;
    const code = prevCell.querySelector('code')?.outerHTML ?? '';
    prevCell.innerHTML = state === 'after' ? prevCell.dataset.czCell
      : `<div class="flex flex-wrap items-center gap-1.5">${code}${code.replace(/>[^<]*<\/code>$/, '>latest</code>')}</div>`;
  }
  if (count) count.textContent = state === 'after' ? '4' : '3';
  setPulls(doc, state === 'after' ? 0 : PULLS_BEHIND);
  if (header) { header.style.transition = 'color .4s'; header.textContent = state === 'after' ? header.dataset.czVersion ?? '' : 'v0.4.0'; }
  const prevDigest = prev?.querySelector('td span.font-mono')?.textContent?.trim();
  if (pin && prevDigest) pin.textContent = state === 'after' ? pin.dataset.czPin ?? '' : `cloudzilla-server@${prevDigest}`;
  if (cmd?.dataset.czCmd) {
    cmd.value = state === 'after' ? cmd.dataset.czCmd : cmd.dataset.czCmd.replace(/:v0\.4\.1$/, ':v0.4.0');
    cmd.style.transition = 'box-shadow .4s ease';
    cmd.style.boxShadow = '';
  }
}
const packagesStory: Story = {
  reset: (doc) => {
    packageTimes.clear();
    const { tags } = packageParts(doc);
    if (!tags) return;
    // Measured in the finished state on every reset, since fonts and frame width can settle after the first one.
    tags.style.height = '';
    setPackage(doc, 'after');
    tags.style.height = `${tags.offsetHeight}px`;
    setPackage(doc, 'before');
  },
  play: (doc) => {
    packageTimes.at(500, () => setPackage(doc, 'publishing'));
    packageTimes.at(1400, () => {
      setPackage(doc, 'after');
      const cmd = doc.querySelector<HTMLInputElement>('#pull-cmd');
      if (cmd) { cmd.style.boxShadow = '0 0 0 3px hsl(150 58% 45% / .35)'; packageTimes.at(1000, () => { cmd.style.boxShadow = ''; }); }
      setPulls(doc, PULLS_BEHIND);
    });
    for (let i = PULLS_BEHIND - 1; i >= 0; i--) packageTimes.at(1900 + (PULLS_BEHIND - 1 - i) * 300, () => setPulls(doc, i, true));
  },
};

// An admin sets up SAML: the identity provider details are typed in (the page's own hint follows each keystroke),
// the settings are saved, and the switch turns on with the metadata link. The header keeps its first height, since
// the hint gets shorter as fields fill in.
const SAML_VALUES: [string, string][] = [
  ['saml_entity_id', 'https://git.example.com/auth/saml/metadata'],
  ['saml_sso_url', 'https://idp.example.com/sso/saml'],
  ['saml_acs_url', 'https://git.example.com/auth/saml/callback'],
  ['saml_idp_cert', 'MIIDdzCCAl+gAwIBAgIEb2QwDQYJKoZIhvcNAQELBQAwbDEQMA4GA1UEBhMHVW5rbm93bjEQMA4GA1UE'],
];
const ssoTimes = timeline();
function samlParts(doc: Document) {
  const field = (id: string) => doc.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null;
  const head = doc.getElementById('saml-switch')?.closest<HTMLElement>('.border-b');
  return { field, head, switchBox: doc.getElementById('saml-switch'), toggle: doc.getElementById('saml_enabled') as HTMLInputElement | null, hint: doc.getElementById('saml-switch-needs'), metadata: doc.getElementById('saml-metadata'), save: doc.querySelector<HTMLElement>('[data-sso-save][form="sso-saml-form"]') };
}
// A pointer drawn inside the frame, so the admin's clicks read like a screen recording of the real page.
const POINTER = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 2l13 7.2-5.6 1.4-2.7 5.2z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
function pointer(doc: Document) {
  let el = doc.getElementById('cz-pointer');
  if (!el) {
    el = doc.createElement('div');
    el.id = 'cz-pointer';
    el.innerHTML = POINTER;
    el.style.cssText = 'position:absolute;left:0;top:0;z-index:50;pointer-events:none;opacity:0;transition:transform .32s cubic-bezier(.4,0,.2,1),opacity .2s ease';
    doc.body.append(el);
  }
  const zoom = parseFloat(doc.body.style.zoom) || 1;
  const moveTo = (target: Element | null | undefined, dx = 0.5) => {
    if (!target || !el) return;
    const r = target.getBoundingClientRect();
    el.style.opacity = '1';
    el.style.transform = `translate(${(r.left + Math.min(r.width * dx, 28)) / zoom}px, ${(r.top + r.height / 2 - 2) / zoom}px)`;
  };
  const click = () => {
    const svg = el?.querySelector('svg');
    if (!svg) return;
    svg.animate([{ transform: 'scale(1)' }, { transform: 'scale(.8)' }, { transform: 'scale(1)' }], { duration: 220 });
  };
  const park = () => { if (el) { el.style.transition = 'none'; el.style.opacity = '0'; el.style.transform = `translate(${doc.body.clientWidth * 0.7}px, ${doc.body.clientHeight * 0.85}px)`; requestAnimationFrame(() => { if (el) el.style.transition = 'transform .32s cubic-bezier(.4,0,.2,1),opacity .2s ease'; }); } };
  return { moveTo, click, park };
}

// The admin tab bar switches between Users, Audit log and Single sign-on. The other two pages' content is fetched once
// and mounted beside the SSO content; the frame is held at the SSO height, so taller pages are cut off like a viewport.
type AdminTab = 'users' | 'audit' | 'sso';
const ADMIN_PAGES: Record<Exclude<AdminTab, 'sso'>, string> = { users: 'admin_users.html', audit: 'audit_log.html' };
// Columns each tab keeps, so its table fits the frame instead of being sliced at the right edge. The tabs are only
// glimpsed, so they need to scan, not be complete; the demo pages themselves keep every column.
const ADMIN_COLUMNS: Record<Exclude<AdminTab, 'sso'>, { wide: string[]; narrow: string[] }> = {
  users: { wide: ['User', 'Email', 'Role', 'Status'], narrow: ['User', 'Role', 'Status'] },
  audit: { wide: ['Time', 'Actor', 'Action'], narrow: ['Actor', 'Action'] },
};
function keepColumns(panel: HTMLElement, keep: string[]) {
  panel.querySelectorAll('table').forEach((table) => {
    const heads = Array.from(table.querySelectorAll('thead th'));
    const drop = heads.map((th, i) => (keep.includes((th.textContent ?? '').replace(/[^A-Za-z0-9 -]/g, '').trim()) ? -1 : i)).filter((i) => i >= 0);
    table.querySelectorAll('tr').forEach((tr) => drop.forEach((i) => { const cell = tr.children[i] as HTMLElement | undefined; if (cell) cell.style.display = 'none'; }));
  });
}
const ADMIN_HREF: Record<AdminTab, string> = { users: 'admin_users.html', audit: 'audit_log.html', sso: 'sso_settings.html' };
async function mountAdminTabs(doc: Document) {
  const root = doc.querySelector<HTMLElement>('nav[aria-label="Admin sections"]')?.parentElement;
  if (!root || root.dataset.czTabs) return;
  root.dataset.czTabs = 'loading';
  Array.from(root.children).forEach((el) => { if (el.tagName !== 'NAV') (el as HTMLElement).dataset.czPanel = 'sso'; });
  for (const [tab, page] of Object.entries(ADMIN_PAGES)) {
    try {
      const html = await (await fetch(`/demo/app/${page}`)).text();
      const src = new DOMParser().parseFromString(html, 'text/html').querySelector('nav[aria-label="Admin sections"]')?.parentElement;
      Array.from(src?.children ?? []).filter((el) => el.tagName !== 'NAV' && el.tagName !== 'SCRIPT' && el.tagName !== 'DIALOG').forEach((el) => {
        const node = doc.importNode(el, true) as HTMLElement;
        node.dataset.czPanel = tab;
        node.style.display = 'none';
        // Without its scroller, a wide table is clipped like the rest of the page instead of shrinking the frame.
        [node, ...Array.from(node.querySelectorAll<HTMLElement>('*'))].forEach((n) => {
          const scrollers = Array.from(n.classList).filter((c) => /(^|:)overflow(-[xy])?-(auto|scroll)$/.test(c));
          if (scrollers.length) { n.classList.remove(...scrollers); n.style.overflow = 'hidden'; }
        });
        const cols = ADMIN_COLUMNS[tab as Exclude<AdminTab, 'sso'>];
        keepColumns(node, doc.documentElement.clientWidth < 480 ? cols.narrow : cols.wide);
        root.append(node);
      });
    } catch { /* the walkthrough falls back to the SSO page alone */ }
  }
  root.dataset.czTabs = 'ready';
}
function setAdminTab(doc: Document, tab: AdminTab) {
  const nav = doc.querySelector('nav[aria-label="Admin sections"]');
  nav?.querySelectorAll<HTMLAnchorElement>('a').forEach((a) => {
    const on = a.getAttribute('href') === ADMIN_HREF[tab];
    a.classList.toggle('border-foreground', on); a.classList.toggle('text-foreground', on); a.classList.toggle('font-medium', on);
    a.classList.toggle('border-transparent', !on); a.classList.toggle('text-muted-foreground', !on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  doc.querySelectorAll<HTMLElement>('[data-cz-panel]').forEach((el) => { el.style.display = el.dataset.czPanel === tab ? '' : 'none'; });
}
const adminTabLink = (doc: Document, tab: AdminTab) => doc.querySelector(`nav[aria-label="Admin sections"] a[href="${ADMIN_HREF[tab]}"]`);

const ssoStory: Story = {
  prepare: mountAdminTabs,
  reset: (doc) => {
    ssoTimes.clear();
    const { field, head, toggle, hint, metadata, save } = samlParts(doc);
    SAML_VALUES.forEach(([id]) => { const f = field(id); if (f) { f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); } });
    if (toggle) { toggle.checked = false; toggle.disabled = true; }
    if (hint) hint.style.display = '';
    if (head) { head.style.minHeight = ''; head.style.minHeight = `${head.offsetHeight}px`; }
    const root = doc.querySelector<HTMLElement>('nav[aria-label="Admin sections"]')?.parentElement;
    if (root) {
      setAdminTab(doc, 'sso');
      root.style.height = '';
      root.style.height = `${root.offsetHeight}px`;
      root.style.overflow = 'hidden';
      if (root.dataset.czTabs === 'ready') setAdminTab(doc, 'users');
    }
    metadata?.classList.add('hidden');
    metadata?.classList.remove('inline-flex');
    if (save) { save.style.transition = 'transform .15s ease'; save.style.transform = ''; }
    pointer(doc).park();
  },
  play: (doc) => {
    const { field, toggle, hint, metadata, save } = samlParts(doc);
    const cursor = pointer(doc);
    let t = 200;
    if (doc.querySelector('[data-cz-tabs="ready"]')) {
      t += 300;
      ssoTimes.at(t, () => cursor.moveTo(adminTabLink(doc, 'audit')));
      t += 350;
      ssoTimes.at(t, () => { cursor.click(); setAdminTab(doc, 'audit'); });
      t += 500;
      ssoTimes.at(t, () => cursor.moveTo(adminTabLink(doc, 'sso')));
      t += 350;
      ssoTimes.at(t, () => { cursor.click(); setAdminTab(doc, 'sso'); });
      t += 250;
    }
    SAML_VALUES.forEach(([id, value]) => {
      const f = field(id);
      if (!f) return;
      ssoTimes.at(t, () => cursor.moveTo(f, 0));
      t += 350;
      ssoTimes.at(t, () => cursor.click());
      t += 80;
      // Long values type their first stretch, then complete, so the certificate doesn't take the whole story.
      const typed = Math.min(value.length, 32);
      for (let i = 1; i <= typed; i++) {
        ssoTimes.at(t, () => { f.value = value.slice(0, i === typed ? value.length : i); f.dispatchEvent(new Event('input', { bubbles: true })); });
        t += 8;
      }
      t += 60;
    });
    ssoTimes.at(t, () => cursor.moveTo(save));
    t += 350;
    ssoTimes.at(t, () => { cursor.click(); if (save) save.style.transform = 'scale(.96)'; });
    t += 150;
    ssoTimes.at(t, () => {
      // Saved: the page's 'ready to save' ring comes off and the switch can be turned on.
      if (save) { save.style.transform = ''; save.classList.remove('ring-2', 'ring-switch', 'ring-offset-2', 'ring-offset-card'); }
      if (hint) hint.style.display = 'none';
      if (toggle) toggle.disabled = false;
    });
    t += 200;
    ssoTimes.at(t, () => cursor.moveTo(toggle?.nextElementSibling));
    t += 350;
    ssoTimes.at(t, () => {
      cursor.click();
      if (toggle) toggle.checked = true;
      metadata?.classList.remove('hidden');
      metadata?.classList.add('inline-flex');
    });
  },
};

// Each feature row's live frame replays a short story when scrolled to.
const STORIES: Record<string, Story> = {
  review: reviewStory,
  // The job graph fills column by column, then the run is marked as succeeded.
  ci: reveal((doc) => {
    const cols = Array.from(doc.querySelectorAll('section:has(#graph-heading) ol > li'));
    const jobs = cols.flatMap((li, i) => (li.querySelector('a') ? Array.from(li.querySelectorAll('a')) : [li]).filter(shown).map((el) => [el, 200 + i * 300] as Step));
    const status = doc.querySelector<HTMLElement>('#run-title + span');
    return [...jobs, ...seq(status ? [status] : [], endOf(jobs, 0) + 350, 0)];
  }),
  packages: packagesStory,
  sso: ssoStory,
};

// A frame is reset only after it has loaded off screen, so one already in view never blinks out.
function wireStories() {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll<HTMLElement>('.live[data-play]').forEach((link) => {
    const story = STORIES[link.dataset.play ?? ''];
    if (!story) return;
    const frames = Array.from(link.querySelectorAll('iframe'));
    const doc = () => frames.find((f) => f.offsetParent)?.contentDocument;
    let visible = false;
    frames.forEach((f) => f.addEventListener('load', async () => {
      const d = doc();
      if (!d) return;
      await story.prepare?.(d);
      if (!visible) story.reset(d);
    }));
    new IntersectionObserver((entries) => {
      const ratio = entries[entries.length - 1].intersectionRatio;
      const d = doc();
      if (!d) return;
      if (ratio >= 0.5 && !visible) { visible = true; story.play(d); }
      else if (ratio === 0 && visible) { visible = false; story.reset(d); }
    }, { threshold: [0, 0.5] }).observe(link);
  });
}

function init() {
  wireTheme();
  wireCopy();
  wireMenu();
  wireFrames();
  wireDemoWindow();
  wireDemoBrowser();
  wireCtaDiagram();
  wireStories();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
