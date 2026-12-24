// Site-wide client behaviour: theme toggle, copy buttons, demo window, mobile menu.
// Every wiring guards on its DOM, so this loads safely on every page.
import { bottomSheet } from './sheet';
import { postComments, stagePage, type Typed } from './stage';

import { FEATURE_TOUR, HERO_PARTS, HERO_TOUR, STACK_TOUR, type TourStep } from './tours';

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
const easeInOut = (k: number) => (k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
type Point = { x: number; y: number };
// A drawn pointer's path: one shallow bow from where it is to what it clicks.
const onCurve = (from: Point, to: Point, e: number): Point => {
  const dx = to.x - from.x, dy = to.y - from.y, bow = .3 * e * (1 - e);
  return { x: from.x + dx * e - dy * bow, y: from.y + dy * e + dx * bow };
};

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

// The sample pages show unrelated work. In the tour they follow one change: the first issue and its page become #298,
// which the pull request says it closes, with links to that pull request, and the running CI build is its own.
function tellStory(doc: Document) {
  const set = (sel: string, html: string) => doc.querySelectorAll(sel).forEach((el) => { el.innerHTML = html; });
  const title = 'OAuth scopes for personal access tokens';
  const first = doc.querySelector('[data-shortcut-list] a[href="issue_detail.html"]');
  const row = first?.closest('li');
  if (first && row) {
    const swaps: Record<string, string> = { '#138': '#298', D: 'Y', daisy: 'yumi', performance: 'feature', db: 'auth' };
    const walker = doc.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) { const to = swaps[n.textContent?.trim() ?? '']; if (to) n.textContent = to; }
    first.textContent = title;
  }
  if (/\/actions(_run)?\.html$/.test(doc.location.pathname)) {
    const running = doc.location.search.includes('running');
    const retell = () => {
      const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const text = n.textContent ?? '';
        let told = text.replace('feat(ci): cache Go modules between runs', 'Add OAuth scopes to access tokens').replace('7d1e0a2', '3f9a1c2');
        if (running) told = told.replace('daisy/webhook-retry', 'daisy/oauth-scopes');
        if (told !== text) n.textContent = told;
      }
    };
    retell();
    const run = running ? doc.body : doc.querySelector('a[href="actions_run.html?state=running"]')?.closest('li');
    run?.querySelectorAll('span').forEach((el) => {
      if (el.textContent === 'Push by malith') el.textContent = 'Pull request #341 by daisy';
      else if (el.textContent === 'main' && !el.children.length) el.textContent = 'daisy/oauth-scopes';
    });
    // Searching the log draws its lines again.
    const steps = doc.getElementById('job-steps');
    if (steps) new MutationObserver(retell).observe(steps, { childList: true, subtree: true });
  }
  // #341 is someone else's in this story, so it can't be among your own pull requests.
  const mine = doc.querySelector('#work-pulls li');
  if (mine) {
    const walker = doc.createTreeWalker(mine, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) n.textContent = (n.textContent ?? '').replace('Add OAuth scopes to access tokens', 'Warm the ref cache on start').replace('#341', '#336');
  }
  const news = Array.from(doc.querySelectorAll('a[href="pr.html"]')).find((a) => a.textContent === '#341' && a.previousElementSibling?.textContent === 'opened')?.closest('li');
  if (news) {
    const by = news.querySelector('a[href="profile.html"]'), initial = news.querySelector('[aria-hidden="true"]');
    if (by) by.textContent = 'daisy';
    if (initial) initial.textContent = 'D';
  }
  // Issue #298 carries this label.
  if (doc.getElementById('issue-new-form')) set('[data-key="enhancement"] > span.truncate, [data-entry="enhancement"]', 'feature');
  // The compare page's branch list doesn't have the branch below, which is what makes this pull request a stacked one.
  const base = doc.getElementById('base_branch') as HTMLSelectElement | null;
  const below = base?.querySelector<HTMLOptionElement>('option[value="daisy/oauth-scopes"]');
  if (base && below) {
    below.value = below.textContent = 'daisy/scopes-table';
    base.addEventListener('change', () => {
      const into = doc.getElementById('compare-head')?.nextElementSibling;
      if (into) into.textContent = `mkappworks/cloudzilla:${base.value}`;
    });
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
// The mock merges one pull request at a time. In the tour the first merge takes the one below with it, and #342 moves
// onto main. It redraws from scratch on every change, so this runs after each one.
function mergeStack(doc: Document) {
  const hash = doc.location.hash;
  // These belong to #341, but the mock shows them on every pull request in the stack.
  if (/pull=34[02]/.test(hash)) {
    doc.querySelectorAll<HTMLElement>('[data-merge-note="behind"], [data-merge-note="unresolved-threads"]').forEach((el) => { const row = el.closest('li'); if (row) row.style.display = 'none'; });
    doc.querySelectorAll('#merge-box h3, #merge-box h2').forEach((el) => { if (el.textContent?.includes(' unresolved on code')) el.textContent = 'Ready to merge'; });
  }
  if (!hash.includes('pr=merged')) return;
  doc.querySelectorAll('[data-base-label]').forEach((el) => { el.textContent = 'main'; });
  doc.querySelectorAll('[data-stack-card] a[data-pull="340"] span').forEach((el) => el.childNodes.forEach((n) => { if (n.nodeType === Node.TEXT_NODE && n.textContent?.includes('Open')) n.textContent = n.textContent.replace('Open', 'Merged'); }));
  doc.querySelectorAll('[data-stack-card] li').forEach((li) => { if (li.textContent?.includes('Merged')) li.querySelector('svg')?.setAttribute('class', 'shrink-0 text-[hsl(270_60%_50%)]'); });
  const note = hash.includes('pull=342') ? 'Merged #342 into main.' : 'Merged #340 and #341 into main.';
  doc.querySelectorAll('[data-when^="pr=merged"] p').forEach((p) => {
    p.querySelectorAll('.font-mono').forEach((b) => { if (b.textContent === 'daisy/oauth-scopes' && hash.includes('pull=342')) b.textContent = 'daisy/scope-badges'; });
    const t = p.firstChild; if (t?.textContent) t.textContent = t.textContent.replace(/This pull request is merged\.|Merged #.*? into main\./, note); });
}
// Two things the mocks only pretend to do: confirming a merge, and adding the allowlist rule that was typed.
function finishActions(doc: Document) {
  doc.querySelectorAll('[data-begin]').forEach((b) => b.addEventListener('click', () => {
    const title = doc.querySelector<HTMLInputElement>('#merge-title'), message = doc.querySelector<HTMLTextAreaElement>('#merge-message');
    const top = doc.location.hash.includes('pull=342');
    if (title) title.value = top ? 'Scope badges in token list (#342)' : 'Add OAuth scopes to access tokens (#341)';
    if (message) message.value = top ? '* Show scopes in the token list' : '* Add scope model\n* Enforce scopes on API routes\n* Pick scopes when creating a token\n* Reject requests without a token';
  }));
  doc.querySelector('#merge-confirm-dialog button[type="button"]')?.addEventListener('click', () => doc.querySelector<HTMLElement>('[data-mock-set="pr=merged"]')?.click());
  new MutationObserver((changes) => changes.forEach((c) => c.addedNodes.forEach((n) => {
    const text = n.textContent ?? '';
    if (/\bmock\b/i.test(text) && (n as HTMLElement).getAttribute?.('role') === 'status') (n as HTMLElement).remove();
    const range = doc.querySelector<HTMLInputElement>('#ip-allowlist-cidr'), label = doc.querySelector<HTMLInputElement>('#ip-allowlist-label');
    const row = doc.querySelector('table tbody tr:nth-child(2)');
    if (text !== 'Rule added' || !range || !label || !row) return;
    const added = row.cloneNode(true) as HTMLElement;
    added.children[0].textContent = range.value;
    added.children[1].textContent = label.value;
    added.children[3].textContent = 'Just now';
    row.parentElement?.prepend(added);
    range.value = label.value = '';
    doc.querySelectorAll('[role="status"] *').forEach((el) => { if (!el.children.length && el.textContent?.includes('2 enabled rules')) el.textContent = el.textContent.replace('2 enabled', '3 enabled'); });
  }))).observe(doc.body, { childList: true });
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
const TALL = 180;
// Scrolls clear of the pause button over the bottom of the window. What only half needs it isn't worth a scroll.
const EDGE = 64;
// Short fields take about the same time each; longer text goes faster per letter, like a paste of something prepared.
const typingMs = (text: string) => Math.min(70 * text.length, Math.max(650, Math.min(1900, 9 * text.length)));
// A live window toured by a drawn pointer that uses the app: it follows links, fills in forms and presses buttons.
// It runs only while the window is on screen; the pause button holds the picture,
// because moving content past five seconds must be stoppable. The row of parts under it shows progress and jumps to any part.
function wireTour(name: string, TOUR: TourStep[], { parts: captions, threshold = .5 }: { parts?: Record<string, string>; threshold?: number } = {}) {
  const root = document.querySelector<HTMLElement>(`[data-tour="${name}"]`);
  const win = root?.querySelector<HTMLElement>('[data-demo-window]');
  const frame = win?.querySelector('iframe');
  const pointer = win?.querySelector<HTMLElement>('.window-pointer');
  const toggle = win?.querySelector<HTMLButtonElement>('[data-tour-toggle]');
  if (!root || !win || !frame || !pointer || !toggle) return;
  const PARTS = [...new Set(TOUR.map((s) => s.part))];
  // The app's pages are laid out for 1400px. A desktop window is narrower, so it shows them at that width, scaled to fit;
  // below 1000px the text would be too small to read, and the pages' own narrow layouts take over.
  const fullWidth = () => win.clientWidth >= 1000;
  const fit = () => {
    const scaled = fullWidth() && win.clientWidth < APP_WIDTH;
    win.classList.toggle('is-scaled', scaled);
    win.style.setProperty('--app-scale', String(scaled ? win.clientWidth / APP_WIDTH : 1));
  };
  fit();
  new ResizeObserver(fit).observe(win);
  // Scrollbars are hidden in the toured window: the pointer scrolls it, so the bar is noise.
  // The mock-state pill belongs to the mocks, not the app, and would sit under the pause button. The outdated thread
  // only pushes the suggestion down, and the Wrap lines option keeps the suggested lines from being cut off.
  // The step whose page is loading.
  let opening: TourStep | null = TOUR[0];
  const typed: Typed = {};
  const openedFor = new WeakMap<Document, TourStep>();
  const buffer = bufferedFrame(frame, { replace: true, fade: 380, ready: (f) => {
    const d = f.contentDocument;
    if (!d || d.getElementById('cz-tour-css')) return;
    const css = d.createElement('style');
    css.id = 'cz-tour-css';
    css.textContent = 'html { scrollbar-width: none; } html::-webkit-scrollbar { display: none; } [aria-controls="mock-sheet"], [data-outdated-thread], body > footer, [data-tour-wait], [aria-checked="false"] > svg[data-check] { display: none !important; } [aria-checked="true"] > svg[data-check] { display: block !important; } body > [role="status"] { bottom: 64px !important; }';
    d.head.append(css);
    tellStory(d);
    d.addEventListener('mock:state', () => mergeStack(d));
    finishActions(d);
    postComments(d);
    const s = opening;
    opening = null;
    if (s) openedFor.set(d, s);
    stagePage(d, name, s, typed);
    // Reply boxes and dialogs focus a field, which would take the keyboard away from the visitor and
    // scroll this page to the window. An inert dialog takes no focus and still answers the tour's clicks.
    const view = f.contentWindow as (Window & typeof globalThis) | null;
    if (view) {
      // The code pages change files with pushState, and those entries would land in this page's own Back button.
      view.history.pushState = function (...to) { this.replaceState(...to); };
      const dialog = view.HTMLDialogElement.prototype;
      view.HTMLElement.prototype.focus = () => {};
      (['show', 'showModal'] as const).forEach((name) => {
        const open = dialog[name];
        dialog[name] = function () {
          const had = document.activeElement as HTMLElement | null;
          this.inert = true;
          open.call(this);
          // Even an inert dialog moves the focus into the frame.
          if (document.activeElement !== had) { f.blur(); had?.focus({ preventScroll: true }); }
        };
      });
    }
    d.querySelector<HTMLElement>('#diff-wrap-toggle[aria-checked="false"]')?.click();
  } });
  const caption = root.querySelector<HTMLElement>('[data-tour-caption]');
  if (!('IntersectionObserver' in window)) return;

  // With reduced motion nothing plays, and the parts open their first page.
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paused = still;
  let onScreen = false;
  let run = 0;
  let step = 0;
  // Kept across a pause, so that resuming doesn't post the same reply twice.
  let nextAct = 0;
  const open = (s: TourStep, gate?: (next: HTMLIFrameElement) => Promise<void>) => { opening = s; return buffer.load(`/demo/app/${s.page}`, gate); };
  const live = (id: number) => id === run && !paused && onScreen;
  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const doc = () => buffer.active().contentDocument;
  const strip = (f: HTMLIFrameElement) => f.contentDocument?.querySelector<HTMLElement>('nav[aria-label="Repository sections"]');

  const buttons = new Map<string, HTMLButtonElement>();
  // Real times vary with the window and the network, so each step fills its share of the line over an estimate and the
  // next step picks up from wherever the fill got to.
  const estimate = (s: TourStep) => s.acts.filter((act) => !('phone' in act && fullWidth())).reduce((ms, act) => ms + act.ms + ('view' in act ? 200 : 'drag' in act ? 2000 : 'until' in act ? 6500 : 'type' in act ? 700 + typingMs(act.text) : 950), 1600);
  const fillOf = (part: string) => buttons.get(part)?.querySelector<HTMLElement>('i');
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
    PARTS.forEach((p) => { if (p !== part) setFill(fillOf(p), PARTS.indexOf(p) < PARTS.indexOf(part) ? 1 : 0); });
    const steps = TOUR.filter((s) => s.part === part);
    const total = steps.reduce((ms, s) => ms + estimate(s), 0);
    const done = steps.slice(0, steps.indexOf(TOUR[step]) + 1).reduce((ms, s) => ms + estimate(s), 0);
    setFill(fillOf(part), done / total, estimate(TOUR[step]));
  };
  const groups = Array.from(root.querySelectorAll<HTMLElement>('[data-tour-group]'));
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-tour-tab]'));
  const showGroup = (part: string) => {
    if (!groups.length) return;
    const now = groups.findIndex((g) => g.contains(buttons.get(part) ?? null));
    groups.forEach((g, i) => { g.hidden = i !== now; });
    tabs.forEach((t, i) => t.setAttribute('aria-pressed', String(i === now)));
  };
  let said = 0;
  const say = async (part: string) => {
    buttons.forEach((b, name) => (name === part ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    const text = captions?.[part];
    showGroup(part);
    if (!caption || !text || (caption.textContent === text && caption.classList.contains('is-shown'))) { said += 1; return; }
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
  const reach = (el: HTMLElement, id: number, aim?: 'link' | 'button', carry?: (at: Point) => void) => new Promise<void>((resolve) => {
    const view = buffer.active().contentWindow;
    if (!view) return resolve();
    const h = view.innerHeight, r = el.getBoundingClientRect();
    // A dialog stays where it is while the page behind it scrolls.
    const fixed = !!el.closest('dialog');
    const y0 = view.scrollY, end = view.document.documentElement.scrollHeight - h;
    // Of a tall field only the start has to show, which is where the pointer lands and the text begins.
    const bottom = aim ? Math.min(r.bottom, r.top + TALL) : r.bottom;
    let y1 = y0;
    // The page stays at its top, where the header says what it is, and goes back there as soon as the next thing shows.
    if (fixed) y1 = y0;
    else if (y0 + bottom <= h - EDGE / 2) y1 = 0;
    // Otherwise it moves only as far as it must.
    else if (bottom > h - EDGE / 2) y1 = Math.min(end, y0 + bottom - h + EDGE);
    else if (r.top < 40) y1 = Math.max(0, y0 + r.top - 80);
    // On phones a dialog's fields run past its bottom, and it scrolls inside.
    let pane = fixed ? el.parentElement : null;
    while (pane && !(pane.scrollHeight > pane.clientHeight + 1 && /auto|scroll/.test(view.getComputedStyle(pane).overflowY))) pane = pane.parentElement?.closest('dialog') ? pane.parentElement : null;
    const p0 = pane?.scrollTop ?? 0;
    let p1 = p0;
    if (pane) {
      const box = pane.getBoundingClientRect(), low = Math.min(box.bottom, h) - 16;
      if (bottom > low) p1 = Math.min(pane.scrollHeight - pane.clientHeight, p0 + bottom - low);
      else if (r.top < box.top) p1 = Math.max(0, p0 + r.top - box.top - 16);
    }
    // The section tabs run past the window's side, on phones most of them.
    const nav = strip(buffer.active());
    const tabs = nav?.contains(el) ? nav : null;
    const x0 = tabs?.scrollLeft ?? 0;
    let x1 = x0;
    if (tabs && (r.left < 30 || r.right > tabs.clientWidth - 50)) x1 = Math.min(tabs.scrollWidth - tabs.clientWidth, Math.max(0, x0 + r.left - (tabs.clientWidth - r.width) / 2));

    const from = { ...spot };
    // Dragged cards push the drop target away as they arrive, so the pointer keeps to where it was.
    const first0 = el.getClientRects()[0] ?? r;
    const target = () => {
      // A wrapped link is clicked on its first line; its middle can be a gap.
      const w = win.getBoundingClientRect(), f = frame.getBoundingClientRect(), b = carry ? first0 : el.getClientRects()[0] ?? r;
      const scale = f.width / view.innerWidth;
      return {
        x: f.left - w.left + scale * (b.left + Math.min(b.width / 2, 60) - (x1 - (tabs?.scrollLeft ?? 0))),
        y: f.top - w.top + scale * (b.top + Math.min(b.height, TALL) / 2 - 2 - (y1 - (carry ? y0 : view.scrollY)) - (p1 - (pane?.scrollTop ?? 0))),
      };
    };
    const first = target();
    const travel = aim ? Math.hypot(first.x - from.x, first.y - from.y) : 0;
    const scroll = Math.max(Math.abs(y1 - y0), Math.abs(x1 - x0), Math.abs(p1 - p0));
    if (travel < 2 && scroll < 2) return resolve();
    const ms = Math.min(900, Math.max(travel ? 360 + travel * .5 : 0, scroll ? 380 + scroll * .45 : 0));
    const t0 = performance.now();
    const tick = (t: number) => {
      if (!live(id)) return resolve();
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      const e = easeInOut(k);
      if (y1 !== y0) view.scrollTo({ top: y0 + (y1 - y0) * e, behavior: 'instant' });
      if (pane && p1 !== p0) pane.scrollTop = p0 + (p1 - p0) * e;
      if (tabs && x1 !== x0) tabs.scrollTo({ left: x0 + (x1 - x0) * e, behavior: 'instant' });
      if (aim) {
        const p = onCurve(from, target(), e);
        spot.x = Math.min(win.clientWidth - 16, Math.max(4, p.x));
        spot.y = Math.min(win.clientHeight - 16, Math.max(4, p.y));
        place();
        if (carry) carry(inPage(view));
      }
      if (k < 1) requestAnimationFrame(tick); else resolve();
    };
    requestAnimationFrame(tick);
  });
  const inPage = (view: Window): Point => {
    const w = win.getBoundingClientRect(), f = frame.getBoundingClientRect(), scale = f.width / view.innerWidth;
    return { x: (spot.x - f.left + w.left) / scale, y: (spot.y - f.top + w.top) / scale };
  };
  // Browsers draw a dragged card themselves only for a real mouse, so the tour carries a copy of it.
  const drag = async (d: Document, card: HTMLElement, to: HTMLElement, id: number) => {
    const view = d.defaultView as (Window & typeof globalThis) | null;
    if (!view) return;
    const data = new view.DataTransfer();
    const fire = (type: string, on: Element, at: Point) => on.dispatchEvent(new view.DragEvent(type, { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, dataTransfer: data }));
    const box = card.getBoundingClientRect(), grip = inPage(view);
    const copy = card.cloneNode(true) as HTMLElement;
    copy.removeAttribute('data-card-id');
    Object.assign(copy.style, { position: 'fixed', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, margin: '0', zIndex: '50', pointerEvents: 'none', listStyle: 'none', rotate: '1.5deg', boxShadow: '0 8px 24px rgb(0 0 0 / .18)' });
    fire('dragstart', card, grip);
    d.body.append(copy);
    let over: Element = card;
    await reach(to, id, 'button', (at) => {
      copy.style.translate = `${at.x - grip.x}px ${at.y - grip.y}px`;
      over = d.elementFromPoint(at.x, at.y) ?? over;
      fire('dragover', over, at);
    });
    if (live(id)) { await sleep(180); fire('drop', over, inPage(view)); }
    copy.remove();
    fire('dragend', card, inPage(view));
  };
  // Written through history because navigating to a hash scrolls its target into view, and this page along with it.
  const setHash = async (d: Document, hash: string) => {
    const change = () => {
      const view = d.defaultView;
      if (!view) return;
      view.history.replaceState(null, '', `${d.location.pathname}${d.location.search}#${hash}`);
      view.dispatchEvent(new Event('hashchange'));
      // Another pull request is another page to the reader, so it opens at the top.
      if (hash.includes('pull=')) view.scrollTo({ top: 0, behavior: 'instant' });
    };
    if (d.startViewTransition) await d.startViewTransition(change).finished.catch(() => {}); else change();
  };

  const at = (s: TourStep) => {
    // The tour itself changes the hash as it goes, so its own page counts whatever the hash says.
    const d = doc();
    if (d && openedFor.get(d) === s) return true;
    const here = buffer.active().contentWindow?.location;
    const [page, hash] = s.page.split('#');
    return !!here && `${here.pathname}${here.search}`.endsWith(`/${page}`) && (!hash || here.hash.includes(hash));
  };
  // Opens the next page through its link here. It loads while the pointer travels, so the click answers at once.
  const follow = async (to: number, id: number) => {
    const s = TOUR[to];
    const link = doc() && findIn(doc() as Document, s.link ?? `a[href="${s.page}"]`);
    let clicked = () => {};
    const linkClicked = new Promise<void>((r) => { clicked = r; });
    const opened = open(s, async (next) => {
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
    nextAct = 0;
    showProgress();
    clicked();
    void say(s.part);
    await opened;
  };
  const tour = async (id: number, jumped: boolean) => {
    // Started before the first page has loaded. A jump always loads, which also
    // cancels a page change still under way.
    if (jumped || !at(TOUR[step])) { nextAct = 0; await open(TOUR[step]); }
    if (!live(id)) return;
    void say(TOUR[step].part);
    showProgress();
    pointer.style.opacity = '1';
    await sleep(400);
    while (live(id)) {
      const { acts } = TOUR[step];
      while (nextAct < acts.length) {
        const act = acts[nextAct];
        const d = doc();
        if ('phone' in act && fullWidth()) { nextAct += 1; continue; }
        if ('arrive' in act) {
          const reply = d?.querySelector<HTMLElement>(act.arrive);
          nextAct += 1;
          if (!reply || reply.dataset.tourWait == null) continue;
          delete reply.dataset.tourWait;
          reply.dispatchEvent(new Event('tour:arrive'));
          d?.dispatchEvent(new Event('tour:posted'));
          reply.animate({ opacity: [0, 1], translate: ['0 10px', '0 0'] }, { duration: 420, easing: 'ease-out' });
          // On phones it can arrive inside a closed section.
          if (reply.getClientRects().length) await reach(reply, id); if (!live(id)) return;
          await sleep(act.ms); if (!live(id)) return;
          continue;
        }
        if ('until' in act) for (let i = 0; i < 80 && d && !findIn(d, act.until); i++) { await sleep(150); if (!live(id)) return; }
        const el = d && findIn(d, 'until' in act ? act.until : 'view' in act ? act.view : 'point' in act ? act.point : 'press' in act ? act.press : 'type' in act ? act.type : 'drag' in act ? act.drag : act.set);
        if (!d || !el || (d.querySelector('dialog[open]') && !el.closest('dialog'))) { nextAct += 1; continue; }
        // A second press would close it.
        if ('press' in act && !act.again && (el.closest('[aria-expanded], [role="treeitem"]')?.getAttribute('aria-expanded') === 'true' || (el.tagName === 'SUMMARY' && el.parentElement?.hasAttribute('open')))) { nextAct += 1; continue; }
        await reach(el, id, 'view' in act ? undefined : 'button'); if (!live(id)) return;
        if ('drag' in act) {
          const to = findIn(d, act.to);
          if (to) { click(el); await sleep(160); if (!live(id)) return; await drag(d, el, to, id); if (!live(id)) return; }
          nextAct += 1;
        } else if (!('view' in act || 'point' in act || 'until' in act)) {
          await sleep(140); if (!live(id)) return;
          click(el);
          await sleep(120); if (!live(id)) return;
          // A menu closes on a click elsewhere, and typing into a field sends none.
          if (!('press' in act) && !el.closest('dialog')) d.body.click();
          if ('press' in act) {
            typed[act.press] = '';
            if (d.startViewTransition) await d.startViewTransition(() => el.click()).updateCallbackDone.catch(() => {}); else el.click();
          } else if ('set' in act) await setHash(d, act.hash);
          else {
            // Typed without focusing the field, which would take the keyboard away from the visitor.
            const field = el as HTMLInputElement;
            const pace = typingMs(act.text) / act.text.length;
            // The code editor draws its lines as text, not as a field.
            const read = () => ('value' in el ? field.value : el.textContent ?? '');
            const write = (text: string) => { if ('value' in el) field.value = text; else el.textContent = text; };
            const at = act.after ? read().indexOf(act.after) : -1;
            const cut = act.after && at >= 0 ? at + act.after.length : 0;
            const [head, tail] = cut ? [read().slice(0, cut), read().slice(cut)] : ['', ''];
            // A date field takes only a whole date.
            for (let i = field.type === 'date' ? act.text.length : 1; i <= act.text.length; i++) {
              write(head + act.text.slice(0, i) + tail);
              if (!tail) field.scrollTop = field.scrollHeight;
              field.dispatchEvent(new Event('input', { bubbles: true }));
              await sleep(pace);
              if (!live(id)) { if (cut) write(head + tail); return; }
            }
            typed[act.type] = read();
            if (act.enter && d.defaultView) {
              await sleep(250); if (!live(id)) return;
              el.dispatchEvent(new (d.defaultView as Window & typeof globalThis).KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
            }
          }
          nextAct += 1;
          if (!live(id)) return;
        } else nextAct += 1;
        await sleep(act.ms); if (!live(id)) return;
      }
      await follow((step + 1) % TOUR.length, id); if (!live(id)) return;
      await sleep(150);
    }
  };
  const start = (jumped = false) => { if (paused || !onScreen) return; run += 1; void tour(run, jumped); };
  const stop = () => { run += 1; freeze(); };
  place();

  const jump = (part: string) => {
    stop();
    step = TOUR.findIndex((s) => s.part === part);
    nextAct = 0;
    void say(part);
    showProgress();
    setFill(fillOf(part), 0);
    if (paused) void open(TOUR[step]); else start(true);
  };
  PARTS.forEach((part) => {
    let b = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-part]')).find((el) => el.dataset.part === part);
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<i></i><span>${part}</span>`;
      root.querySelector('[data-tour-parts]')?.append(b);
    }
    b.addEventListener('click', () => jump(part));
    buttons.set(part, b);
  });
  tabs.forEach((t, i) => t.addEventListener('click', () => groups[i].querySelector<HTMLButtonElement>('[data-part]')?.click()));
  void say(PARTS[0]);
  if (still) return;

  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    paused = !paused;
    toggle.setAttribute('aria-pressed', String(paused));
    const label = toggle.querySelector('[data-tour-label]');
    if (label) label.textContent = paused ? 'Play' : 'Pause';
    if (paused) stop(); else start();
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => { if (e.matches && !paused) toggle.click(); });
  new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen) start(); else stop();
  }, { threshold }).observe(win);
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

function init() {
  wireTheme();
  wireCopy();
  wireMenu();
  wireTour('hero', HERO_TOUR, { parts: HERO_PARTS, threshold: .3 });
  wireTour('stack', STACK_TOUR);
  wireTour('features', FEATURE_TOUR);
  wireDemoBrowser();
  wireCtaDiagram();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
