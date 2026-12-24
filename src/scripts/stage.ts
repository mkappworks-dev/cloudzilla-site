// The sample pages come with finished conversations. Here a page that a tour has just created starts with only what the
// tour typed, and its replies wait in the page (data-tour-wait) until the tour lets them arrive.
import { FEATURE_TOUR, type TourStep } from './tours';

export type Typed = Record<string, string>;

const LINKS: Record<string, string> = { '#298': 'issue_detail.html', '#341': 'pr.html', 'Setup-on-mac': 'wiki_setup_on_mac.html' };
const inline = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\[([^\]]+)\]\(([\w-]+)\)/g, (all, text, page) => (LINKS[page] ? `<a href="${LINKS[page]}">${text}</a>` : all))
  .replace(/#\d+/g, (n) => (LINKS[n] ? `<a href="${LINKS[n]}">${n}</a>` : n))
  .replace(/@(\w+)/g, '<a href="profile.html" class="mention">@$1</a>');
// Only the Markdown the tours type: paragraphs, headings, lists, code and links.
const render = (md: string) => md.trim().split(/\n{2,}/).map((block) => {
  const heading = /^(#+) (.*)$/.exec(block);
  if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
  if (block.startsWith('- ')) return `<ul>${block.split('\n').map((li) => `<li>${inline(li.slice(2))}</li>`).join('')}</ul>`;
  return `<p>${inline(block)}</p>`;
}).join('');

const all = (root: ParentNode, sel: string) => Array.from(root.querySelectorAll<HTMLElement>(sel));
const text = (root: ParentNode, sel: string, to: string) => all(root, sel).forEach((el) => { el.textContent = to; });
const wait = (root: ParentNode, sel: string) => all(root, sel).forEach((el) => { el.dataset.tourWait = ''; });
const show = (root: ParentNode, sel: string) => all(root, sel).forEach((el) => { delete el.dataset.tourWait; });
// Swaps whole text nodes, so names change while branches such as daisy/oauth-scopes keep theirs.
const swap = (root: Element, to: Record<string, string>) => {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) { const s = to[n.textContent?.trim() ?? '']; if (s) n.textContent = s; }
};
const signed = (el: HTMLElement, name: string) => {
  text(el, 'header strong', name);
  text(el, 'header > span:first-child', name[0].toUpperCase());
  text(el, 'time', 'Just now');
  all(el, 'time').forEach((t) => t.removeAttribute('title'));
};
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const ME = 'mkappworks';
const asAnswer = (reply: HTMLElement, on: boolean) => {
  const tint = (el: Element | null, plain: string[], green: string[]) => { el?.classList.remove(...(on ? plain : green)); el?.classList.add(...(on ? green : plain)); };
  tint(reply, ['border-border'], ['border-success/40']);
  tint(reply.querySelector('header'), ['border-border', 'bg-muted'], ['border-success/30', 'bg-success/10']);
};

// The mocks drop a comment on submit. Here it joins the conversation, as it would in the app.
export function postComments(doc: Document) {
  const list = doc.getElementById('comments');
  doc.getElementById('comment-body')?.closest('form')?.addEventListener('submit', (e) => {
    const field = doc.querySelector<HTMLTextAreaElement>('#comment-body');
    const sample = list?.querySelector('li');
    if (!list || !sample || !field?.value.trim()) return;
    e.preventDefault();
    const li = sample.cloneNode(true) as HTMLElement;
    delete li.dataset.tourWait;
    signed(li, ME);
    all(li, '.prose').forEach((p) => { p.innerHTML = render(field.value); });
    list.insertBefore(li, list.querySelector('[data-tour-wait]'));
    field.value = '';
    doc.dispatchEvent(new Event('tour:posted'));
  });
  const sample = doc.getElementById('reply-2')?.cloneNode(true) as HTMLElement | undefined;
  all(doc, 'form[data-reply-form="1"], form[data-reply-form="3"]').forEach((form) => form.addEventListener('submit', () => {
    const field = form.querySelector('textarea');
    if (!sample || !field?.value.trim()) return;
    const reply = sample.cloneNode(true) as HTMLElement;
    reply.removeAttribute('id');
    reply.querySelector('footer')?.remove();
    signed(reply, ME);
    text(reply, 'header a', form.querySelector('[data-reply-parent]')?.textContent ?? '');
    all(reply, 'header ~ div').forEach((p) => { p.innerHTML = render(field.value); });
    form.before(reply);
    form.hidden = true;
    show(form.closest('details') ?? form, 'summary');
    doc.dispatchEvent(new Event('tour:posted'));
  }));
}

const LABEL = '[role="menuitemcheckbox"][data-key="enhancement"]';
function freshIssue(doc: Document, typed: Typed) {
  // Phones fold the label menu away, so there the tour creates the issue without one.
  const labelled = typed[LABEL] != null;
  // The page's own menus clear what the new issue form left empty.
  all(doc, 'aside [data-meta]').forEach((s) => {
    all(s, `[role="menuitemcheckbox"][aria-checked="true"]${labelled ? `, ${LABEL}` : ''}`).forEach((b) => b.click());
    if (s.querySelector('[role="menuitemradio"][aria-checked="true"]:not([data-key="none"])')) s.querySelector<HTMLElement>('[data-key="none"]')?.click();
  });
  text(doc, '[data-entry="enhancement"], [data-key="enhancement"] > .truncate', 'feature');
  all(doc, '[data-menu-panel]').forEach((p) => { p.hidden = true; });
  text(doc, 'details > summary > .flex-1', labelled ? 'feature' : 'None set');
  const card = doc.getElementById('issue-body-card');
  if (card) signed(card, ME);
  const by = doc.getElementById('issue-heading')?.closest('section');
  if (by) { swap(by, { yumi: ME }); text(by, 'time', 'just now'); }
  text(doc, '#title-text', typed['#title']);
  all(doc, '#desc-rendered').forEach((el) => { el.innerHTML = render(typed['#body']); });
  const editor = doc.querySelector<HTMLTextAreaElement>('#issue-body-textarea');
  if (editor) editor.value = editor.defaultValue = typed['#body'];
  wait(doc, '#comments > li');
  const [asks, links] = all(doc, '#comments > li');
  if (!asks || !links) return;
  signed(asks, 'yumi');
  signed(links, 'daisy');
  all(asks, '.prose').forEach((p) => { p.innerHTML = '<p>Good idea. Will tokens that exist today keep working?</p>'; });
  const total = by && all(by, 'time ~ span')[0];
  const recount = () => { const n = all(doc, '#comments > li:not([data-tour-wait])').length; if (total) total.textContent = n ? `· ${count(n, 'comment', 'comments')}` : ''; };
  recount();
  doc.addEventListener('tour:posted', recount);
  links.addEventListener('tour:arrive', () => { doc.querySelector<HTMLElement>('[role="menuitemcheckbox"][data-key="350"]')?.click(); });
}

function freshDiscussion(doc: Document, typed: Typed) {
  all(doc, '[data-lab][aria-checked="true"]').forEach((b) => b.click());
  text(doc, 'details > summary > .flex-1', 'Q&A');
  const main = doc.querySelector('main');
  const first = doc.getElementById('reply-1');
  const timeline = doc.getElementById('discussion-timeline');
  if (!main || !first || !timeline) return;
  swap(main, { malith: ME });
  text(main, 'time', 'Just now');
  text(doc, '#title-text', typed['#title']);
  const body = doc.getElementById('desc-rendered');
  if (body) body.innerHTML = render(typed['textarea[name="body"]']);
  // Reactions belong to other people, and nobody has read it yet.
  const reactions = Array.from(doc.querySelectorAll('main button')).filter((b) => /^👍|^🎉/u.test(b.textContent?.trim() ?? '') && /\d/.test(b.textContent ?? ''));
  reactions.forEach((b) => b.remove());
  doc.getElementById('thread-3')?.remove();
  doc.getElementById('reply-2')?.remove();
  const summary = first.parentElement?.querySelector('details > summary');
  summary?.querySelectorAll('span').forEach((s) => { s.textContent = s.textContent?.includes('Hide') ? 'Hide 1 reply' : 'Show 1 reply'; });
  wait(doc, '#thread-1, #thread-1 summary, #participants > li:nth-child(n+2)');
  first.querySelectorAll('header ~ div p').forEach((p) => { p.innerHTML = 'Start with the debug flag. An OTLP exporter is a config surface we’d have to support forever, and a flag we can change freely.'; });
  const banner = doc.querySelector<HTMLElement>('a[href="#reply-1"]')?.parentElement;
  const answered = Array.from(first.querySelectorAll('button')).find((b) => b.textContent === 'Unmark answer')?.parentElement;
  if (banner) banner.dataset.tourWait = '';
  if (answered) {
    const mark = answered.querySelector('button')?.cloneNode() as HTMLButtonElement;
    mark.textContent = 'Mark as answer';
    mark.dataset.markAnswer = '';
    answered.dataset.tourWait = '';
    answered.before(mark);
    asAnswer(first, false);
    mark.addEventListener('click', () => {
      mark.remove();
      delete answered.dataset.tourWait;
      if (banner) delete banner.dataset.tourWait;
      asAnswer(first, true);
    });
  }
  const heading = timeline.previousElementSibling as HTMLElement | null;
  const meta = doc.getElementById('hdr-cat')?.parentElement;
  const total = meta && Array.from(meta.children).find((s) => /^\d+ repl/.test(s.textContent ?? ''));
  const recount = () => {
    const n = timeline.querySelectorAll('[data-thread]:not([data-tour-wait]) article').length;
    if (total) total.textContent = n ? count(n, 'reply', 'replies') : 'No replies yet';
    if (heading) { heading.dataset.tourWait = ''; if (n) { delete heading.dataset.tourWait; heading.textContent = count(n, 'reply', 'replies'); } }
  };
  recount();
  doc.addEventListener('tour:posted', recount);
  doc.getElementById('thread-1')?.addEventListener('tour:arrive', () => { show(doc, '#participants > li:nth-child(2)'); recount(); });
}

// The issue the feature tour creates. Later parts go back to it, also when the visitor jumps straight to them.
const ISSUE: Typed = { [LABEL]: '' };
FEATURE_TOUR.filter((s) => s.part === 'Issues').forEach((s) => s.acts.forEach((act) => { if ('type' in act) ISSUE[act.type] = act.text; }));
function knownIssue(doc: Document) {
  freshIssue(doc, ISSUE);
  const [asks, links] = all(doc, '#comments > li');
  const arrive = (li?: HTMLElement) => { if (li) { delete li.dataset.tourWait; li.dispatchEvent(new Event('tour:arrive')); } };
  arrive(asks);
  const field = doc.querySelector<HTMLTextAreaElement>('#comment-body');
  if (field) { field.value = ISSUE['#comment-body']; field.form?.requestSubmit(); }
  arrive(links);
  doc.dispatchEvent(new Event('tour:posted'));
  // The new milestone holds nothing else yet.
  const entry = doc.querySelector('[data-entry="m2"]');
  if (entry) { text(entry, 'p', '0/1 closed'); all(entry, '[style]').forEach((bar) => { bar.style.width = '0%'; }); }
}

function newMilestoneOnPull(doc: Document) {
  const pick = doc.querySelector('[data-pick="milestone"]');
  const shown = pick?.parentElement?.nextElementSibling;
  const option = pick?.querySelector<HTMLElement>('[data-val="v1.0"]');
  if (!pick || !shown || !option) return;
  const set = shown.cloneNode(true) as HTMLElement;
  all(set, 'a').forEach((a) => { a.textContent = 'v1.1 hardening'; a.setAttribute('href', 'milestone_detail.html?linked=1'); text(a.parentElement ?? set, 'span', '0/1 closed'); });
  all(set, '[style]').forEach((bar) => { bar.style.width = '0%'; });
  shown.innerHTML = '<span class="text-xs text-muted-foreground">No milestone</span>';
  all(doc, 'details > summary > .flex-1').forEach((el) => { if (el.textContent?.trim().startsWith('Stack')) el.textContent = el.textContent.replace(/ · v0\.9 — Tokens/, ''); });
  all(pick, '[role="menuitemradio"]').forEach((o) => o.setAttribute('aria-checked', 'false'));
  swap(option, { 'v1.0': 'v1.1 hardening' });
  option.addEventListener('click', () => {
    if (set.childNodes.length) shown.replaceChildren(...Array.from(set.childNodes));
    // In the app picking one closes the menu.
    setTimeout(() => doc.body.click());
  });
}

function freshMilestone(doc: Document, typed: Typed) {
  const linked = doc.location.search.includes('linked');
  text(doc, '#ms-title-text, #milestone-breadcrumb-title, #ms-delete-dialog strong', typed['#title']);
  const title = doc.querySelector<HTMLInputElement>('#ms-title-input'), body = doc.querySelector<HTMLTextAreaElement>('#milestone-body');
  if (title) title.value = typed['#title'];
  if (body) body.value = typed['#description'];
  all(doc, '#desc-rendered').forEach((el) => { el.innerHTML = render(typed['#description']); });
  const due = doc.querySelector<HTMLInputElement>('#due-input');
  if (due) { due.value = typed['#due_date']; due.form?.requestSubmit(); }
  all(doc, '[aria-labelledby="ms-details"] dd').forEach((dd) => { dd.textContent = 'May 13, 2026'; });
  const rows: Record<string, [string, string, string]> = { 'issues-open': [ISSUE['#title'], '#298', ME], 'pulls-open': ['Add OAuth scopes to access tokens', '#341', 'daisy'] };
  all(doc, '[data-panel]').forEach((panel) => {
    const row = linked ? rows[panel.dataset.panel ?? ''] : undefined;
    const [kind, state] = (panel.dataset.panel ?? '').split('-');
    const list = panel.querySelector('ol');
    all(panel, 'li').slice(row ? 1 : 0).forEach((li) => li.remove());
    if (!row) { panel.innerHTML = `<p class="px-4 py-10 text-center text-sm text-muted-foreground">No ${state} ${kind === 'pulls' ? 'pull requests' : 'issues'} in this milestone.</p>`; return; }
    if (!list) return;
    text(list, 'a', row[0]);
    text(list, '.font-mono', row[1]);
    all(list, 'time').forEach((t) => { t.textContent = 'May 13, 2026'; if (t.previousElementSibling?.previousElementSibling) t.previousElementSibling.previousElementSibling.textContent = `by ${row[2]}`; });
  });
  const n = linked ? '1' : '0';
  // The mock writes its own counts back on every change of tab.
  const recount = () => { text(doc, '[data-tab] span, [data-count="open"]', n); text(doc, '[data-count="closed"]', '0'); };
  all(doc, '[data-tab], [data-state]').forEach((b) => b.addEventListener('click', recount));
  recount();
  const progress = doc.querySelector('[aria-labelledby="ms-progress"]');
  if (!progress) return;
  const [issues, pulls] = all(progress, 'li');
  issues.textContent = `Issues: 0 closed · ${n} open`;
  pulls.textContent = `Pull requests: 0 closed · ${n} open`;
  const bar = progress.querySelector<HTMLElement>('[style]'), done = progress.querySelector('p');
  if (linked) { if (bar) bar.style.width = '0%'; if (done?.firstChild) done.firstChild.textContent = '0%'; }
  else if (done) { bar?.parentElement?.parentElement?.remove(); done.className = 'text-[13px] text-muted-foreground'; done.textContent = 'No issues assigned yet.'; }
}

// A list the tour is about to add to must not hold the new entry already.
function listBefore(doc: Document, page: string, part: string) {
  const first = doc.querySelector('[data-shortcut-list] a[href="issue_detail.html"]')?.closest('li');
  if (page === 'issues.html' && first) {
    if (part === 'Issues') first.remove();
    else {
      swap(first, { yumi: ME, Y: 'M' });
      text(first, 'time', 'just now');
      all(first, 'span').forEach((s) => { if (s.textContent === 'auth') s.remove(); else if (s.textContent === 'P1' || s.title.startsWith('v0.3')) s.replaceChildren(); });
      first.querySelectorAll('svg + *, svg').forEach((el) => el.parentElement?.childNodes.forEach((n) => { if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim() === '4') n.textContent = '3'; }));
    }
  }
  if (page === 'discussions.html') doc.querySelector('main a[href="discussion_detail.html"]')?.closest('li')?.remove();
  if (page === 'releases.html') {
    // With v0.2.0 still to come, the newest published release is v0.1.4.
    all(doc, 'a[href="#rel-v0-2-0"]').forEach((a) => {
      const latest = a.children[1], next = a.closest('ul')?.querySelector('a[href="#rel-v0-1-4"] > span');
      next?.after(' ', latest);
      a.closest('li')?.remove();
    });
    const old = doc.getElementById('rel-v0-2-0');
    const badge = Array.from(old?.querySelectorAll('span') ?? []).find((s) => s.textContent?.trim() === 'Latest');
    if (badge) doc.querySelector('#rel-v0-1-4 h2, #rel-v0-1-4 h3')?.after(badge);
    old?.remove();
  }
}

