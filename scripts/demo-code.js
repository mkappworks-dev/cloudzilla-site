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
