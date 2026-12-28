/* Tutee Connect — island-style institution directory.
   Reads window.MU_UNIVERSITIES from assets/js/universities-data.js (generated
   from the HEC registers). Cards are built once; filtering only hides, shows and
   reorders them, so nothing is re-rendered while you type or tap.
   Each card can go on the shortlist (window.TCShortlist, assets/js/tc-shortlist.js), which the home page's
   floating button and enquiry form share; the tray at the bottom shows it. Up to three can be compared. */
(function () {
  'use strict';
  var DATA = (window.MU_UNIVERSITIES || []).slice();
  if (!DATA.length) return;
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Always open the directory at the top. Browsers otherwise restore the last
  // scroll position, which can drop you at the footer when the list is filtered.
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) { /* not allowed */ }
  // 'instant' matters: the page has CSS smooth scrolling, which would otherwise animate this jump
  function toTop() { if (!location.hash && window.scrollY !== 0) window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }
  toTop();
  window.addEventListener('load', toTop);
  window.addEventListener('pageshow', toTop);

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function fold(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function region(u) { var p = u.location.split(', '); return p[p.length - 1]; }
  function isPublic(u) { return !/^Private/.test(u.type); }
  function isPartner(u) { return u.awards === 'Partner awards'; }
  function subjects(u) { return u.programs ? u.programs.split(', ') : []; }
  function awardsLine(u) {
    if (isPartner(u)) return 'Teaches toward a degree awarded by a partner university, so the qualification you earn is the partner’s.';
    if (u.awards === 'Own awards (sub-degree)') return 'Awards its own certificates and diplomas (below degree level).';
    return 'Awards its own degrees.';
  }

  var PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-6 8-12a8 8 0 0 0-16 0c0 6 8 12 8 12z"/><circle cx="12" cy="10" r="3"/></svg>';
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  var TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

  var SL = window.TCShortlist || null;
  var list = $('[data-rows]'), shown = $('[data-shown]'), empty = $('[data-empty]');
  var state = { q: '', awards: '', sector: '', subject: '', region: '', sort: 'register' };
  var picks = [];

  // what each card shows about the institution
  function kind(u) {
    return { 'Public University': 'Public university', 'Degree-Awarding Institution': 'Degree-awarding institution', 'Specialised Institution': 'Specialised institution' }[u.type] || 'Private institution';
  }
  function awardsTag(u) { return isPartner(u) ? 'Partner awards' : u.awards === 'Own awards (sub-degree)' ? 'Own diplomas' : 'Own awards'; }
  function awardsWho(u) { return isPartner(u) ? 'A partner university' : u.awards === 'Own awards (sub-degree)' ? 'Itself (certificates & diplomas)' : 'Itself (own degrees)'; }
  // the visible word stays in the button's name (aria-pressed says whether it is on); the name of the place follows, unseen
  function pickHtml(on, name) { return '<i>' + (on ? TICK : PLUS) + '</i>' + (on ? 'Shortlisted' : 'Shortlist') + (name ? '<span class="sr-only"> ' + esc(name) + '</span>' : ''); }

  // ---- build every card once (filtering only hides, shows and reorders them); one parse for all 41
  list.innerHTML = DATA.map(function (u, i) {
    u._q = fold([u.name, u.location, u.type, u.awards, u.programs, u.alt].join(' '));
    var on = SL ? SL.has(u.name) : false, aw = isPartner(u) ? 'partner' : 'own';
    return '<li class="ucard' + (u.ranked ? ' ucard--ranked' : '') + (on ? ' is-on' : '') + (i < 12 && !REDUCED ? ' intro' : '') + '" data-aw="' + aw + '" style="--i:' + i + '">' +
      '<div class="ucard__top"><div class="urank"><b>' + (u.rank < 10 ? '0' : '') + u.rank + '</b><small>' + esc(kind(u)) + '</small></div>' +
        (u.ranked ? '<span class="utype is-ranked" title="THE World University Rankings 2026">THE 1201–1500</span>' : '<span class="utype" data-aw="' + aw + '">' + awardsTag(u) + '</span>') + '</div>' +
      '<h2 data-name>' + esc(u.name) + '</h2>' +
      '<p class="uloc">' + PIN + '<span data-loc>' + esc(u.location) + '</span></p>' +
      // phones: each card is one row; this line stands in for the type and place, and the button opens the rest
      '<p class="umeta m-only">' + esc(kind(u) + ' in ' + region(u)) + '</p>' +
      '<button class="umore m-only" type="button" data-more aria-expanded="false" aria-label="Details: ' + esc(u.name) + '"></button>' +
      '<div class="subjects">' + subjects(u).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>' +
      '<div class="ucard__foot"><div>Who awards the degree<b>' + awardsWho(u) + '</b></div>' +
        '<button class="cmp-pick" type="button" data-cmp aria-pressed="false" aria-label="Compare ' + esc(u.name) + '">' + PLUS + '<span>Compare</span></button>' +
        '<button class="slpick" type="button" data-pick aria-pressed="' + on + '">' + pickHtml(on, u.name) + '</button></div></li>';
  }).join('');
  Array.prototype.forEach.call(list.children, function (li, i) {
    var u = DATA[i];
    u._el = li; u._name = li.querySelector('[data-name]'); u._loc = li.querySelector('[data-loc]'); u._pick = li.querySelector('[data-pick]'); u._cmp = li.querySelector('[data-cmp]');
    li._u = u;
  });

  // ---- filter controls
  var subjCount = {};
  DATA.forEach(function (u) { subjects(u).forEach(function (s) { subjCount[s] = (subjCount[s] || 0) + 1; }); });
  var subjSel = $('[data-subject]');
  Object.keys(subjCount).sort(function (a, b) { return subjCount[b] - subjCount[a] || a.localeCompare(b); }).forEach(function (s) {
    var o = document.createElement('option'); o.value = s; o.textContent = s + ' (' + subjCount[s] + ')'; subjSel.appendChild(o);
  });
  var regCount = {};
  DATA.forEach(function (u) { var r = region(u); regCount[r] = (regCount[r] || 0) + 1; });
  var regSel = $('[data-region]');
  Object.keys(regCount).sort(function (a, b) { return regCount[b] - regCount[a] || a.localeCompare(b); }).forEach(function (r) {
    var o = document.createElement('option'); o.value = r; o.textContent = r + ' (' + regCount[r] + ')'; regSel.appendChild(o);
  });

  function highlight(text) {
    if (!state.q) return esc(text);
    var f = fold(text), q = fold(state.q.trim()), i = q ? f.indexOf(q) : -1;
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }

  var lastOrder = '';
  function apply() {
    var q = fold(state.q.trim()), count = 0;
    var vis = DATA.filter(function (u) {
      var ok = !(q && u._q.indexOf(q) < 0) &&
        !(state.awards === 'own' && isPartner(u)) && !(state.awards === 'partner' && !isPartner(u)) &&
        !(state.sector === 'public' && !isPublic(u)) && !(state.sector === 'private' && isPublic(u)) &&
        !(state.subject && subjects(u).indexOf(state.subject) < 0) &&
        !(state.region && region(u) !== state.region);
      u._el.hidden = !ok;
      if (ok) count++;
      return ok;
    });
    // highlight only touches text nodes of matching rows
    DATA.forEach(function (u) { if (!u._el.hidden) { u._name.innerHTML = highlight(u.name); u._loc.innerHTML = highlight(u.location); } });
    var order = DATA.slice();
    if (state.sort === 'az') order.sort(function (a, b) { return a.name.localeCompare(b.name); });
    else if (state.sort === 'subjects') order.sort(function (a, b) { return subjects(b).length - subjects(a).length || a.rank - b.rank; });
    else order.sort(function (a, b) { return a.rank - b.rank; });
    var key = order.map(function (u) { return u.rank; }).join(',');
    if (key !== lastOrder) { order.forEach(function (u) { list.appendChild(u._el); }); lastOrder = key; }
    shown.textContent = String(count);
    empty.classList.toggle('hidden', vis.length > 0);
  }

  $$('[data-filter]').forEach(function (g) {
    var key = g.getAttribute('data-filter');
    g.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      $$('button', g).forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      state[key] = b.getAttribute('data-value');
      apply();
    });
  });
  var search = $('[data-search]'), t = 0;
  if (search) search.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { state.q = search.value; apply(); }, 100); });
  subjSel.addEventListener('change', function () { state.subject = subjSel.value; apply(); });
  regSel.addEventListener('change', function () { state.region = regSel.value; apply(); });
  $('[data-sort]').addEventListener('change', function (e) { state.sort = e.target.value; apply(); });
  $$('[data-reset]').forEach(function (b) {
    b.addEventListener('click', function () {
      state.q = state.awards = state.sector = state.subject = state.region = '';
      if (search) search.value = '';
      subjSel.value = ''; regSel.value = '';
      $$('[data-filter]').forEach(function (g) { $$('button', g).forEach(function (x, i) { x.classList.toggle('on', i === 0); x.setAttribute('aria-pressed', i === 0 ? 'true' : 'false'); }); });
      apply();
    });
  });

  // ---- cards: shortlist, compare, details (phones)
  function goToForm() {
    var target = $('[data-contact-href]');
    var href = target ? target.getAttribute('data-contact-href') : './#lead-form';   // "/" is the canonical home (netlify.toml serves island.html there)
    var a = document.createElement('a'); a.href = href; document.body.appendChild(a); a.click(); // lets the page-wave transition run
  }
  list.addEventListener('click', function (e) {
    var li = e.target.closest('.ucard');
    if (!li) return;
    var u = li._u;
    if (e.target.closest('[data-pick]')) { if (SL) SL.toggle(u.name); return; }
    if (e.target.closest('[data-cmp]')) { togglePick(u); return; }
    var more = e.target.closest('[data-more]');
    if (more) more.setAttribute('aria-expanded', li.classList.toggle('is-open') ? 'true' : 'false');
  });

  // Only buttons whose state changed are redrawn, so the others' attention cue keeps its rhythm
  function paintPick(u) {
    var on = SL.has(u.name);
    if (u._pick.getAttribute('aria-pressed') === String(on)) return;
    u._pick.setAttribute('aria-pressed', on ? 'true' : 'false');
    u._pick.innerHTML = pickHtml(on, u.name);
    u._el.classList.toggle('is-on', on);
  }

  // ---- the shortlist tray: the count, the last names added, clear, and on to the free counselling form
  var sl = $('[data-sltray]'), slCount = $('[data-sltray-count]'), slNames = $('[data-sltray-names]');
  var slCue = SL && sl ? SL.notice(sl, slCount, function (n, added) {
    var all = SL.all();
    slNames.innerHTML = (added ? '<span class="sltray__added">Added: ' + esc(SL.shortName(added)) + '</span>'
      : esc(all.slice(-2).map(SL.shortName).join(', ')) + (n > 2 ? ' +' + (n - 2) + ' more' : '')) +
      '<small>' + n + (n === 1 ? ' institution' : ' institutions') + ' shortlisted</small>';
  }, false) : null;
  function paintTray(added) {
    if (!sl) return;
    var n = SL.all().length;
    sl.classList.toggle('is-on', n > 0);
    sl.inert = !n;
    document.body.classList.toggle('has-sltray', n > 0);
    slCue(SL.all(), added || []);
  }
  if (SL && sl) {
    $('[data-sltray-clear]', sl).addEventListener('click', function () { SL.clear(); });
    $('[data-sltray-go]', sl).addEventListener('click', goToForm);   // the shortlist is already saved
    SL.onChange(function (l, added) {
      DATA.forEach(paintPick);
      paintTray(added);
      if (!sheet.hidden) paintSheetPicks();
    });
  }

  // ---- compare (up to three side by side)
  var tray = $('[data-tray]'), trayPicks = $('[data-tray-picks]');
  function syncPicks() {
    DATA.forEach(function (u) {
      var on = picks.indexOf(u) > -1;
      if (u._cmp.getAttribute('aria-pressed') === String(on)) return;
      u._cmp.setAttribute('aria-pressed', on ? 'true' : 'false');
      u._cmp.innerHTML = (on ? TICK : PLUS) + '<span>Compare</span>';
    });
    trayPicks.innerHTML = picks.map(function (u, i) { return '<span><em>' + esc(u.name) + '</em><button type="button" data-unpick="' + i + '" aria-label="Remove ' + esc(u.name) + '">×</button></span>'; }).join('') +
      (picks.length < 3 ? '<span style="opacity:.6"><em>' + (3 - picks.length) + ' more can be added</em></span>' : '');
    tray.classList.toggle('show', picks.length > 0);
    $('[data-compare-open]').disabled = picks.length < 2;
  }
  function togglePick(u) {
    var i = picks.indexOf(u);
    if (i > -1) picks.splice(i, 1);
    else { if (picks.length >= 3) picks.shift(); picks.push(u); }
    syncPicks();
  }
  trayPicks.addEventListener('click', function (e) { var b = e.target.closest('[data-unpick]'); if (b) { picks.splice(+b.getAttribute('data-unpick'), 1); syncPicks(); } });
  $('[data-tray-clear]').addEventListener('click', function () { picks = []; syncPicks(); });
  // "Enquire about these": they go on the shortlist, then on to the free counselling form
  $('[data-tray-enquire]').addEventListener('click', function () {
    if (!picks.length) return;
    if (SL) SL.addMany(picks.map(function (u) { return u.name; }));
    goToForm();
  });

  // ---- comparison sheet
  var sheet = $('[data-sheet]'), table = $('[data-compare]'), lastFocus = null;
  function paintSheetPicks() {
    $$('[data-sheet-pick]', table).forEach(function (b) {
      var on = SL.has(b.getAttribute('data-sheet-pick'));
      if (b.getAttribute('aria-pressed') === String(on)) return;
      b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.innerHTML = pickHtml(on);
    });
  }
  table.addEventListener('click', function (e) { var b = e.target.closest('[data-sheet-pick]'); if (b && SL) SL.toggle(b.getAttribute('data-sheet-pick')); });
  function openSheet() {
    if (picks.length < 2) return;
    var rows = [
      ['Location', function (u) { return esc(u.location); }],
      ['Type', function (u) { return esc(u.type); }],
      ['Who awards it', function (u) { return esc(u.awards); }],
      ['Subjects', function (u) { return '<div class="subjects">' + subjects(u).map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>'; }],
      ['Ranking', function (u) { return u.ranked ? 'THE World University Rankings 2026: 1201–1500' : 'Not ranked'; }]
    ];
    if (SL) rows.push(['Shortlist', function (u) { var on = SL.has(u.name); return '<button class="slpick" type="button" data-sheet-pick="' + esc(u.name) + '" aria-pressed="' + on + '">' + pickHtml(on) + '</button>'; }]);
    table.innerHTML = '<thead><tr><th></th>' + picks.map(function (u) { return '<th>' + esc(u.name) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><th>' + r[0] + '</th>' + picks.map(function (u) { return '<td>' + r[1](u) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
    lastFocus = document.activeElement;
    sheet.hidden = false;
    $('.sheet-head .round-btn', sheet).focus();
  }
  function closeSheet() { sheet.hidden = true; if (lastFocus) lastFocus.focus(); }
  $('[data-compare-open]').addEventListener('click', openSheet);
  $$('[data-sheet-close]', sheet).forEach(function (b) { b.addEventListener('click', closeSheet); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });

  // arriving from the landing page's "find your fit" with a subject already chosen
  try {
    var handed = localStorage.getItem('dirSubject');
    if (handed) { localStorage.removeItem('dirSubject'); if (subjCount[handed]) { state.subject = handed; subjSel.value = handed; } }
  } catch (err) { /* storage unavailable */ }

  syncPicks();
  if (SL) paintTray([]);
  apply();
})();