// Imported by the account the tour is signed in with, and listed with the other mirrors afterwards.
const SOURCE = FEATURE_TOUR.flatMap((s) => s.acts).map((act) => ('type' in act && act.type === '#import-url' ? act.text : '')).join('');
function stageImport(doc: Document) {
  const owner = doc.querySelector<HTMLInputElement>('#import-owner');
  if (owner) owner.value = ME;
  text(doc, '#import-owner-btn [data-cselect-label]', ME);
  all(doc, '[data-cselect] [data-value="malith"]').forEach((b) => { b.dataset.value = b.dataset.label = b.textContent = ME; });
}
function stageMirrors(doc: Document) {
  const healthy = all(doc, 'table[data-when="mirrors off"] tbody tr').find((tr) => tr.textContent?.includes('Healthy'));
  if (!healthy) return;
  const mine = healthy.cloneNode(true) as HTMLElement;
  mine.dataset.tourMirror = '';
  text(mine, 'a', `${ME}/${SOURCE.replace(/^.*\/|\.git$/g, '')}`);
  text(mine, 'td:first-child p', SOURCE);
  text(mine, 'time', 'just now');
  text(mine, '[data-when="mirrors"]', 'Dec 12, 2026 09:10 UTC');
  healthy.before(mine);
  all(doc, '[data-when="mirrors off"]').forEach((el) => { if (el.textContent?.startsWith('5 mirrors')) el.textContent = el.textContent.replace('5', '6'); });
}

