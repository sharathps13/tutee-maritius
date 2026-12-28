/* Tutee Connect — the institution shortlist (Mauritius), after the Ireland site's (irelandtutee.netlify.app).
   One list of institution names in localStorage, shared by the directory's cards, its shortlist tray and
   comparison sheet, the floating shortlist button on the home page and the enquiry form's chips. Every change
   goes through window.TCShortlist so they all stay in step; other tabs follow through the storage event.
   Listeners get (list, namesJustAdded). Loaded (defer) on island.html and island-institutions.html, before
   the page scripts. */
(function () {
  'use strict';
  var KEY = 'tcShortlist', MAX = 20, SEEN = 'tc_mu_sl_seen';
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---- the store */
  var fns = [];
  function clean(list) {
    return Array.isArray(list) ? list.filter(function (x) { return typeof x === 'string' && x && x.length < 200; }).slice(0, MAX) : [];
  }
  function load() {
    try { return clean(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch (e) { return []; }
  }
  var list = load();
  // the directory used to hand a single pick to the form through this key; the shortlist replaces it
  try { localStorage.removeItem('selectedUniversity'); } catch (e) { /* storage off */ }
  function emit(before) {
    var added = list.filter(function (n) { return before.indexOf(n) < 0; });
    var gone = before.filter(function (n) { return list.indexOf(n) < 0; });
    if (!added.length && !gone.length) return;
    fns.forEach(function (fn) { fn(list.slice(), added); });
  }
  function save(next) {
    var before = list;
    list = clean(next);
    try { if (list.length) localStorage.setItem(KEY, JSON.stringify(list)); else localStorage.removeItem(KEY); } catch (e) { /* storage off: this page still works */ }
    emit(before);
  }
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY && e.key !== null) return;
    var before = list;
    list = load();
    emit(before);
  });

  // "University of Technology, Mauritius" -> "University of Technology"; "VIT (Mauritius) Education Ltd" -> "VIT Education"
  function shortName(n) {
    return String(n).split(/,| - /)[0].replace(/\s*\(Mauritius\)/i, '').replace(/\s+(Ltd|Limited)\.?$/i, '').trim();
  }
  // Restart one of the notice animations (clearing any earlier one, whose rule would otherwise win)
  // (the reflow is only needed when an earlier one is still on, so nothing forces a layout at load)
  function replay(el, cls) {
    var had = /\bis-(enter|bump|flip|settle)\b/.test(el.className);
    el.classList.remove('is-enter', 'is-bump', 'is-flip', 'is-settle');
    if (had) void el.offsetWidth;
    el.classList.add(cls);
  }

  /* The floating shortlist (home page) and the directory's tray announce changes the same way: a pop, a flipping
     count and a ripple on every add, the label reading "Added: <name>" for a moment, a small settle on a removal,
     and a soft glow every ~10s until the visitor first clicks it. Returns the function to call with
     (list, namesJustAdded). */
  function notice(box, countEl, paintLabel, entrance) {
    var last = -1, timer = null, seen = false;
    try { seen = sessionStorage.getItem(SEEN) === '1'; } catch (e) { /* storage off */ }
    box.addEventListener('click', function () {
      seen = true; box.classList.remove('is-idle');
      try { sessionStorage.setItem(SEEN, '1'); } catch (e) { /* storage off */ }
    });
    return function (l, added) {
      var n = l.length, name = added && added.length ? added[added.length - 1] : '';
      var appearing = n > 0 && last <= 0;
      countEl.textContent = n;
      box.classList.toggle('is-idle', n > 0 && !seen && !REDUCED);
      clearTimeout(timer);
      // reduced motion keeps the words: the label still says what was added
      paintLabel(n, name);
      if (name) timer = setTimeout(function () { paintLabel(n, ''); }, 2500);
      if (!REDUCED) {
        if (appearing && entrance) replay(box, 'is-enter');
        else if (name && last > 0) { replay(box, 'is-bump'); replay(countEl, 'is-flip'); }
        else if (n && n < last) replay(countEl, 'is-settle');
      }
      last = n;
    };
  }

  window.TCShortlist = {
    all: function () { return list.slice(); },
    has: function (n) { return list.indexOf(n) > -1; },
    add: function (n) { if (list.indexOf(n) < 0) save(list.concat([n])); },
    addMany: function (ns) { save(list.concat(ns.filter(function (n) { return list.indexOf(n) < 0; }))); },
    remove: function (n) { save(list.filter(function (x) { return x !== n; })); },
    toggle: function (n) { if (list.indexOf(n) > -1) this.remove(n); else this.add(n); },
    clear: function () { save([]); },
    onChange: function (fn) { fns.push(fn); },
    shortName: shortName,
    notice: notice
  };

  /* ---- home page: the floating shortlist button, one tap from the enquiry form.
     Hidden while the list is empty; rests out of the way while the form is on screen. */
  function initFab() {
    var fab = $('[data-slfab]');
    if (!fab) return;
    var label = $('[data-slfab-label]', fab);
    var cue = notice(fab, $('[data-slfab-count]', fab), function (n, added) {
      label.textContent = added ? 'Added: ' + shortName(added) : n + ' shortlisted';
    }, true);
    function sync(l, added) {
      fab.hidden = !l.length;
      cue(l, added);
    }
    var form = $('#lead-form');
    if (form && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { fab.classList.toggle('is-away', es[0].isIntersecting); }, { threshold: 0.15 }).observe(form);
    }
    window.TCShortlist.onChange(sync);
    sync(list.slice(), []);
  }

  /* ---- home page: the enquiry form shows the shortlist as chips. × takes one off the shortlist everywhere;
     the hidden "shortlist" field always holds exactly what the chips show, and the form's destination and
     "Your brief" line follow it. */
  function initPrefs() {
    var box = $('[data-prefs]');
    if (!box) return;
    var ul = $('[data-prefs-list]', box), input = $('[data-prefs-input]', box), form = box.closest('form');
    var dest = form && $('[data-destination-input]', form), general = dest ? dest.getAttribute('value') || 'General Mauritius Inquiry' : '';
    var labels = $$('[data-destination-label]'), wraps = $$('[data-picked-wrap]');
    function brief(l) {
      var s = l.map(shortName);
      if (s.length <= 2) return s.join(' and ');
      return s.slice(0, 2).join(', ') + ' and ' + (s.length - 2) + ' more';
    }
    function paint(l) {
      input.value = l.join('; ');
      box.classList.toggle('is-empty', !l.length);
      ul.hidden = !l.length;
      ul.innerHTML = l.map(function (n) {
        return '<li><span>' + esc(n) + '</span><button type="button" data-prefs-remove="' + esc(n) + '" aria-label="Remove ' + esc(n) + ' from your shortlist">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></li>';
      }).join('');
      if (dest) dest.value = l.length ? l.join('; ') : general;
      if (form) form.classList.toggle('has-shortlist', l.length > 0);
      if (ready) fade();
      labels.forEach(function (el) { el.textContent = brief(l); });
      wraps.forEach(function (w) { w.classList.toggle('hidden', !l.length); });
    }
    // phones show the chips as one scrolling row: its far edge fades while there is more to see
    function fade() { ul.classList.toggle('is-over', !ul.hidden && ul.scrollWidth - ul.scrollLeft > ul.clientWidth + 2); }
    ul.addEventListener('scroll', fade, { passive: true });
    window.addEventListener('resize', fade);
    // (the form may not be laid out yet at load: measure again whenever it comes into view)
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { if (es[0].isIntersecting) fade(); }).observe(box);
    ul.addEventListener('click', function (e) {
      var b = e.target.closest('[data-prefs-remove]');
      if (!b) return;
      var at = $$('[data-prefs-remove]', ul).indexOf(b);
      window.TCShortlist.remove(b.getAttribute('data-prefs-remove'));
      // keep keyboard focus here: the next chip's ×, or the add link once none are left
      var left = $$('[data-prefs-remove]', ul);
      (left[Math.min(at, left.length - 1)] || $('.prefs__edit', box)).focus({ preventScroll: true });
    });
    var ready = false;
    window.TCShortlist.onChange(paint);
    paint(list.slice());
    ready = true;
  }

  initFab();
  initPrefs();
})();
