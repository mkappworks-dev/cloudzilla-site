// Fills the demo's code pages from window.CZ_FILES (scripts/demo-files.mjs). The mocks' code-nav.js browses the tree but
// only has placeholder contents; sync-demo.mjs hooks it to call czDrawCode for each file it shows.
(function () {
  var asks = new URLSearchParams(location.search), ref = asks.get('ref') === window.CZ_BRANCH ? window.CZ_BRANCH : null;
  var FILES = ref ? Object.assign({}, window.CZ_FILES, window.CZ_BRANCH_FILES) : window.CZ_FILES, PATHS = Object.keys(FILES);
  if (ref) PATHS.sort();
  window.CZ_PATHS = PATHS;
  var MOCK_FILE = 'internal/router/router.go';
  var page = location.pathname.split('/').pop().replace(/\.html$/, '');
  var path = asks.get('path') || MOCK_FILE;
  var main;
  var $ = function (sel, el) { return (el || document).querySelector(sel); };

  function href(to, p) {
    var at = ref ? '&ref=' + ref : '';
    if (to === 'tree') return 'tree.html?path=' + p + at;
    if (p === MOCK_FILE && !ref) return to + '.html';
    return to + '.html?path=' + p + at + (to === 'blob' && /\.md$/.test(p) ? '&state=markdown' : '');
  }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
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

  // code-nav.js swaps <main> between files without a reload, so this runs again for each one.
  window.czDrawCode = function (shown, kind) {
    main = $('main') || document.body;
    page = kind;
    path = shown || MOCK_FILE;
    if (kind === 'tree' || kind === 'repo') return;
    if (ref) nameBranch();
    if (path === MOCK_FILE && !ref) return;
    rename();
    if (path !== MOCK_FILE) drawFile(FILES[path] || ['Not in this demo', '', 'The demo has no contents for this file.\n']);
  };

  main = $('main') || document.body;
  if (page === 'pr_files') {
    ref = window.CZ_BRANCH;
    main.querySelectorAll('.diff-file-header a[href="blob.html"]').forEach(function (a) { a.setAttribute('href', href('blob', $('bdi', a.parentElement).textContent.trim())); });
  } else if (page === 'repo') drawFinder();
  else if (page === 'raw' || page === 'edit_file') window.czDrawCode(asks.get('path'), page);
})();