// Two finished cards fewer in Backlog, so that its Add item button and the new card show without scrolling.
function stageBoard(doc: Document) {
  for (let i = 0; i < 2; i++) doc.querySelector<HTMLElement>('[data-column-id="1"] [data-remove]')?.click();
  // The mock doesn't know the issue's title.
  // #341 is the pull request with the token scopes.
  all(doc, '[data-card-id="4"] span').forEach((el) => el.childNodes.forEach((n) => { if (n.nodeType === Node.TEXT_NODE && n.textContent?.includes('#341')) n.textContent = n.textContent.replace('#341', '#327'); }));
  doc.getElementById('card-link-input')?.addEventListener('keydown', () => text(doc, '#link-anchor > span:nth-child(2)', ISSUE['#title']));
}
// The mock confirms a new account without listing it.
function stageUsers(doc: Document) {
  const dialog = doc.getElementById('newuser-dialog');
  let name = '';
  doc.addEventListener('submit', () => {
    const field = dialog?.querySelector<HTMLInputElement>('#newuser-username');
    if (field?.value) name = field.value;
  }, { capture: true });
  dialog?.addEventListener('close', () => {
    const sample = doc.querySelector<HTMLElement>('tr[data-user="daisy"]');
    if (!name || !sample) return;
    const row = sample.cloneNode(true) as HTMLElement;
    row.dataset.user = name;
    row.dataset.email = `${name}@example.test`;
    all(row, 'div').forEach((el) => { if (el.textContent === 'Daisy Okafor') el.remove(); });
    swap(row, { daisy: name, 'daisy@example.test': `${name}@example.test` });
    text(row, 'time', 'Just now');
    sample.parentElement?.prepend(row);
    text(doc, '#users-count', '7 accounts');
  });
}
function stageProjects(doc: Document) {
  const row = doc.querySelector('main a[href="project_board.html"]')?.closest('li');
  if (!row) return;
  swap(row, { '2 of 8 in Done': '2 of 6 in Done' });
  all(row, '[role="progressbar"]').forEach((b) => b.setAttribute('aria-valuenow', '33'));
  all(row, '[role="progressbar"] [style]').forEach((b) => { b.style.width = '33%'; });
}

// Drawn on the sample page for Setup-on-mac, since the mocks have no page for a new one.
function freshWiki(doc: Document, typed: Typed) {
  const slug = typed['#wiki-page-title'].trim().replace(/\s+/g, '-');
  const article = doc.querySelector('main article > div');
  if (article) article.innerHTML = render(typed['textarea[name="body"]']);
  text(doc, '#wiki-title', slug);
  const by = doc.querySelector('#wiki-title + p');
  if (by) {
    text(by, 'a[href="profile.html"]', ME);
    text(by, 'time', 'just now');
    text(by, 'a[href="wiki_history.html"]', 'History (1 revision)');
  }
  const here = doc.querySelector('#wiki-page-list [aria-current]')?.closest('li');
  const other = doc.querySelector('#wiki-page-list li:not(:has([aria-current])) a');
  if (!here || !other) return;
  const mine = here.cloneNode(true) as HTMLElement;
  mine.dataset.slug = slug;
  text(mine, 'a', slug);
  here.parentElement?.append(mine);
  all(here, 'a').forEach((a) => { a.className = other.className; a.removeAttribute('aria-current'); });
  all(doc, 'aside span').forEach((s) => { if (s.textContent === '6') s.textContent = '7'; });
}

function freshRelease(doc: Document, typed: Typed) {
  const release = doc.getElementById('rel-v0-2-0');
  const files = release?.querySelector('[aria-label="Files"]');
  if (!release || !files) return;
  swap(release, { malith: ME, '1,300 downloads': '0 downloads', '1,204 downloads': '0 downloads', '96 downloads': '0 downloads' });
  text(release, 'time', 'Just now');
  all(doc, 'a[href="#rel-v0-2-0"] > .block').forEach((el) => { el.textContent = 'Just now'; });
  if (files.previousElementSibling) files.previousElementSibling.innerHTML = render(typed['textarea[name="body"]']);
}

// A check result comes in on its own: letting its header link arrive puts the whole mock into that state.
const arriveBy = (doc: Document, link: string, state: string) => {
  wait(doc, link);
  doc.querySelector(link)?.addEventListener('tour:arrive', () => doc.querySelector<HTMLElement>(state)?.click());
};

// The stack tour is signed in as daisy, who wrote these pull requests in the sample pages.
function stagePull(doc: Document, fresh: boolean, typed: Typed) {
  const css: string[] = [];
  // One conversation, on #341. It opens in the Conversation tab, and by the merge it is resolved.
  const view = doc.defaultView as (Window & { syncConversations?(): void }) | null;
  const talk = doc.getElementById('conv-migration');
  all(doc, '[data-conv]').forEach((c) => { if (c !== talk) c.remove(); });
  if (talk) {
    all(talk, '[data-new]').forEach((row) => row.removeAttribute('data-new'));
    swap(talk, { mkappworks: 'yumi', 'May 13, 2026': 'just now' });
    text(talk, 'ul[aria-label="Comments"] [aria-hidden="true"]', 'Y');
    all(talk, '.prose').forEach((p) => { p.innerHTML = '<p>Do tokens created before this change keep working?</p>'; });
    if (fresh) {
      talk.dataset.pull = 'none';
      talk.dataset.tourWait = '';
      talk.addEventListener('tour:arrive', () => { delete talk.dataset.pull; view?.syncConversations?.(); tidy(); const d = talk.querySelector('details'); if (d) d.open = true; });
    } else talk.dataset.resolved = 'daisy';
    view?.syncConversations?.();
  }
  arriveBy(doc, '[data-pull-header] a[data-when="ci=failure"]', '[data-mock-set="ci=failure"]');
  if (typed['#body']) all(doc, '#desc-prose > [data-when="own=yes"]').forEach((el) => { el.innerHTML = render(typed['#body']); });
  const asked = doc.querySelector<HTMLElement>('[data-show-for="reviewers:aki"]');
  const approved = Array.from(asked?.parentElement?.children ?? []).find((li) => li.textContent?.includes('review-bot'))?.lastElementChild;
  if (asked) {
    swap(asked, { aki: 'yumi', A: 'Y' });
    const waiting = asked.lastElementChild, done = approved?.cloneNode(true) as HTMLElement | undefined;
    if (done && fresh) {
      done.dataset.approval = done.dataset.tourWait = '';
      done.addEventListener('tour:arrive', () => waiting?.remove());
      asked.append(done);
    } else if (done) waiting?.replaceWith(done);
  }
  all(doc, '[data-fold-chip] a[title="malith"]').forEach((el) => { el.title = 'yumi'; el.setAttribute('aria-label', 'yumi'); el.textContent = 'Y'; });
  // The mock writes these again on every change, some of them after it announces the change.
  const tidy = () => {
    all(doc, 'details > summary > .flex-1').filter((el) => el.textContent?.trim().startsWith('Stack')).forEach((el) => { el.textContent = fresh ? 'Stack 2 of 2 · yumi' : el.textContent?.replace(/\baki\b/g, 'yumi') ?? ''; });
    all(doc, '[data-look-note]').forEach((el) => { el.textContent = el.textContent?.replace(/Last comment .*/, 'Last comment just now') ?? ''; });
    all(doc, 'main section').forEach((el) => swap(el, { '@malith': '@daisy' }));
    // The fix added a fourth commit to #341.
    if (!fresh && !/pull=34[02]/.test(doc.location.hash)) {
      text(doc, '[data-n="commits"]', '4');
      text(doc, '[data-pull-commits]', '4 commits');
      all(doc, '#pr-timeline > li').forEach((li) => swap(li, { '(3 commits)': '(4 commits)' }));
    }
    all(doc, '#pr-timeline > li').forEach((li) => {
      if (li.textContent?.includes('merged this')) swap(li, { malith: 'daisy' });
      if (li.textContent?.includes('reviewed the changes')) swap(li, { malith: 'yumi' });
      if (!fresh) text(li, 'time', 'just now');
    });
  };
  doc.addEventListener('mock:state', () => { tidy(); setTimeout(tidy); });
  tidy();
  const opened = doc.querySelector('#pr-description header time');
  const day = opened?.textContent ?? '';
  const redate = () => { if (opened) opened.textContent = doc.location.hash.includes('pull=340') ? day : 'just now'; };
  doc.addEventListener('mock:state', redate);
  redate();
  const places = (from: string, to: string) => all(doc, '[data-stack-place], main button').forEach((el) => el.childNodes.forEach((n) => { if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim().endsWith(from)) n.textContent = n.textContent.replace(from, to); }));
  if (fresh) {
    css.push('nav a[href^="pr_checks"] > .text-success, #merge-box, [data-stack-card] li:has([data-pull="342"]), #pr-timeline > li[data-when*="own=yes"]:not([data-tour-now]), #activity-more, [data-show-for^="labels:"], [data-show-for^="assignees:"], [data-fold] > li:has([aria-label="review-bot"]) { display: none !important; }');
    // The mock redraws these on every change of pull request.
    const redraw = () => {
      places('of 3', 'of 2');
      all(doc, '[data-empty-for="labels"], [data-empty-for="assignees"]').forEach((el) => { el.hidden = false; });
    };
    doc.addEventListener('mock:state', redraw);
    redraw();
    const stacked = all(doc, '#pr-timeline > li').find((li) => li.textContent?.includes('stacked this on'));
    if (stacked) { stacked.dataset.tourNow = ''; text(stacked, 'time', 'just now'); }
    const milestone = doc.querySelector('[data-pick="milestone"]')?.parentElement?.nextElementSibling;
    if (milestone) milestone.innerHTML = '<span class="text-xs text-muted-foreground">No milestone</span>';
  }
  else {
    css.push('#pr-timeline > li:has([data-open]), .tour-two [data-merge-note="stack-above"] { display: none !important; }');
    // #342 is stacked on top only now, so that it doesn't come from nowhere.
    const above = doc.querySelector<HTMLElement>('[data-stack-card] li:has([data-pull="342"])');
    if (above) {
      above.dataset.tourWait = '';
      doc.documentElement.classList.add('tour-two');
      places('of 3', 'of 2');
      above.addEventListener('tour:arrive', () => { doc.documentElement.classList.remove('tour-two'); places('of 2', 'of 3'); });
    }
  }
  const style = doc.createElement('style');
  style.textContent = css.join('\n');
  doc.head.append(style);
}

// The failing test, the file that fixes it and the checks that run again are all on #341.
const ANON = 'auth_test.go:64: request without a token: got status 500, want 403';
function stageFix(doc: Document, page: string) {
  if (page === 'pr_checks.html') {
    doc.querySelector<HTMLElement>('[data-mock-role="reader"]')?.click();
    all(doc, '[data-pull-header] a').forEach((a) => { if (a.textContent?.includes('below can')) a.dataset.tourWait = ''; });
    all(doc, 'nav[aria-label="Pull request views"] .rounded-full:not([data-when])').forEach((el) => el.remove());
    text(doc, 'nav a[href="pr.html#tab=conversation"] > .font-mono', '1');
    all(doc, '[data-pull-header] button').forEach((b) => b.childNodes.forEach((n) => { if (n.nodeType === Node.TEXT_NODE) n.textContent = n.textContent!.replace('2 of 3', '2 of 2'); }));
    // Running again means the fix is in, as a fourth commit.
    if (doc.location.search.includes('running')) {
      text(doc, 'nav a[href="pr_commits.html"] > .font-mono', '4');
      swap(doc.body, { '3 commits': '4 commits' });
      const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) if (/^\s*(on commit )?9c8e2a4\s*$/.test(n.textContent ?? '')) n.textContent = n.textContent!.replace('9c8e2a4', 'b72f4d1');
    }
    const recent = () => all(doc, '#cards p, #cards p > a').forEach((p) => p.childNodes.forEach((n) => { if (n.nodeType === Node.TEXT_NODE) n.textContent = n.textContent!.replace(/\d hours? ago/, 'just now').replace(', TestTokenScopes', '').replace('#150', '#148'); }));
    recent();
    arriveBy(doc, '[data-pull-header] a[data-when="passing"]', '[data-mock-state="passing"]');
    doc.querySelector('[data-pull-header] a[data-when="passing"]')?.addEventListener('tour:arrive', recent);
  }
  if (page === 'actions_run.html') {
    const story: [string | RegExp, string][] = [
      ['fix: retry webhook deliveries with backoff', 'Add OAuth scopes to access tokens'], ['#349', '#341'], ['daisy/webhook-retry', 'daisy/oauth-scopes'], ['0cfa3e4', '9c8e2a4'],
      [/3 hours ago/, 'just now'], ['TestDispatchRetry', 'TestRequireScope'], [/dispatch_test\.go:88:.*/, ANON], ['internal/webhook', 'internal/middleware'],
    ];
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.parentElement?.closest('script, style')) continue;
      const told = story.reduce((t, [from, to]) => t.replace(from, to), n.textContent ?? '');
      if (told !== n.textContent) n.textContent = told;
    }
    // The sample log has a second failing test, which this fix has nothing to do with.
    all(doc, '#job-steps tr').forEach((tr) => { if (/TestDispatchBackoff|dispatch_test/.test(tr.textContent ?? '')) tr.remove(); });
  }
  if (page === 'edit_file.html') {
    const editor = doc.querySelector<HTMLElement>('.cz-editor');
    const line = editor && all(editor, ':scope > div > span:last-child').find((l) => l.textContent?.includes('if !slices.Contains(token.Scopes'));
    if (editor && line) { line.dataset.tourLine = ''; editor.scrollTop = line.offsetTop - editor.offsetTop - 150; }
    text(doc, '#ef-direct-label .font-mono', 'daisy/oauth-scopes');
    text(doc, '#ef-submit + p > .font-mono', 'daisy/oauth-scopes');
  }
}

export function stagePage(doc: Document, tour: string, step: TourStep | null, typed: Typed) {
  const page = doc.location.pathname.split('/').pop() ?? '';
  const fresh = !!step?.fresh;
  // A file picker can't be shown, or opened, without the visitor's own click, so the tour's press queues the files.
  if (page === 'release_new.html') {
    const queue = doc.getElementById('asset-queue');
    text(doc, '#asset-queue li:first-child .text-xs span:first-child', '18.4 MB');
    queue?.children[1]?.remove();
    doc.getElementById('asset-choose')?.addEventListener('click', (e) => { e.stopImmediatePropagation(); queue?.classList.remove('hidden'); }, { capture: true });
  }
  if (tour === 'hero' && page === 'issues.html') {
    const row = doc.querySelector('[data-shortcut-list] a[href="issue_detail.html"]')?.closest('li');
    if (row) swap(row, { 'v0.3 — UI overhaul': 'v1.0 release', '4': '2' });
  }
  if (tour === 'hero' && page === 'pr.html') all(doc, 'nav a[href^="pr_checks"] > .text-success').forEach((el) => el.remove());
  if (tour === 'stack' && page === 'pull_new.html') {
    // The pull request it opens has three commits and four files.
    all(doc, 'a[href="#compare-changes"] strong').forEach((el) => { el.textContent = el.textContent!.replace('2 commits', '3 commits').replace('2 changed', '4 changed'); });
    const totals = doc.querySelector('a[href="#compare-changes"]')?.parentElement;
    if (totals) swap(totals, { '+6': '+41', '−1': '−5' });
    text(doc, '#compare-commits-title', '3 commits');
    const last = doc.querySelector('#compare-commits-title + ol > li:last-child');
    const third = last?.cloneNode(true) as HTMLElement | undefined;
    if (third) { swap(third, { 'Enforce scopes on API routes': 'Pick scopes when creating a token', e4f5a6b: '9c8e2a4' }); last?.after(third); }
  }
  if (tour === 'stack') text(doc, '[aria-label^="User menu"] span', 'D');
  if (tour === 'stack' && page === 'pr.html') stagePull(doc, fresh, typed);
  else if (tour === 'stack') stageFix(doc, page);
  if (tour === 'features') {
    if (page === 'repo_import.html') stageImport(doc);
    if (page === 'admin_mirrors.html' && step) stageMirrors(doc);
    if (page === 'admin_users.html') stageUsers(doc);
    if (page === 'security_secret_alert.html') all(doc, '[aria-label="Alert activity"] p').forEach((p) => { if (p.textContent?.includes('closed this')) { swap(p, { malith: ME }); text(p, 'time', 'just now'); } });
    if (page === 'project.html') stageProjects(doc);
    if (page === 'project_board.html') stageBoard(doc);
    if (step && !fresh) {
      listBefore(doc, page, step.part);
      if (page === 'issue_detail.html') knownIssue(doc);
      if (page === 'pr.html') newMilestoneOnPull(doc);
    }
  }
  if (!fresh) return;
  if (page === 'milestone_detail.html') freshMilestone(doc, typed);
  if (page === 'issue_detail.html') freshIssue(doc, typed);
  if (page === 'discussion_detail.html') freshDiscussion(doc, typed);
  if (page === 'wiki_setup_on_mac.html') freshWiki(doc, typed);
  if (page === 'releases.html') freshRelease(doc, typed);
}
