/* Tutee Connect — Study in Mauritius, island edition.
   Interactions and animated canvas backgrounds for island.html and
   island-institutions.html. External file (not inline) so the site's CSP
   `script-src 'self'` holds. Lead-form behaviour mirrors assets/js/main.js §9
   and posts to the same /api/enquiry Netlify function. */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.remove('no-js');
  var MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var REDUCED = !!(MOTION && MOTION.matches);
  // the setting can also be switched on while the page is open (videos stop then)
  function onMotionReduce(cb) {
    if (!MOTION) return;
    var h = function (e) { if (e.matches) cb(); };
    if (MOTION.addEventListener) MOTION.addEventListener('change', h); else if (MOTION.addListener) MOTION.addListener(h);
  }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function onVisible(el, cb, opts) {
    if (!('IntersectionObserver' in window)) { cb(true); return null; }
    var io = new IntersectionObserver(function (entries) { entries.forEach(function (e) { cb(e.isIntersecting, e); }); }, opts || { threshold: 0 });
    io.observe(el);
    return io;
  }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* Page geometry for the scroll handlers. The nav, the morphing background, the compass and the bottom bar all
     need to know where the sections are on every scroll frame; reading getBoundingClientRect() there forces the
     browser to recalculate layout mid-frame. Instead, each element's position on the page is measured once and
     kept until something actually changes size (ResizeObserver on the page and on each tracked element, window
     resize, web fonts arriving), and the on-screen position is worked out from scrollY. */
  /* One scroll loop for every scroll-driven feature: a scroll event only books the next animation frame; in that
     frame scrollY and the window height are read once, then each feature runs with them. Reading those values
     (or any layout) after another feature has changed a style makes the browser recalculate layout on the spot,
     so nothing reads the page directly in here: positions come from geo below. */
  var frame = (function () {
    var subs = [], pending = false, inFrame = false, y = 0, vh = 0;   // filled in each frame (reading them now would force an early layout)
    function run() {
      pending = false; y = window.scrollY; vh = window.innerHeight; inFrame = true;
      for (var i = 0; i < subs.length; i++) { try { subs[i](y, vh); } catch (e) { if (window.console) console.error(e); } }
      inFrame = false;
    }
    window.addEventListener('scroll', function () { if (!pending) { pending = true; requestAnimationFrame(run); } }, { passive: true });
    return {
      on: function (f) { subs.push(f); },
      y: function () { return inFrame ? y : window.scrollY; },
      vh: function () { return inFrame ? vh : window.innerHeight; }
    };
  })();

  var geo = (function () {
    var els = [], pos = [], dirty = true, docH = 0;
    var ro = 'ResizeObserver' in window ? new ResizeObserver(function () { dirty = true; }) : null;
    function refresh() {
      var y = window.scrollY;
      for (var i = 0; i < els.length; i++) { var r = els[i].getBoundingClientRect(); pos[i] = { top: r.top + y, bottom: r.bottom + y, height: r.height }; }
      docH = document.documentElement.scrollHeight;
      dirty = false;
    }
    function index(el) {
      var i = els.indexOf(el);
      if (i < 0) { i = els.push(el) - 1; if (ro) ro.observe(el); dirty = true; }
      return i;
    }
    if (ro) { ro.observe(document.body); ro.observe(document.documentElement); }
    window.addEventListener('resize', function () { dirty = true; });
    window.addEventListener('load', function () { dirty = true; });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { dirty = true; });
    return {
      invalidate: function () { dirty = true; },
      // the element's box relative to the viewport right now, like getBoundingClientRect() (top, bottom, height)
      rect: function (el) {
        var i = index(el);
        if (dirty || !ro) refresh();
        var p = pos[i], y = frame.y();
        return { top: p.top - y, bottom: p.bottom - y, height: p.height };
      },
      // the page's full height (document scrollHeight), kept like the positions
      docHeight: function () { if (dirty || !ro) refresh(); return docH; }
    };
  })();

  // run fn when the browser is idle (or after `ms` at the latest)
  function idle(fn, ms) { if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: ms || 2000 }); else setTimeout(fn, 200); }

  /* ---------------------------------------------------------- nav */
  function initNav() {
    var nav = $('[data-nav]'), toggle = $('[data-nav-toggle]');
    if (!nav) return;
    var links = $$('[data-nav-links] a[href^="#"]');
    var sections = links.map(function (a) { return $(a.getAttribute('href')); });
    function update() {
      var y = frame.y(), vh = frame.vh();
      nav.classList.toggle('scrolled', y > 40);
      var current = -1;
      sections.forEach(function (s, i) { if (s && geo.rect(s).top < vh * .4) current = i; });
      links.forEach(function (a, i) { a.classList.toggle('active', i === current); });
    }
    update();
    frame.on(update);
    var drawer = $('[data-drawer]');
    if (toggle && drawer) {
      var openD = function () {
        drawer.classList.add('is-open'); toggle.setAttribute('aria-expanded', 'true');
        document.documentElement.classList.add('menu-open');
        var first = $('.drawer-links a', drawer); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 320);
      };
      var closeD = function (restore) {
        if (!drawer.classList.contains('is-open')) return;
        drawer.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false');
        document.documentElement.classList.remove('menu-open');
        if (restore === true) toggle.focus({ preventScroll: true });   // Esc, × or the backdrop: focus goes back to the menu button
      };
      toggle.addEventListener('click', openD);
      $$('[data-menu-close], a, button[data-ask-ai]', drawer).forEach(function (b) { b.addEventListener('click', function () { closeD(b.hasAttribute('data-menu-close')); if (b.matches('a[href^="#"]')) cvOff(); }); });
      window.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeD(true); });
      window.addEventListener('resize', function () { if (window.innerWidth > 860) closeD(); });
    } else if (toggle) {
      // directory page: the simple drop-down menu
      toggle.addEventListener('click', function () {
        var open = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      });
      var shut = function () { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Open menu'); };
      $$('[data-nav-links] a').forEach(function (a) {
        a.addEventListener('click', shut);
      });
      window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { shut(); toggle.focus(); } });
    }
  }

  /* ---------------------------------------------------------- reveal + counters */
  function initReveal() {
    var els = $$('.reveal');
    if (!('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  function initCounters() {
    $$('[data-count]').forEach(function (el) {
      var target = parseInt(el.getAttribute('data-count'), 10);
      if (REDUCED || !target) return;
      var io = onVisible(el, function (vis) {
        if (!vis) return;
        if (io) io.disconnect();
        var start = performance.now(), dur = 1400;
        (function step(now) {
          var t = Math.min(1, (now - start) / dur);
          el.textContent = String(Math.round(target * ease(t)));
          if (t < 1) requestAnimationFrame(step);
        })(start);
      }, { threshold: .6 });
    });
  }

  /* ---------------------------------------------------------- ripples + parallax */
  function initRipple() {
    document.addEventListener('pointerdown', function (e) {
      var host = e.target.closest && e.target.closest('[data-ripple], .enquire');
      if (!host || REDUCED) return;
      var r = host.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
      var s = document.createElement('span');
      s.className = 'ripple';
      s.style.width = s.style.height = size + 'px';
      s.style.left = (e.clientX - r.left - size / 2) + 'px';
      s.style.top = (e.clientY - r.top - size / 2) + 'px';
      host.appendChild(s);
      setTimeout(function () { s.remove(); }, 750);
    });
  }

  function initParallax() {
    if (REDUCED) return;
    $$('[data-parallax]').forEach(function (el) {
      var k = parseFloat(el.getAttribute('data-parallax')) || .2, active = true;
      onVisible(el.parentElement, function (v) { active = v; });
      frame.on(function (y) { if (active) el.style.transform = 'translate3d(0,' + (y * k).toFixed(1) + 'px,0)'; });
    });
  }

  /* ---------------------------------------------------------- bottles: the message comes out of the bottle */
  function initBottles() {
    var field = $('[data-buoy-field]');
    if (!field) return;
    var root = field;
    // the beach scrolls with the section: palms and shells stand on the sand in front of the water
    var sec = root.closest('section'), top = sec && $('.beach-top', sec);
    if (top && !$('.beach-decor', top)) {
      var deco = document.createElement('div');
      deco.className = 'beach-decor'; deco.setAttribute('aria-hidden', 'true');
      deco.innerHTML = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="palm-leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6fcf8f"/><stop offset=".55" stop-color="#2f9e6f"/><stop offset="1" stop-color="#1f6f50"/></linearGradient></defs></svg><div class="palms"><svg class="palm p-left" viewBox="0 0 240 420" aria-hidden="true"><path class="trunk" d="M132 416 C126 330 112 250 118 160 C121 118 122 92 120 70" fill="none" stroke="#0b5c7a" stroke-width="22" stroke-linecap="round"/><path d="M132 416 C126 330 112 250 118 160 C121 118 122 92 120 70" fill="none" stroke="#b9854d" stroke-width="17" stroke-linecap="round"/><path d="M132 416 C126 330 112 250 118 160 C121 118 122 92 120 70" fill="none" stroke="#8d5f33" stroke-width="17" stroke-dasharray="3 19" /><g class="fronds"><path d="M120 64 C150 40 196 36 232 52 C200 52 172 60 150 76 C176 70 204 76 224 92 C190 86 160 86 132 80 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C92 36 46 32 10 50 C42 50 70 58 92 74 C64 70 36 78 18 96 C52 86 84 84 110 80 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C128 30 160 8 196 6 C170 18 150 36 140 60 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C108 28 76 8 40 8 C66 20 88 38 100 62 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C150 74 172 100 178 132 C162 108 144 94 124 86 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C92 76 72 104 68 136 C84 110 102 96 120 86 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><circle cx="112" cy="78" r="8" fill="#7a5230" stroke="#0b5c7a" stroke-width="2"/><circle cx="127" cy="80" r="7.5" fill="#8d5f33" stroke="#0b5c7a" stroke-width="2"/><circle cx="119" cy="89" r="7" fill="#6e4828" stroke="#0b5c7a" stroke-width="2"/></g></svg><svg class="palm p-left2" viewBox="0 0 240 420" aria-hidden="true"><path class="trunk" d="M132 416 C126 330 112 250 118 160 C121 118 122 92 120 70" fill="none" stroke="#0b5c7a" stroke-width="22" stroke-linecap="round"/><path d="M132 416 C126 330 112 250 118 160 C121 118 122 92 120 70" fill="none" stroke="#b9854d" stroke-width="17" stroke-linecap="round"/><path d="M132 416 C126 330 112 250 118 160 C121 118 122 92 120 70" fill="none" stroke="#8d5f33" stroke-width="17" stroke-dasharray="3 19" /><g class="fronds"><path d="M120 64 C150 40 196 36 232 52 C200 52 172 60 150 76 C176 70 204 76 224 92 C190 86 160 86 132 80 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C92 36 46 32 10 50 C42 50 70 58 92 74 C64 70 36 78 18 96 C52 86 84 84 110 80 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C128 30 160 8 196 6 C170 18 150 36 140 60 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C108 28 76 8 40 8 C66 20 88 38 100 62 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C150 74 172 100 178 132 C162 108 144 94 124 86 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C92 76 72 104 68 136 C84 110 102 96 120 86 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><circle cx="112" cy="78" r="8" fill="#7a5230" stroke="#0b5c7a" stroke-width="2"/><circle cx="127" cy="80" r="7.5" fill="#8d5f33" stroke="#0b5c7a" stroke-width="2"/><circle cx="119" cy="89" r="7" fill="#6e4828" stroke="#0b5c7a" stroke-width="2"/></g></svg><svg class="palm p-right" viewBox="0 0 240 420" aria-hidden="true"><path class="trunk" d="M132 416 C126 330 112 250 118 160 C121 118 122 92 120 70" fill="none" stroke="#0b5c7a" stroke-width="22" stroke-linecap="round"/><path d="M132 416 C126 330 112 250 118 160 C121 118 122 92 120 70" fill="none" stroke="#b9854d" stroke-width="17" stroke-linecap="round"/><path d="M132 416 C126 330 112 250 118 160 C121 118 122 92 120 70" fill="none" stroke="#8d5f33" stroke-width="17" stroke-dasharray="3 19" /><g class="fronds"><path d="M120 64 C150 40 196 36 232 52 C200 52 172 60 150 76 C176 70 204 76 224 92 C190 86 160 86 132 80 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C92 36 46 32 10 50 C42 50 70 58 92 74 C64 70 36 78 18 96 C52 86 84 84 110 80 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C128 30 160 8 196 6 C170 18 150 36 140 60 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C108 28 76 8 40 8 C66 20 88 38 100 62 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C150 74 172 100 178 132 C162 108 144 94 124 86 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><path d="M120 64 C92 76 72 104 68 136 C84 110 102 96 120 86 Z" fill="url(#palm-leaf)" stroke="#0b5c7a" stroke-width="2" stroke-linejoin="round"/><circle cx="112" cy="78" r="8" fill="#7a5230" stroke="#0b5c7a" stroke-width="2"/><circle cx="127" cy="80" r="7.5" fill="#8d5f33" stroke="#0b5c7a" stroke-width="2"/><circle cx="119" cy="89" r="7" fill="#6e4828" stroke="#0b5c7a" stroke-width="2"/></g></svg></div><div class="shells"><svg class="sh s1" viewBox="0 0 40 40"><path d="M20 4 L24 15 L36 15 L26 22 L30 34 L20 27 L10 34 L14 22 L4 15 L16 15 Z" fill="#f2a27a" stroke="#d9805a" stroke-width="1.5" stroke-linejoin="round"/><circle cx="20" cy="19" r="1.4" fill="#d9805a"/></svg><svg class="sh s2" viewBox="0 0 40 36"><path d="M20 32 C8 30 3 20 6 12 C10 4 30 4 34 12 C37 20 32 30 20 32 Z" fill="#fbe3c4" stroke="#d9b48a" stroke-width="1.5"/><path d="M20 31 L20 7 M20 31 L12 9 M20 31 L28 9 M20 31 L7 15 M20 31 L33 15" stroke="#d9b48a" stroke-width="1.3" fill="none" stroke-linecap="round"/><rect x="16" y="30" width="8" height="4" rx="2" fill="#d9b48a"/></svg><svg class="sh s3" viewBox="0 0 44 20"><ellipse cx="12" cy="12" rx="9" ry="6" fill="#e6cfa8"/><ellipse cx="29" cy="10" rx="7" ry="5" fill="#d8bd92"/><ellipse cx="38" cy="14" rx="4.5" ry="3.5" fill="#ecd8b6"/></svg><svg class="sh s4" viewBox="0 0 30 40"><path d="M15 3 C24 8 27 22 22 32 C19 37 11 37 8 32 C3 22 6 8 15 3 Z" fill="#fff1dc" stroke="#d9b48a" stroke-width="1.5"/><path d="M15 6 C18 14 18 26 15 34 M15 6 C11 15 10 25 12 33" stroke="#e5c39a" stroke-width="1.2" fill="none"/></svg><svg class="sh s5" viewBox="0 0 40 40"><path d="M20 4 L24 15 L36 15 L26 22 L30 34 L20 27 L10 34 L14 22 L4 15 L16 15 Z" fill="#f7c27a" stroke="#dca05a" stroke-width="1.5" stroke-linejoin="round"/></svg></div>';
      top.insertBefore(deco, top.firstChild);
    }

    var buoys = $$('.buoy', field), flag = $('[data-flag]', field), hint = $('[data-msg-hint]', field), live = $('[data-flag-live]');
    var fNum = $('[data-flag-num]', flag), fTitle = $('[data-flag-title]', flag), fText = $('[data-flag-text]', flag);
    var fToggle = $('[data-flag-toggle]', flag);
    // the flag folds down to a one-line tab (number and title) so the buoys underneath can be seen and tapped,
    // and opens again from the same button or a tap on the tab
    function fold(min) {
      flag.classList.toggle('min', min);
      if (fToggle) { fToggle.setAttribute('aria-expanded', min ? 'false' : 'true'); fToggle.setAttribute('aria-label', min ? 'Show this signal' : 'Hide this signal'); }
      if (open > -1) place(open);
    }
    if (fToggle) fToggle.addEventListener('click', function (e) { e.stopPropagation(); fold(!flag.classList.contains('min')); });
    flag.addEventListener('click', function () { if (flag.classList.contains('min')) fold(false); });
    var open = -1, overFlag = false, openT = 0, closeT = 0, hoverI = -1;
    var canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    // hang the flag from the top of the buoy's pole, on whichever side has room
    function place(i) {
      var fr = field.getBoundingClientRect(), pole = $('svg', buoys[i]).getBoundingClientRect();
      var px = pole.left + pole.width / 2 - fr.left, py = pole.top - fr.top + pole.height * .06;
      flag.classList.remove('to-left', 'centre');
      flag.style.left = '0px'; flag.style.top = '0px';
      var w = flag.offsetWidth, h = flag.offsetHeight;
      if (px + 4 + w <= fr.width) { flag.style.left = (px + 4) + 'px'; }
      else if (px - 4 - w >= 0) { flag.classList.add('to-left'); flag.style.left = (px - 4 - w) + 'px'; }
      else { flag.classList.add('centre'); flag.style.left = Math.max(0, (fr.width - w) / 2) + 'px'; py = Math.max(0, pole.top - fr.top - h - 6); }
      flag.style.top = Math.max(0, py) + 'px';
    }
    function raise(i) {
      clearTimeout(closeT);
      if (i === open) return;
      var b = buoys[i];
      buoys.forEach(function (x, k) { x.classList.toggle('up', k === i); x.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
      field.classList.add('has-up');
      flag.classList.remove('on', 'min');
      if (fToggle) { fToggle.setAttribute('aria-expanded', 'true'); fToggle.setAttribute('aria-label', 'Hide this signal'); }
      fNum.textContent = 'Signal ' + (i + 1) + ' of ' + buoys.length;
      fTitle.textContent = b.getAttribute('data-title'); fTitle.hidden = false;   // hidden until it has text: no empty heading
      fText.textContent = b.getAttribute('data-text');
      void flag.offsetWidth;
      place(i);
      flag.classList.add('on'); flag.setAttribute('aria-hidden', 'false');
      if (hint) hint.style.opacity = '0';
      if (live) live.textContent = b.getAttribute('data-title') + '. ' + b.getAttribute('data-text');
      open = i;
    }
    function lower() {
      if (open < 0) return;
      buoys[open].classList.remove('up'); buoys[open].setAttribute('aria-pressed', 'false');
      field.classList.remove('has-up');
      flag.classList.remove('on'); flag.setAttribute('aria-hidden', 'true');
      if (hint) hint.style.opacity = '';
      open = -1;
    }
    function maybeLower() { if (open > -1 && hoverI !== open && !overFlag) lower(); }

    buoys.forEach(function (b, i) {
      b.addEventListener('click', function () { clearTimeout(openT); if (i === open) lower(); else raise(i); });
      b.addEventListener('focus', function () { if (b.matches(':focus-visible')) raise(i); });
      if (canHover) {
        b.addEventListener('mouseenter', function () { hoverI = i; clearTimeout(openT); clearTimeout(closeT); openT = setTimeout(function () { if (hoverI === i) raise(i); }, 140); });
        b.addEventListener('mouseleave', function () { if (hoverI === i) hoverI = -1; clearTimeout(openT); clearTimeout(closeT); closeT = setTimeout(maybeLower, 350); });
      }
    });
    if (canHover) {
      flag.addEventListener('mouseenter', function () { overFlag = true; clearTimeout(closeT); });
      flag.addEventListener('mouseleave', function () { overFlag = false; clearTimeout(closeT); closeT = setTimeout(maybeLower, 350); });
    }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') lower(); });
    window.addEventListener('resize', function () { if (open > -1) place(open); });
  }

  /* ---------------------------------------------------------- 02 route: a tide line drawn by your scroll */
  function initTide() {
    var tide = $('[data-tide]');
    if (!tide) return;
    var svg = $('.tide-svg', tide), line = $('[data-tide-line]', tide), ghost = $('[data-tide-ghost]', tide), boat = $('[data-tide-boat]', tide);
    var stops = $$('.tstop', tide), dots = stops.map(function (st) { return $('.tdot', st); });
    var table = [], total = 0, dotLen = [], stOff = [], curL = 0, targetL = 0, raf = 0, near = true;

    function layout() {
      geo.invalidate();
      var tr = tide.getBoundingClientRect(), w = tr.width, h = tr.height;
      stOff = stops.map(function (st) { return st.getBoundingClientRect().top - tr.top; });   // kept, so scrolling needn't measure
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      var pts = dots.map(function (d) { var r = d.getBoundingClientRect(); return { x: r.left + r.width / 2 - tr.left, y: r.top + r.height / 2 - tr.top }; });
      var sway = w > 860 ? Math.min(90, w * .07) : 16;
      var d = 'M' + pts[0].x + ' 0 C' + pts[0].x + ' ' + (pts[0].y * .5) + ' ' + pts[0].x + ' ' + (pts[0].y * .5) + ' ' + pts[0].x + ' ' + pts[0].y;
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i], dy = b.y - a.y, s = i % 2 ? sway : -sway;
        d += ' C' + (a.x + s) + ' ' + (a.y + dy * .45) + ' ' + (b.x + s) + ' ' + (b.y - dy * .45) + ' ' + b.x + ' ' + b.y;
      }
      var last = pts[pts.length - 1];
      d += ' C' + last.x + ' ' + (last.y + 40) + ' ' + last.x + ' ' + (h - 20) + ' ' + last.x + ' ' + h;
      line.setAttribute('d', d); ghost.setAttribute('d', d);
      total = line.getTotalLength();
      line.style.strokeDasharray = total + ' ' + total;
      table = [];
      for (var k = 0, n = 240; k <= n; k++) { var L = total * k / n; table.push([L, line.getPointAtLength(L).y]); }
      dotLen = pts.map(function (p) { return lenAtY(p.y); });
      measure(tr.top); curL = targetL; paint();
    }
    function lenAtY(y) {
      if (!table.length) return 0;
      if (y <= table[0][1]) return 0;
      for (var i = 1; i < table.length; i++) {
        if (table[i][1] >= y) { var a = table[i - 1], b = table[i], t = (y - a[1]) / Math.max(1e-6, b[1] - a[1]); return a[0] + (b[0] - a[0]) * t; }
      }
      return total;
    }
    function measure(top) {
      if (top === undefined) top = geo.rect(tide).top;
      var vh = frame.vh();
      targetL = lenAtY(vh * .58 - top);
      stops.forEach(function (st, i) { if (top + stOff[i] < vh * .85 && !st.classList.contains('near')) st.classList.add('near'); });
    }
    function paint() {
      line.style.strokeDashoffset = (total - curL).toFixed(1);
      var p = line.getPointAtLength(Math.max(0, curL)), q = line.getPointAtLength(Math.min(total, curL + 2));
      var ang = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI - 90;
      boat.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) rotate(' + (ang * .35).toFixed(1) + 'deg)';
      boat.style.opacity = curL > 4 && curL < total - 4 ? '1' : '0';
      stops.forEach(function (st, i) { st.classList.toggle('passed', curL >= dotLen[i] - 2); });
    }
    function tick() {
      raf = 0;
      var d = targetL - curL;
      if (Math.abs(d) > .5 && !REDUCED) { curL += d * .16; raf = requestAnimationFrame(tick); } else curL = targetL;
      paint();
    }
    // only follows the scroll while the route is on or near the screen; it catches up when it comes back
    function onScroll() { if (!near || !ready) return; measure(); if (!raf) raf = requestAnimationFrame(tick); }
    frame.on(onScroll);
    // Drawing the route (measuring every stop and sampling the curve) is the heaviest start-up job on a wide
    // screen, so it waits for the first idle moment after load, or for the route coming within ~1.5 screens,
    // whichever is first; until then nothing of it is on screen.
    var ready = false;
    function activate() { if (ready) return; ready = true; layout(); }
    function relayout() { if (ready) layout(); }
    onVisible(tide, function (v) { near = v; if (!ready) { if (v) activate(); return; } measure(); curL = targetL; paint(); }, { rootMargin: '400px 0px' });   // entering or leaving, 400px out of sight: jump to where the scroll is, exactly as if it had been following all along
    var warm = onVisible(tide, function (v) { if (v) { activate(); if (warm) warm.disconnect(); } }, { rootMargin: '1500px 0px' });
    idle(activate, 2500);
    window.addEventListener('resize', function () { requestAnimationFrame(relayout); });
    if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(tide);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
    if (location.hash) activate();
  }

  /* ---------------------------------------------------------- 04 register: find your fit */
  /* ---------------------------------------------------------- phones: the route as a stepper (one stop at a time, one screen) */
  function initRoute() {
    var tide = $('[data-tide]'); if (!tide) return;
    var list = $('.tide-stops', tide), stops = $$('.tstop', tide); if (!list || !stops.length) return;
    var n = stops.length, cur = 0;
    var ARROW = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
    var pick = document.createElement('div');
    pick.className = 'route-pick'; pick.setAttribute('role', 'tablist'); pick.setAttribute('aria-label', 'Stops on the route');
    pick.style.setProperty('--rn', n - 1);
    pick.innerHTML = '<span class="route-boat" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M6 24 H34 L29 32 H11 Z" fill="#fff"/><path d="M20 22 V4 L32 21 Z" fill="#ff6a4d"/><path d="M19 21 V8 L9 21 Z" fill="#fff6e3"/></svg></span>' +
      stops.map(function (st, i) {
        var t = $('.tmeta span', st), label = t ? t.textContent : 'Stop ' + (i + 1);
        return '<button type="button" role="tab" data-ri="' + i + '" aria-label="' + label.replace(/"/g, '&quot;') + '">' + (i < 9 ? '0' : '') + (i + 1) + '</button>';
      }).join('');
    tide.insertBefore(pick, list);
    var nav = document.createElement('div');
    nav.className = 'route-nav';
    nav.innerHTML = '<button type="button" class="round-btn" data-rp aria-label="Previous stop">' + ARROW('M15 6l-6 6 6 6') + '</button>' +
      '<span class="route-count" data-rc aria-live="polite"></span>' +
      '<button type="button" class="round-btn" data-rn aria-label="Next stop">' + ARROW('M9 6l6 6-6 6') + '</button>';
    tide.appendChild(nav);
    var btns = $$('button', pick), count = $('[data-rc]', nav);
    function go(i) {
      cur = (i + n) % n;
      stops.forEach(function (st, k) { st.classList.toggle('cur', k === cur); });
      btns.forEach(function (b, k) { b.classList.toggle('on', k === cur); b.classList.toggle('done', k < cur); b.setAttribute('aria-selected', k === cur ? 'true' : 'false'); });
      pick.style.setProperty('--ri', cur);
      count.textContent = 'Stop ' + (cur + 1) + ' of ' + n;
    }
    pick.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-ri]'); if (b) go(+b.getAttribute('data-ri')); });
    $('[data-rp]', nav).addEventListener('click', function () { go(cur - 1); });
    $('[data-rn]', nav).addEventListener('click', function () { go(cur + 1); });
    var sx = 0, sy = 0;
    list.addEventListener('touchstart', function (e) { sx = e.changedTouches[0].clientX; sy = e.changedTouches[0].clientY; }, { passive: true });
    list.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) go(cur + (dx < 0 ? 1 : -1));
    }, { passive: true });
    go(0);
  }

  function initFit() {
    var root = $('[data-fit]');
    if (!root) return;
    var chips = $$('.fit-chip', root), count = $('[data-fit-count]', root), label = $('[data-fit-label]', root), names = $('[data-fit-names]', root), link = $('[data-fit-link]', root);
    var shown = 0;
    function esc(t) { return t.replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
    function pick(c) {
      chips.forEach(function (x) { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); });
      var n = +c.getAttribute('data-n'), list = JSON.parse(c.getAttribute('data-names')), subj = c.getAttribute('data-subject');
      var from = shown, t0 = performance.now();
      (function step(now) { var t = REDUCED ? 1 : Math.min(1, (now - t0) / 500); shown = Math.round(from + (n - from) * t); count.textContent = shown; if (t < 1) requestAnimationFrame(step); })(t0);
      label.textContent = (n === 1 ? 'institution teaches ' : 'institutions teach ') + subj;
      names.innerHTML = list.map(function (x, i) { return '<li style="animation-delay:' + i * 60 + 'ms">' + esc(x) + '</li>'; }).join('') + (n > list.length ? '<li class="more" style="animation-delay:180ms">and ' + (n - list.length) + ' more</li>' : '');
      link.firstChild.textContent = 'See all ' + n + ' in the directory ';
      link.setAttribute('data-subject', subj);
    }
    chips.forEach(function (c) { c.addEventListener('click', function () { pick(c); }); });
    // hand the chosen subject to the directory page
    link.addEventListener('click', function () { try { localStorage.setItem('dirSubject', link.getAttribute('data-subject') || ''); } catch (e) { /* storage unavailable */ } });
    if (chips[0]) pick(chips[0]);
  }

  /* ---------------------------------------------------------- 05 reviews: spotlight + drifting notes */
  // The reviews sit far down the page: their set-up (it measures the drifting rows and the spotlight text) waits
  // until the section is within ~1.5 screens, so it costs nothing at load. The HTML already holds the reviews.
  function initSpotlight() {
    var sec = $('[data-tc-reviews]');
    if (!sec || !('IntersectionObserver' in window) || location.hash) { setupSpotlight(); return; }
    var io = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { io.disconnect(); setupSpotlight(); } }, { rootMargin: '1500px 0px' });
    io.observe(sec);
  }
  function setupSpotlight() {
    // Student stories: Tutee Connect's student and parent testimonials (or, if the page held Google reviews, those), in the lantern design.
    // The reviews are in the page (copied from the Google Maps listing); this reads them from the lanterns,
    // runs the spotlight and keeps both rows drifting. If /api/reviews answers (GOOGLE_PLACES_API_KEY set),
    // the same design is redrawn with Google's live reviews. Nothing is ever made up.
    var section = $('[data-tc-reviews]'), spot = $('[data-spotlight]'), T = window.TCReviews;
    if (!section || !spot || !T) return;
    var body = $('[data-spot-body]', spot), nav = $('[data-spot-nav]', spot), count = $('[data-spot-count]', spot);
    var drift = $('[data-tcr-drift]', section), tracks = $$('[data-drift-track]', section);
    var R = [], cur = 0, timer = 0, inView = false, hover = false, kbFocus = false, opened = false;
    function pad(x) { return (x < 10 ? '0' : '') + x; }
    function initials(n) { var w = String(n || '').trim().split(/\s+/); return ((w[0] || 'G').charAt(0) + (w[1] ? w[1].charAt(0) : '')).toUpperCase(); }
    function label(r) { return r.role || T.when(r) || 'Google review'; }
    // each reviewer's illustrated avatar (assets/img/reviewers, named by the lantern's data-avatar); the initials
    // stay for a reviewer who has none, e.g. a new live Google review
    function key(n) { return String(n || '').trim().replace(/\s+/g, ' ').toLowerCase(); }
    var AV = {};
    function av(r) {
      var a = /^av-\d\d$/.test(r.avatar || '') ? r.avatar : '';
      // (the initials stay in the box, unseen, so it keeps the same text baseline and the rows don't shift)
      return a ? '<span class="spot-av has-img" aria-hidden="true">' + T.esc(initials(r.author)) + '<img src="./assets/img/reviewers/' + a + '.webp" alt="" width="124" height="150" loading="lazy" decoding="async"></span>'
        : '<span class="spot-av" aria-hidden="true">' + T.esc(initials(r.author)) + '</span>';
    }

    // the reviews written into the page
    $$('.lantern[data-r]', section).forEach(function (f) {
      var i = +f.getAttribute('data-r');
      R[i] = { author: $('figcaption b', f).textContent, text: $('blockquote', f).textContent, rating: +f.getAttribute('data-rating') || null, authorUri: f.getAttribute('data-profile') || '', avatar: f.getAttribute('data-avatar') || '', role: f.getAttribute('data-role') || '' };
      if (R[i].avatar) AV[key(R[i].author)] = R[i].avatar;
    });
    R = R.filter(Boolean);
    if (!R.length) return;

    function draw() {
      var r = R[cur];
      body.innerHTML = '<blockquote class="spot-quote">' + T.text(r, 'spot-text') + '</blockquote>' +
        '<div class="spot-who">' + av(r) + '<span class="spot-meta">' + T.name(r) +
          '<small>' + T.stars(r.rating, 'Rated') + label(r) + '</small></span></div>' +
        (T.url(r.reviewUri) ? '<p class="spot-src">' + T.link(r, 'Read this review on Google Maps') + '</p>' : '');
      opened = false;
      if (near) clampText(); else clamped = false;
      if (count) count.textContent = pad(cur + 1) + ' / ' + pad(R.length);
      if (faces) $$('.spot-face', faces).forEach(function (f, k) { f.setAttribute('aria-pressed', k === cur ? 'true' : 'false'); });
    }
    // phones: the reviewers as a row of faces under the spotlight (tap one to read theirs); CSS shows it ≤640px
    var faces = null;
    function buildFaces() {
      if (!faces) { faces = document.createElement('div'); faces.className = 'spot-faces'; faces.setAttribute('role', 'group'); faces.setAttribute('aria-label', 'Choose a review'); spot.appendChild(faces);
        faces.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.spot-face'); if (b) pick(+b.getAttribute('data-r')); }); }
      faces.hidden = R.length < 2;
      faces.innerHTML = R.map(function (r, i) {
        return '<button type="button" class="spot-face" data-r="' + i + '" aria-pressed="' + (i === cur ? 'true' : 'false') + '">' + av(r) + '<small>' + T.esc(String(r.author || '').trim().split(/\s+/)[0]) + '<span class="sr-only"> (review ' + (i + 1) + ' of ' + R.length + ')</span></small></button>';
      }).join('');
    }
    function show(i) {
      cur = (i + R.length) % R.length;
      spot.classList.add('swap');
      setTimeout(function () { draw(); spot.classList.remove('swap'); }, REDUCED ? 0 : 320);
    }
    // Auto-advance is not announced (aria-live off); a visitor's own prev / next / note click is.
    // WCAG 2.2.2: a mouse resting on it, keyboard focus inside it, or an opened "Read more" holds the rotation.
    function auto() { clearInterval(timer); if (R.length > 1 && !REDUCED && inView && !hover && !kbFocus && !opened) timer = setInterval(function () { body.setAttribute('aria-live', 'off'); show(cur + 1); }, 8000); }
    function pick(i) { body.setAttribute('aria-live', 'polite'); show(i); auto(); }
    $('[data-spot-prev]', spot).addEventListener('click', function () { pick(cur - 1); });
    $('[data-spot-next]', spot).addEventListener('click', function () { pick(cur + 1); });
    spot.addEventListener('tcr-toggle', function (e) { opened = !!(e.detail && e.detail.open); auto(); });
    spot.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hover = true; auto(); } });
    spot.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hover = false; auto(); } });
    spot.addEventListener('focusin', function (e) { var kb = true; try { kb = e.target.matches(':focus-visible'); } catch (err) { /* older browser */ } if (kb) { kbFocus = true; auto(); } });
    spot.addEventListener('focusout', function (e) { if (!spot.contains(e.relatedTarget)) { kbFocus = false; auto(); } });
    onVisible(spot, function (v) { inView = v; auto(); });
    // "Read more" needs the text measured, which is only cheap once the section is being rendered, so it is set
    // as the spotlight comes within a few hundred pixels of the screen (before it can be seen)
    var near = false, clamped = false;
    function clampText() { T.clamp($('#spot-text', body), innerWidth < 641 ? 4 : 6); clamped = true; }
    onVisible(spot, function (v) { near = v; if (v && !clamped) clampText(); }, { rootMargin: '500px 0px' });

    // ---- the two drifting rows of lanterns: even reviews on top, odd ones below (drifting the other way)
    function lantern(r, i, hidden) {
      return '<figure class="lantern l' + (i % 3) + '" data-r="' + i + '"' + (r.avatar ? ' data-avatar="' + r.avatar + '"' : '') + (hidden ? ' aria-hidden="true"' : '') + '>' +
        '<blockquote>' + T.esc(r.text) + '</blockquote>' +
        '<figcaption>' + av(r) + '<b>' + T.esc(r.author) + '</b>' +
        '<small>' + (r.role ? '<span class="tcr-role">' + T.esc(r.role) + '</span>' : T.stars(r.rating, 'Rated')) + '<button type="button" class="lantern-open" data-r="' + i + '"' + (hidden ? ' tabindex="-1"' : '') + '>Read in full' +
        (hidden ? '' : '<span class="sr-only"> (' + (r.role ? 'testimonial from ' : 'review by ') + T.esc(r.author) + ')</span>') + '</button></small></figcaption></figure>';
    }
    function fillRows() {
      if (!drift) return;
      drift.hidden = R.length < 2;
      var still = REDUCED;
      drift.classList.toggle('still', still);
      tracks.forEach(function (track, k) {
        var idx = []; for (var i = k; i < R.length; i += 2) idx.push(i);
        track.parentNode.hidden = !idx.length;
        if (!idx.length) return;
        var unit = idx.map(function (i) { return lantern(R[i], i); }).join('');
        track.innerHTML = unit;
        if (still) return;
        // the track scrolls a third of its width per loop, so it holds three identical runs,
        // each at least a screen wide (copies are hidden from screen readers and the tab order). The run's width
        // is reckoned from less than the narrowest lantern (230px plus its gap, phones) rather than measured, so setting up never
        // forces a layout; a run can only come out longer than needed, and the drift speed doesn't depend on it.
        var rep = Math.max(1, Math.ceil(window.innerWidth / (idx.length * 200)));
        var copy = idx.map(function (i) { return lantern(R[i], i, true); }).join('');
        var html = unit; for (var n = 1; n < rep * 3; n++) html += copy;
        track.innerHTML = html;
        track.style.animationDuration = Math.round(rep * idx.length * 12 + (k ? 8 : 0)) + 's';
      });
    }
    if (drift) drift.addEventListener('click', function (e) {
      var f = e.target.closest && e.target.closest('.lantern'); if (!f) return;
      pick(+f.getAttribute('data-r')); spot.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
    });
    fillRows(); buildFaces();
    var lastW = innerWidth, rt;
    window.addEventListener('resize', function () { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rt); rt = setTimeout(function () { draw(); fillRows(); }, 200); });

    // ---- live refresh: when the reviews function has a Places API key, redraw with Google's current reviews
    var started = false;
    function start() {
      if (started) return; started = true;
      T.load({ placeId: section.getAttribute('data-place-id') || T.DEFAULT_PLACE, endpoint: section.getAttribute('data-endpoint') || '/api/reviews' }).then(function (d) {
        if (!d || !d.ok || !d.reviews.length) return;          // keep the reviews already on the page
        var sum = $('[data-tcr-summary]', section); if (sum) sum.innerHTML = T.summary(d);
        // the page carries Tutee Connect's own student testimonials (data-role): only the Google rating above refreshes
        if (R.some(function (x) { return x.role; })) return;
        R = d.reviews.map(function (x) { var o = {}; for (var k in x) o[k] = x[k]; o.avatar = AV[key(x.author)] || ''; return o; }); cur = 0;
        nav.hidden = R.length < 2;
        draw(); fillRows(); buildFaces(); auto();
      });
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { io.disconnect(); start(); } }, { rootMargin: '1200px 0px' });
      io.observe(section);
    } else start();
  }

  /* ---------------------------------------------------------- Quick answers on phones: one question per card */
  // The nine <details> stay in the page as they are (search engines and the FAQPage JSON-LD read them).
  // On phones (≤640px) they become a card deck: one open question at a time, a progress bar, prev / next
  // buttons and swipe. Wider screens keep the plain list.
  function initQaCards() {
    var sec = $('#quick-answers'), list = sec && $('.qa-list', sec);
    if (!sec || !list) return;
    var items = $$('.qa', list), mq = window.matchMedia('(max-width: 640px)'), cur = 0, on = false;
    if (items.length < 2) return;
    var prog = document.createElement('div'); prog.className = 'qa-prog'; prog.setAttribute('aria-hidden', 'true');
    prog.innerHTML = '<span data-qa-count></span><span class="qa-bar"><i data-qa-bar></i></span>';
    var nav = document.createElement('div'); nav.className = 'qa-nav';
    nav.innerHTML = '<button class="round-btn" type="button" data-qa-prev aria-label="Previous question"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button><span aria-live="polite" data-qa-live></span><button class="round-btn" type="button" data-qa-next aria-label="Next question"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>';
    list.parentNode.insertBefore(prog, list); list.parentNode.insertBefore(nav, list.nextSibling);
    var cnt = $('[data-qa-count]', prog), bar = $('[data-qa-bar]', prog), live = $('[data-qa-live]', nav);
    // "Read the full answer" needs the answer measured; that waits until the section is within 500px of the
    // screen (it is skipped by the browser until then, and measuring it early would force it to be laid out)
    var qaNear = !('IntersectionObserver' in window);
    onVisible(sec, function (v) { if (v && !qaNear) { qaNear = true; if (on) more(items[cur]); } }, { rootMargin: '500px 0px' });
    function pad(x) { return (x < 10 ? '0' : '') + x; }
    function more(d) {
      var p = $('.qa-a p', d); if (!p || $('.qa-more', d)) return;
      if (p.scrollHeight <= p.clientHeight + 2) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'qa-more'; b.textContent = 'Read the full answer';
      b.addEventListener('click', function () { var full = d.classList.toggle('full'); b.textContent = full ? 'Show less' : 'Read the full answer'; });
      p.parentNode.appendChild(b);
    }
    function show(i, dir) {
      cur = (i + items.length) % items.length;
      items.forEach(function (d, k) { d.classList.toggle('cur', k === cur); d.classList.toggle('back', k === cur && dir < 0); d.classList.remove('full'); var b = $('.qa-more', d); if (b) b.textContent = 'Read the full answer'; });
      cnt.textContent = pad(cur + 1) + ' / ' + pad(items.length);
      bar.style.width = ((cur + 1) / items.length * 100) + '%';
      live.textContent = cur === 0 ? 'Swipe for the next question' : 'Question ' + (cur + 1) + ' of ' + items.length;
      if (qaNear) more(items[cur]);
    }
    function set() {
      if (mq.matches === on) return; on = mq.matches;
      sec.classList.toggle('qa-cards', on);
      items.forEach(function (d) { d.open = on; });   // cards always show their answer; the list starts closed
      if (on) show(cur, 0); else items.forEach(function (d) { d.classList.remove('cur', 'back', 'full'); });
    }
    $('[data-qa-prev]', nav).addEventListener('click', function () { show(cur - 1, -1); });
    $('[data-qa-next]', nav).addEventListener('click', function () { show(cur + 1, 1); });
    // in card mode the question line doesn't fold its card shut
    items.forEach(function (d) { $('summary', d).addEventListener('click', function (e) { if (on) e.preventDefault(); }); });
    var x0 = null, y0 = 0;
    list.addEventListener('touchstart', function (e) { if (!on) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    list.addEventListener('touchend', function (e) {
      if (!on || x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.3) show(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    }, { passive: true });
    if (mq.addEventListener) mq.addEventListener('change', set); else if (mq.addListener) mq.addListener(set);
    set();
  }

  /* ---------------------------------------------------------- 06 FAQ: a deck of question cards */
  function initDeck() {
    var deck = $('[data-deck]');
    if (!deck) return;
    var cards = $$('.qcard', deck), n = cards.length, top = 0;
    var list = $$('[data-deck-list] button');
    function layout() {
      cards.forEach(function (c, i) {
        var k = (i - top + n) % n; // 0 = top of the pile
        c.style.zIndex = String(n - k);
        c.style.transform = k === 0 ? '' : 'translateY(' + (k * 16) + 'px) scale(' + (1 - k * .05) + ') rotate(' + (k % 2 ? 3 : -3) * Math.min(k, 2) / 2 + 'deg)';
        c.style.opacity = k > 3 ? '0' : '1';
        c.setAttribute('aria-hidden', k === 0 ? 'false' : 'true');
        if (k !== 0) c.classList.remove('flipped');
      });
      list.forEach(function (b, i) { b.classList.toggle('on', i === top); if (i === top) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }
    function go(i, dir) {
      var leaving = cards[top];
      if (!REDUCED && i !== top) {
        leaving.style.transition = 'transform .5s cubic-bezier(.5,0,.75,0), opacity .5s ease';
        leaving.style.transform = 'translate(' + (dir < 0 ? 120 : -120) + '%, -6%) rotate(' + (dir < 0 ? 18 : -18) + 'deg)';
        leaving.style.opacity = '0';
        setTimeout(function () { leaving.style.transition = ''; top = (i + n) % n; layout(); }, 380);
      } else { top = (i + n) % n; layout(); }
    }
    function flip() { cards[top].classList.toggle('flipped'); }
    $('[data-deck-next]').addEventListener('click', function () { go(top + 1, 1); });
    $('[data-deck-prev]').addEventListener('click', function () { go(top - 1, -1); });
    $('[data-deck-flip]').addEventListener('click', flip);
    list.forEach(function (b, i) { b.addEventListener('click', function () { if (i !== top) go(i, i > top ? 1 : -1); else flip(); }); });

    // tap to flip, swipe to deal the next card
    var sx = 0, sy = 0, dx = 0, down = false, moved = false;
    deck.addEventListener('pointerdown', function (e) { if (e.target.closest('[data-qc-link]')) return; var c = e.target.closest('.qcard'); if (c !== cards[top]) return; down = true; moved = false; sx = e.clientX; sy = e.clientY; dx = 0; c.classList.add('dragging'); });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      dx = e.clientX - sx;
      if (Math.abs(dx) > 6) moved = true;
      if (moved) cards[top].style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 18 + 'deg)';
    });
    window.addEventListener('pointerup', function () {
      if (!down) return;
      down = false;
      var c = cards[top]; c.classList.remove('dragging');
      if (!moved) { flip(); return; }
      if (Math.abs(dx) > 90) go(top + 1, dx < 0 ? 1 : -1); else layout(); // either direction deals the next card; it flies off the way it was swiped
    });
    deck.setAttribute('tabindex', '0');
    deck.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { go(top + 1, 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { go(top - 1, -1); e.preventDefault(); }
      if ((e.key === 'Enter' || e.key === ' ') && !(e.target.closest && e.target.closest('[data-qc-link]'))) { flip(); e.preventDefault(); }
    });
    layout();
  }

  /* ---------------------------------------------------------- 06 contact: the postcard signs itself and flips when sent */
  function initDesk() {
    var form = $('[data-desk]');
    if (!form) return;
    var name = $('#f-name', form), email = $('#f-email', form), phone = $('#f-phone', form);
    var tideEl = $('[data-tide-fill]', form), count = $('[data-desk-count]', form), send = $('.desk-send', form);
    var bf = {}; $$('[data-bf]', form).forEach(function (el) { bf[el.getAttribute('data-bf')] = { el: el, def: el.textContent, last: '' }; });
    function say(key, val) {
      var b = bf[key], txt = val || b.def;
      if (txt === b.last) return;
      b.last = txt; b.el.textContent = txt; b.el.classList.toggle('set', !!val);
      if (val && !REDUCED) { b.el.classList.remove('flash'); void b.el.offsetWidth; b.el.classList.add('flash'); }
    }
    // the dark fill spreads from wherever the option was pressed
    $$('.opt', form).forEach(function (o) {
      o.addEventListener('pointerdown', function (e) {
        var r = o.getBoundingClientRect(), sp = $('span', o);
        sp.style.setProperty('--x', (e.clientX - r.left) + 'px'); sp.style.setProperty('--y', (e.clientY - r.top) + 'px');
      });
    });
    function check() {
      // study level and start date are selects (Dec 2026); each option carries the words for the brief in data-say
      function picked(n) { var f = $('[name="' + n + '"]', form); if (!f) return null; if (f.tagName === 'SELECT') return f.value ? f.options[f.selectedIndex] : null; return $('input[name="' + n + '"]:checked', form); }
      var lvl = picked('study_level'), itk = picked('intake');
      $$('.fl-sel select', form).forEach(function (x) { x.closest('.fl').classList.toggle('ok', !!x.value); });
      var nm = name.value.trim();
      var ok = {
        name: nm.length >= 2,
        email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()),
        phone: /^[0-9]{7,15}$/.test(phone.value.replace(/\D/g, ''))
      };
      say('name', ok.name ? nm.split(/\s+/)[0] : '');
      say('level', lvl ? lvl.getAttribute('data-say') : '');
      say('intake', itk ? itk.getAttribute('data-say') : '');
      name.closest('.fl').classList.toggle('ok', ok.name);
      email.closest('.fl').classList.toggle('ok', ok.email);
      phone.closest('.fl').classList.toggle('ok', ok.phone);
      var n = (ok.name ? 1 : 0) + (ok.email ? 1 : 0) + (ok.phone ? 1 : 0) + (lvl ? 1 : 0) + (itk ? 1 : 0);
      count.textContent = n; tideEl.style.setProperty('--p', n / 5);
      send.classList.toggle('ready', n === 5);
    }
    form.addEventListener('input', check);
    form.addEventListener('change', check);
    form.addEventListener('reset', function () { setTimeout(check, 0); });
    $('[data-desk-again]', form).addEventListener('click', function () {
      var fields = $('.desk-fields', form); if (fields) fields.inert = false;
      form.reset(); form.classList.remove('sent');
      setTimeout(function () { name.focus({ preventScroll: true }); }, 500);
    });
    // the Mauritius clip only plays while the desk is on screen
    var vid = $('[data-desk-video]', form);
    // its poster is fetched only as the desk comes near, not with the first screen
    if (vid && vid.getAttribute('data-poster')) { var pio = onVisible(form, function (v) { if (v) { vid.setAttribute('poster', vid.getAttribute('data-poster')); vid.removeAttribute('data-poster'); if (pio) pio.disconnect(); } }, { rootMargin: '1600px 0px' }); }
    if (vid && !REDUCED) onVisible(form, function (v) {
      if (v && !(MOTION && MOTION.matches)) { if (vid.preload === 'none') { vid.preload = 'auto'; vid.load(); } var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {}); }
      else vid.pause();
    }, { rootMargin: '200px 0px' });
    if (vid) onMotionReduce(function () { vid.pause(); });
    check();
  }

  /* ---------------------------------------------------------- animated canvas backgrounds */
  var painters = {
    // Sunlight caustics on a lagoon floor: a cheap iterative pattern on a small buffer, scaled up smoothly.
    caustics: function (cv, ctx) {
      var img = null, W = 0, H = 0;
      var alpha = parseFloat(cv.getAttribute('data-alpha') || '0.7');
      return {
        lowres: 12, // backing store is 1/12 of the display size; the browser smooths the upscale
        resize: function (w, h) {
          W = cv.width; H = cv.height;
          img = ctx.createImageData(W, H);
        },
        draw: function (t) {
          var d = img.data, time = t * .0003 + 23, ar = (W / H) * .6;
          for (var y = 0; y < H; y++) {
            var py = (y / H) * 10.05 - 250;
            for (var x = 0; x < W; x++) {
              var px = (x / W) * 10.05 * ar - 250;
              var ix = px, iy = py, c = 1;
              for (var n = 0; n < 3; n++) {
                var tt = time * (1 - (3.5 / (n + 1)));
                var nx = px + Math.cos(tt - ix) + Math.sin(tt + iy);
                var ny = py + Math.sin(tt - iy) + Math.cos(tt + ix);
                ix = nx; iy = ny;
                var a = px * Math.sin(ix + tt) * 200, b = py * Math.cos(iy + tt) * 200;
                c += 1 / Math.sqrt(a * a + b * b);
              }
              c /= 3; c = 1.17 - Math.pow(c, 1.4);
              var v = Math.pow(Math.abs(c), 8);
              var o = (y * W + x) * 4;
              d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = v * 255 * alpha;
            }
          }
          ctx.putImageData(img, 0, 0);
        },
        fps: 24
      };
    },

    // Bioluminescent plankton that drifts and lights up / scatters around the pointer.
    plankton: function (cv, ctx) {
      var parts = [], mouse = { x: -999, y: -999 }, sprite = document.createElement('canvas');
      sprite.width = sprite.height = 32;
      var sc = sprite.getContext('2d'), g = sc.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, 'rgba(190,255,248,1)'); g.addColorStop(.35, 'rgba(111,216,207,.6)'); g.addColorStop(1, 'rgba(31,181,176,0)');
      sc.fillStyle = g; sc.fillRect(0, 0, 32, 32);
      window.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }, { passive: true });
      document.addEventListener('pointerleave', function () { mouse.x = mouse.y = -999; });
      return {
        resize: function (w, h) {
          var n = Math.min(150, Math.round(w * h / 9000));
          parts = [];
          for (var i = 0; i < n; i++) parts.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .2, vy: -Math.random() * .25 - .05, r: Math.random() * 2.2 + .8, ph: Math.random() * 6.28, glow: 0 });
        },
        draw: function (t, w, h) {
          ctx.clearRect(0, 0, w, h);
          ctx.globalCompositeOperation = 'lighter';
          for (var i = 0; i < parts.length; i++) {
            var p = parts[i], dx = p.x - mouse.x, dy = p.y - mouse.y, dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 130) { var f = (130 - dist) / 130; p.vx += dx / dist * f * .35; p.vy += dy / dist * f * .35; p.glow = Math.min(1, p.glow + f * .2); }
            p.glow *= .97; p.vx *= .96; p.vy = p.vy * .96 - .004;
            p.x += p.vx + Math.sin(t * .0006 + p.ph) * .15; p.y += p.vy;
            if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
            if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10;
            var tw = .35 + .3 * Math.sin(t * .002 + p.ph) + p.glow * .8, s = p.r * (4 + p.glow * 5);
            ctx.globalAlpha = Math.max(0, Math.min(1, tw));
            ctx.drawImage(sprite, p.x - s, p.y - s, s * 2, s * 2);
          }
          ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        },
        fps: 60
      };
    },

    // Depth contours, like a nautical chart, slowly shifting; the pointer raises a seamount under it.
    contours: function (cv, ctx) {
      var perm = new Uint8Array(512), cell = 18, cols = 0, rows = 0, vals = null, mouse = { x: -9999, y: -9999, sx: -9999, sy: -9999 };
      for (var i = 0; i < 256; i++) perm[i] = i;
      for (i = 255; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t0 = perm[i]; perm[i] = perm[j]; perm[j] = t0; }
      for (i = 0; i < 256; i++) perm[i + 256] = perm[i];
      function fade(t) { return t * t * (3 - 2 * t); }
      function hash(x, y) { return perm[(perm[x & 255] + y) & 511] / 255; }
      function noise(x, y) {
        var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = fade(xf), v = fade(yf);
        var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
      }
      window.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }, { passive: true });
      var LEVELS = 14;
      return {
        resize: function (w, h) { cols = Math.ceil(w / cell) + 1; rows = Math.ceil(h / cell) + 1; vals = new Float32Array(cols * rows); },
        draw: function (t, w, h) {
          if (mouse.sx < -9000) { mouse.sx = mouse.x; mouse.sy = mouse.y; }
          mouse.sx += (mouse.x - mouse.sx) * .08; mouse.sy += (mouse.y - mouse.sy) * .08;
          var tt = t * .00004, x, y, k;
          for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) {
            var px = x * cell, py = y * cell;
            var n = noise(px * .0032 + tt, py * .0032 - tt * .6) * .7 + noise(px * .008 - tt * 1.3, py * .008 + tt) * .3;
            var dx = px - mouse.sx, dy = py - mouse.sy;
            n += .42 * Math.exp(-(dx * dx + dy * dy) / 26000);
            vals[y * cols + x] = n;
          }
          ctx.clearRect(0, 0, w, h);
          ctx.lineJoin = 'round';
          for (var L = 1; L < LEVELS; L++) {
            var iso = L / LEVELS * 1.3;
            ctx.beginPath();
            for (y = 0; y < rows - 1; y++) for (x = 0; x < cols - 1; x++) {
              var i0 = y * cols + x, a = vals[i0], b = vals[i0 + 1], c = vals[i0 + cols + 1], d = vals[i0 + cols];
              var idx = (a > iso ? 8 : 0) | (b > iso ? 4 : 0) | (c > iso ? 2 : 0) | (d > iso ? 1 : 0);
              if (idx === 0 || idx === 15) continue;
              var X = x * cell, Y = y * cell;
              var top = X + cell * (iso - a) / (b - a), right = Y + cell * (iso - b) / (c - b);
              var bot = X + cell * (iso - d) / (c - d), left = Y + cell * (iso - a) / (d - a);
              switch (idx) {
                case 1: case 14: ctx.moveTo(X, left); ctx.lineTo(bot, Y + cell); break;
                case 2: case 13: ctx.moveTo(bot, Y + cell); ctx.lineTo(X + cell, right); break;
                case 3: case 12: ctx.moveTo(X, left); ctx.lineTo(X + cell, right); break;
                case 4: case 11: ctx.moveTo(top, Y); ctx.lineTo(X + cell, right); break;
                case 5: ctx.moveTo(X, left); ctx.lineTo(top, Y); ctx.moveTo(bot, Y + cell); ctx.lineTo(X + cell, right); break;
                case 6: case 9: ctx.moveTo(top, Y); ctx.lineTo(bot, Y + cell); break;
                case 7: case 8: ctx.moveTo(X, left); ctx.lineTo(top, Y); break;
                case 10: ctx.moveTo(top, Y); ctx.lineTo(X + cell, right); ctx.moveTo(X, left); ctx.lineTo(bot, Y + cell); break;
              }
            }
            var major = L % 4 === 0;
            ctx.strokeStyle = major ? 'rgba(255,214,140,.30)' : 'rgba(214,246,241,.16)';
            ctx.lineWidth = major ? 1.6 : 1;
            ctx.stroke();
          }
        },
        fps: 30
      };
    },

    // Bubbles rising through a reef; the pointer nudges them and pops any it touches.
    bubbles: function (cv, ctx) {
      var bs = [], pops = [], mouse = { x: -999, y: -999 }, W = 0, H = 0;
      window.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }, { passive: true });
      function make(y) { var r = 3 + Math.pow(Math.random(), 2) * 16; return { x: Math.random() * W, y: y == null ? H + r + Math.random() * 200 : y, r: r, v: .35 + r * .045 + Math.random() * .3, ph: Math.random() * 6.28, vx: 0 }; }
      function pop(b) { for (var k = 0; k < 7; k++) { var an = k / 7 * 6.28; pops.push({ x: b.x, y: b.y, vx: Math.cos(an) * (1 + b.r * .08), vy: Math.sin(an) * (1 + b.r * .08), life: 1 }); } pops.push({ ring: true, x: b.x, y: b.y, r: b.r, life: 1 }); }
      return {
        resize: function (w, h) { W = w; H = h; var n = Math.min(70, Math.round(w * h / 22000)); bs = []; for (var i = 0; i < n; i++) bs.push(make(Math.random() * h)); },
        draw: function (t, w, h) {
          ctx.clearRect(0, 0, w, h);
          for (var i = 0; i < bs.length; i++) {
            var b = bs[i], dx = b.x - mouse.x, dy = b.y - mouse.y, d = Math.sqrt(dx * dx + dy * dy);
            if (d < b.r + 4) { pop(b); bs[i] = make(); continue; }
            if (d < b.r + 70) b.vx += (dx / d) * .25;
            b.vx *= .94;
            b.y -= b.v; b.x += Math.sin(t * .002 + b.ph) * .35 + b.vx;
            if (b.y < -b.r - 10) { bs[i] = make(); continue; }
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283);
            ctx.fillStyle = 'rgba(214,246,241,.06)'; ctx.fill();
            ctx.strokeStyle = 'rgba(214,246,241,.45)'; ctx.lineWidth = 1.2; ctx.stroke();
            ctx.beginPath(); ctx.arc(b.x - b.r * .35, b.y - b.r * .35, b.r * .28, 0, 6.283);
            ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
          }
          for (i = pops.length - 1; i >= 0; i--) {
            var p = pops[i]; p.life -= .045;
            if (p.life <= 0) { pops.splice(i, 1); continue; }
            ctx.globalAlpha = p.life;
            if (p.ring) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (2 - p.life), 0, 6.283); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5; ctx.stroke(); }
            else { p.x += p.vx; p.y += p.vy; ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, 6.283); ctx.fillStyle = '#fff'; ctx.fill(); }
          }
          ctx.globalAlpha = 1;
        },
        fps: 60
      };
    },

    // Sun glints: soft, small points of light on the water, kept clear of the text column.
    sparkle: function (cv, ctx) {
      var glints = [], density = parseFloat(cv.getAttribute('data-density') || '1'), xMin = parseFloat(cv.getAttribute('data-xmin') || '0');
      function spawn(w, h) { var x0 = w > 860 ? xMin : 0; return { x: w * (x0 + Math.random() * (1 - x0)), y: h * (.55 + Math.random() * .4), life: 0, max: 30 + Math.random() * 50, s: .6 + Math.random() * 1.2 }; }
      return {
        resize: function (w, h) { glints = []; var n = Math.round(w * h / 30000 * density); for (var i = 0; i < n; i++) { var g = spawn(w, h); g.life = Math.random() * g.max; glints.push(g); } },
        draw: function (t, w, h) {
          ctx.clearRect(0, 0, w, h);
          for (var i = 0; i < glints.length; i++) {
            var g = glints[i]; g.life++;
            if (g.life > g.max) { glints[i] = spawn(w, h); continue; }
            var a = Math.sin(g.life / g.max * Math.PI);
            ctx.globalAlpha = a * .7;
            var grd = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.s * 5);
            grd.addColorStop(0, 'rgba(255,250,225,1)'); grd.addColorStop(1, 'rgba(255,250,225,0)');
            ctx.fillStyle = grd;
            ctx.fillRect(g.x - g.s * 5, g.y - g.s * 5, g.s * 10, g.s * 10);
            ctx.globalAlpha = a * .45;
            ctx.fillStyle = '#fffbe8';
            ctx.fillRect(g.x - g.s * 6, g.y - .5, g.s * 12, 1);
          }
          ctx.globalAlpha = 1;
        },
        fps: 30
      };
    }
  };

  // The two canvases sit in background scenes that aren't showing at load (the route's chart and the reef), so
  // each is set up (sized and given its first frame) at the first idle moment, or as soon as its scene starts to
  // fade in, whichever comes first.
  function initCanvases() {
    $$('canvas[data-bg]').forEach(function (cv) {
      var done = false, layer = cv.closest('.layer');
      function go() { if (done) return; done = true; document.removeEventListener('stage:change', check); setupCanvas(cv); }
      function check() { if (layer.classList.contains('live')) go(); }
      if (!layer || layer.classList.contains('live')) { go(); return; }
      document.addEventListener('stage:change', check);
      idle(go, 3000);
    });
  }
  function setupCanvas(cv) {
    (function () {
      var make = painters[cv.getAttribute('data-bg')];
      var ctx = cv.getContext && cv.getContext('2d');
      if (!make || !ctx) return;
      var p = make(cv, ctx), w = 0, h = 0, running = false, raf = 0, last = 0;
      var phone = window.matchMedia && window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
      var dpr = phone ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      function size() {
        var r = cv.getBoundingClientRect();
        w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
        if (p.lowres) { cv.width = Math.max(24, Math.ceil(w / p.lowres)); cv.height = Math.max(16, Math.ceil(h / p.lowres)); }
        else { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
        p.resize(w, h);
        if (!running) p.draw(performance.now(), w, h);
      }
      function loop(now) {
        if (!running) return;
        raf = requestAnimationFrame(loop);
        if (now - last < 1000 / (phone ? Math.min(20, p.fps || 30) : (p.fps || 30))) return;
        if (document.documentElement.classList.contains('is-scrolling') && now - last < 250) return;   // hold while scrolling
        if (document.documentElement.classList.contains('lite') && now - last < 66) return;            // lite: ~15fps
        last = now;
        p.draw(now, w, h);
      }
      size();
      if ('ResizeObserver' in window) new ResizeObserver(size).observe(cv);
      else window.addEventListener('resize', size);
      if (REDUCED) return;
      var inView = false;
      function sync() {
        var layer = cv.closest('.layer');
        var want = inView && !document.hidden && (!layer || layer.classList.contains('live'));
        if (want && !running) { running = true; raf = requestAnimationFrame(loop); }
        else if (!want && running) { running = false; cancelAnimationFrame(raf); }
      }
      onVisible(cv, function (vis) { inView = vis; sync(); });
      document.addEventListener('visibilitychange', sync);
      document.addEventListener('stage:change', sync);
    })();
  }


  /* ---------------------------------------------------------- STAGE: one fixed, morphing background */
  var SCENES = {
    lagoon: '<span class="mesh m1"></span><span class="mesh m2"></span><span class="mesh m3"></span><span class="mesh m4"></span><span class="spot"></span><span class="grain"></span>',
    chart: '<canvas data-bg="contours"></canvas><span class="coords">20°17′S · 57°33′E · MAURITIUS</span><span class="grain"></span>',
    shore: '<span class="leak l1"></span><span class="leak l2"></span><div class="leaves"><span class="glow g1"></span><span class="glow g2"></span><span class="glow g3"></span><span class="glow g4"></span><span class="ribbon"></span></div><span class="grain"></span>',
    reef: '<div class="rays"></div><canvas data-bg="bubbles"></canvas>',
    dunes: '<div class="halo"></div>' +
      '<div class="dune d1"><svg viewBox="0 0 1440 300" preserveAspectRatio="none"><path d="M0 120 C200 40 420 30 640 110 S1100 200 1440 80 V300 H0Z" fill="#f2c6b4"/></svg></div>' +
      '<div class="dune d2"><svg viewBox="0 0 1440 300" preserveAspectRatio="none"><path d="M0 160 C260 70 520 120 760 150 S1180 60 1440 140 V300 H0Z" fill="#eab09c"/></svg></div>' +
      '<div class="dune d3"><svg viewBox="0 0 1440 300" preserveAspectRatio="none"><path d="M0 170 C300 110 560 200 860 160 S1260 110 1440 170 V300 H0Z" fill="#e39f86"/></svg></div><span class="grain"></span>',
    lanterns: '<div class="lt-stars"></div><div class="lt-moon"></div><div class="lt-sea"></div><div data-lanterns></div>',
    horizon: '<div class="h-sun"></div><div class="cloud c1"></div><div class="cloud c2"></div><div class="cloud c3"></div>' +
      '<div class="jet"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg></div><div class="h-sea"></div><span class="grain"></span>'
  };

  function initStage() {
    var sections = $$('[data-stage]');
    if (!sections.length) return;
    var stage = document.createElement('div');
    stage.className = 'stage'; stage.setAttribute('aria-hidden', 'true');
    var names = [], layers = {}, cur = {}, target = {}, shown = {};
    sections.forEach(function (s) { var n = s.getAttribute('data-stage'); if (names.indexOf(n) < 0) names.push(n); });
    names.forEach(function (n) {
      var el = document.createElement('div');
      el.className = 'layer layer-' + n; el.innerHTML = SCENES[n] || '';
      stage.appendChild(el); layers[n] = el; cur[n] = 0; target[n] = 0;
    });
    var lw = $('[data-lanterns]', stage);
    if (lw) {
      var h = '';
      for (var li = 0; li < 14; li++) h += '<span class="lantern-glow" style="left:' + (4 + Math.random() * 92).toFixed(1) + '%;animation-delay:-' + (Math.random() * 22).toFixed(1) + 's;animation-duration:' + (18 + Math.random() * 12).toFixed(1) + 's;scale:' + (.6 + Math.random() * .7).toFixed(2) + '"></span>';
      lw.innerHTML = h;
    }
    document.body.insertBefore(stage, document.body.firstChild);
    names.forEach(function (n) { cur[n] = target[n] = 0; });

    // Which scene(s) fill the middle of the screen right now? Blend between them in proportion.
    function measure() {
      var vh = frame.vh(), b0 = vh * .1, b1 = vh * .9, total = 0, w = {};
      names.forEach(function (n) { w[n] = 0; });
      sections.forEach(function (s) {
        var r = geo.rect(s);
        var ov = Math.max(0, Math.min(r.bottom, b1) - Math.max(r.top, b0));
        if (ov > 0) { w[s.getAttribute('data-stage')] += ov; total += ov; }
      });
      if (total === 0) {
        // Above the first scene (hero) or below the last (footer): hold the nearest one.
        var first = geo.rect(sections[0]).top > vh * .5;
        w[(first ? sections[0] : sections[sections.length - 1]).getAttribute('data-stage')] = total = 1;
      }
      names.forEach(function (n) { target[n] = w[n] / total; });
    }

    var raf = 0, lastT = 0;
    function tick(now) {
      raf = 0;
      var dt = lastT ? Math.min(100, now - lastT) : 16; lastT = now;
      var k = REDUCED ? 1 : 1 - Math.exp(-dt / 180); // time-based easing: same feel at any frame rate
      var moving = false, changed = false;
      names.forEach(function (n) {
        var d = target[n] - cur[n];
        if (Math.abs(d) > .002) { cur[n] += d * k; moving = true; } else cur[n] = target[n];
        var o = cur[n].toFixed(3);
        if (o !== shown[n]) { layers[n].style.opacity = o; shown[n] = o; }   // only layers whose opacity changed
        var live = cur[n] > .01;
        if (live !== layers[n].classList.contains('live')) { layers[n].classList.toggle('live', live); changed = true; }
      });
      if (changed) document.dispatchEvent(new CustomEvent('stage:change'));
      if (moving) raf = requestAnimationFrame(tick); else lastT = 0;
    }
    function kick() { measure(); if (!raf) raf = requestAnimationFrame(tick); }
    // While the page is moving, the background's own drift holds still (it resumes 160ms after
    // scrolling stops). Content is moving anyway, so it isn't noticed, and every scroll frame
    // is spent on the page rather than on repainting large animated gradients.
    var root = document.documentElement, idle = 0, scrolling = false;
    function settle() { scrolling = false; root.classList.remove('is-scrolling'); }
    window.addEventListener('scroll', function () {
      if (!scrolling) { scrolling = true; root.classList.add('is-scrolling'); }
      clearTimeout(idle); idle = setTimeout(settle, 160);
    }, { passive: true });
    frame.on(function () { measure(); if (!raf) tick(performance.now()); });   // same frame, values from the scroll loop
    window.addEventListener('resize', kick);
    kick();

    // Pointer: a lagging spotlight on the lagoon, gentle parallax on the shore and dunes.
    if (REDUCED) return;
    var mx = window.innerWidth / 2, my = window.innerHeight * .4, sx = mx, sy = my, praf = 0;
    // the values go straight onto the few elements that use them (the lagoon's spotlight, the shore's leaves and
    // the dunes) rather than onto the whole background, so each pointer frame restyles a handful of elements
    var spotEls = $$('.spot', stage), parEls = $$('.leaves, .dune', stage), vw = window.innerWidth, vhh = window.innerHeight;
    window.addEventListener('resize', function () { vw = window.innerWidth; vhh = window.innerHeight; });
    function follow() {
      sx += (mx - sx) * .09; sy += (my - sy) * .09;
      var vx = sx.toFixed(1) + 'px', vy = sy.toFixed(1) + 'px', px = ((mx / vw) * 2 - 1).toFixed(3), py = ((my / vhh) * 2 - 1).toFixed(3);
      spotEls.forEach(function (el) { el.style.setProperty('--sx', vx); el.style.setProperty('--sy', vy); });
      parEls.forEach(function (el) { el.style.setProperty('--px', px); el.style.setProperty('--py', py); });
      praf = (Math.abs(mx - sx) + Math.abs(my - sy) > .5) ? requestAnimationFrame(follow) : 0;
    }
    window.addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; if (!praf) praf = requestAnimationFrame(follow); }, { passive: true });
  }

  /* ---------------------------------------------------------- section dots */
  function initCompass(secs) {
    var n = secs.length, SVGNS = 'http://www.w3.org/2000/svg';
    function ang(i) { return -90 - i * (90 / (n - 1)); }           // up (first) -> left (last)
    var nav = document.createElement('nav');
    nav.className = 'cmp'; nav.setAttribute('aria-label', 'Sections');
    var ticks = '';
    for (var t = 0; t < 48; t++) {
      var a = t * 7.5 * Math.PI / 180, maj = t % 12 === 0, r1 = maj ? 42 : 47;
      ticks += '<line' + (maj ? ' class="maj"' : '') + ' x1="' + (60 + Math.cos(a) * r1).toFixed(2) + '" y1="' + (60 + Math.sin(a) * r1).toFixed(2) + '" x2="' + (60 + Math.cos(a) * 51).toFixed(2) + '" y2="' + (60 + Math.sin(a) * 51).toFixed(2) + '"/>';
    }
    var html = '<svg class="cmp-arc" aria-hidden="true"><path data-cmp-arc/></svg><ol class="cmp-list">';
    secs.forEach(function (s, i) {
      if (!s.id) s.id = 'section-' + (i + 1);
      html += '<li><a class="cmp-item" href="#' + s.id + '" data-i="' + i + '" style="--i:' + i + '" aria-label="' + s.getAttribute('data-label') + '">' + (i < 10 ? '0' : '') + i + '</a></li>';
    });
    html += '</ol><button type="button" class="cmp-disc" aria-expanded="false" aria-label="Sections menu">' +
      '<svg class="cmp-face" viewBox="0 0 120 120" aria-hidden="true"><g class="cmp-ticks">' + ticks + '</g>' +
      '<circle class="cmp-track" cx="60" cy="60" r="56"/><circle class="cmp-prog" cx="60" cy="60" r="56" transform="rotate(-90 60 60)" data-cmp-prog/>' +
      '<text class="cmp-n" x="60" y="33" text-anchor="middle">N</text></svg>' +
      '<span class="cmp-needle" aria-hidden="true" data-cmp-needle><svg viewBox="0 0 22 92"><path d="M11 2 L19 46 L11 46 Z" fill="#ff6a4d"/><path d="M11 2 L3 46 L11 46 Z" fill="#ff8f75"/><path d="M11 90 L19 46 L11 46 Z" fill="#e8f1ee"/><path d="M11 90 L3 46 L11 46 Z" fill="#fff"/></svg></span>' +
      '<span class="cmp-core" aria-hidden="true"><b data-cmp-num>00</b></span><span class="cmp-label" aria-hidden="true" data-cmp-label></span></button>' +
      '<span class="cmp-peek" aria-hidden="true"><b data-cmp-peek-n>00</b><span data-cmp-peek-t></span></span>';
    nav.innerHTML = html;
    document.body.appendChild(nav);

    var disc = $('.cmp-disc', nav), items = $$('.cmp-item', nav), needle = $('[data-cmp-needle]', nav);
    var prog = $('[data-cmp-prog]', nav), num = $('[data-cmp-num]', nav), lab = $('[data-cmp-label]', nav);
    var peekN = $('[data-cmp-peek-n]', nav), peekT = $('[data-cmp-peek-t]', nav), arc = $('[data-cmp-arc]', nav);
    var C = 2 * Math.PI * 56; prog.style.strokeDasharray = C.toFixed(1); prog.style.strokeDashoffset = C.toFixed(1);

    function layout() {
      var R = parseFloat(getComputedStyle(nav).getPropertyValue('--R')) || 210;
      items.forEach(function (it, i) {
        var a = ang(i) * Math.PI / 180;
        it.style.setProperty('--x', (Math.cos(a) * R).toFixed(1) + 'px');
        it.style.setProperty('--y', (Math.sin(a) * R).toFixed(1) + 'px');
      });
      arc.setAttribute('d', 'M 0 ' + (-R) + ' A ' + R + ' ' + R + ' 0 0 0 ' + (-R) + ' 0');
    }
    layout();

    // needle: a damped spring, kicked by scroll speed, so it swings and settles like a real compass
    var target = 0, rot = 0, vel = 0, running = false, cur = -1, hoverI = -1, lastY = window.scrollY, peekT0;
    function spin() {
      if (REDUCED) { rot = target; vel = 0; }
      else { vel += (target - rot) * 0.07; vel *= 0.84; rot += vel; }
      needle.style.transform = 'rotate(' + rot.toFixed(2) + 'deg)';
      if (Math.abs(vel) > 0.02 || Math.abs(target - rot) > 0.05) requestAnimationFrame(spin); else running = false;
    }
    function kick() { if (!running) { running = true; requestAnimationFrame(spin); } }
    function point(i) { target = ang(i) + 90; kick(); }
    function show(i) {
      num.textContent = (i < 10 ? '0' : '') + i;
      lab.textContent = secs[i].getAttribute('data-label');
    }

    function update() {
      var vh = frame.vh(), y = frame.y(), mid = vh / 2, on = 0;
      secs.forEach(function (s, i) { if (geo.rect(s).top <= mid) on = i; });
      var max = geo.docHeight() - vh;
      var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      prog.style.strokeDashoffset = (C * (1 - p)).toFixed(1);
      var dy = y - lastY; lastY = y;
      if (!REDUCED && hoverI < 0) { vel += Math.max(-6, Math.min(6, dy * 0.05)); kick(); }
      if (on !== cur) {
        var first = cur === -1; cur = on;
        items.forEach(function (it, i) { it.classList.toggle('on', i === on); it.classList.toggle('past', i < on); });
        disc.setAttribute('aria-label', 'Sections menu. Now at: ' + secs[on].getAttribute('data-label'));
        if (hoverI < 0) { point(on); show(on); }
        if (!first) {
          peekN.textContent = (on < 10 ? '0' : '') + on; peekT.textContent = secs[on].getAttribute('data-label');
          nav.classList.add('peek'); clearTimeout(peekT0);
          peekT0 = setTimeout(function () { nav.classList.remove('peek'); }, 1700);
        }
      }
    }
    frame.on(update);
    window.addEventListener('resize', layout);

    function setOpen(v) {
      nav.classList.toggle('open', v); nav.classList.remove('hint', 'peek');
      disc.setAttribute('aria-expanded', v ? 'true' : 'false');
      if (!v) { hoverI = -1; point(cur); show(cur); }
    }
    disc.addEventListener('click', function () { setOpen(!nav.classList.contains('open')); if (nav.classList.contains('open')) items[cur].focus({ preventScroll: true }); });
    items.forEach(function (it, i) {
      function aim() { hoverI = i; point(i); show(i); }
      it.addEventListener('mouseenter', aim); it.addEventListener('focus', aim);
      it.addEventListener('mouseleave', function () { hoverI = -1; point(cur); show(cur); });
      it.addEventListener('click', function () { setTimeout(function () { setOpen(false); }, 120); });
    });
    document.addEventListener('pointerdown', function (e) { if (nav.classList.contains('open') && !nav.contains(e.target)) setOpen(false); });
    document.addEventListener('keydown', function (e) {
      if (!nav.classList.contains('open')) return;
      if (e.key === 'Escape') { setOpen(false); disc.focus(); }
      var k = items.indexOf(document.activeElement);
      if (k > -1 && (e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'ArrowRight')) {
        e.preventDefault(); var d = (e.key === 'ArrowDown' || e.key === 'ArrowLeft') ? 1 : -1;
        items[(k + d + n) % n].focus({ preventScroll: true });
      }
    });
    update();
    rot = target; needle.style.transform = 'rotate(' + rot + 'deg)';
    // a gentle ping once the visitor leaves the hero, so they notice it's clickable
    var hinted = false;
    window.addEventListener('scroll', function () { if (!hinted && cur > 0) { hinted = true; nav.classList.add('hint'); } }, { passive: true });
  }

  function initDots() {
    var secs = $$('section[data-label]');
    if (secs.length < 3) return;
    if (document.body.classList.contains('home') || $('section.hero')) return initCompass(secs);
    var nav = document.createElement('nav');
    nav.className = 'dots'; nav.setAttribute('aria-label', 'Sections');
    secs.forEach(function (s, i) {
      if (!s.id) s.id = 'section-' + (i + 1);
      var a = document.createElement('a');
      a.href = '#' + s.id; a.innerHTML = '<span>' + s.getAttribute('data-label') + '</span>';
      a.setAttribute('aria-label', s.getAttribute('data-label'));
      nav.appendChild(a);
    });
    document.body.appendChild(nav);
    var links = $$('a', nav);
    function update() {
      var mid = frame.vh() / 2, on = 0;
      secs.forEach(function (s, i) { if (geo.rect(s).top <= mid) on = i; });
      links.forEach(function (a, i) { a.classList.toggle('on', i === on); });
    }
    frame.on(update);
    update();
  }

  /* ---------------------------------------------------------- page-to-page wave */
  function initWipe() {
    var logo = $('.nav-logo img');
    var wipe = document.createElement('div');
    wipe.className = 'wipe'; wipe.setAttribute('aria-hidden', 'true');
    wipe.innerHTML = logo ? '<img alt="" src="' + logo.getAttribute('src') + '">' : '';
    document.body.appendChild(wipe);

    var arriving = false;
    try { arriving = sessionStorage.getItem('tc-wipe') === '1'; sessionStorage.removeItem('tc-wipe'); } catch (e) { /* storage unavailable */ }
    if (arriving && !REDUCED) {
      wipe.classList.add('leave');
      requestAnimationFrame(function () { requestAnimationFrame(function () { wipe.classList.add('go'); }); });
      setTimeout(function () { wipe.className = 'wipe'; }, 900);
    }

    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
      var url;
      try { url = new URL(a.href, location.href); } catch (err) { return; }
      if (url.origin !== location.origin || url.protocol.indexOf('http') !== 0 && url.protocol !== 'file:') return;
      if (url.pathname === location.pathname) return; // same page: let the anchor scroll smoothly
      if (REDUCED) return;
      e.preventDefault();
      try { sessionStorage.setItem('tc-wipe', '1'); } catch (err) { /* storage unavailable */ }
      wipe.className = 'wipe cover';
      setTimeout(function () { location.href = url.href; }, 560);
    });
    // Coming back with the browser's Back button can restore a covered page from cache.
    window.addEventListener('pageshow', function (e) { if (e.persisted) wipe.className = 'wipe'; });
  }

  /* ---------------------------------------------------------- lead form */
  var ENQUIRY_ENDPOINT = '/api/enquiry';
  function enquiryPage() { try { return location.host + location.pathname; } catch (e) { return ''; } }

  function initForms() {
    $$('form[data-lead-form]').forEach(function (form) {
      var btn = $('[data-submit-btn]', form);
      var btnLabel = btn ? btn.innerHTML : '';
      var okBox = $('[data-form-success]', form), errBox = $('[data-form-error]', form);
      function status(state, msg) {
        if (okBox) okBox.classList.toggle('hidden', state !== 'success');
        if (errBox) {
          errBox.classList.toggle('hidden', state !== 'error');
          if (state === 'error' && msg) { var t = $('[data-form-error-text]', errBox) || errBox; t.textContent = msg; }
        }
      }
      // the field an error is about: aria-invalid + aria-describedby (the error box), no visual change
      function flag(field) {
        $$('[aria-invalid]', form).forEach(function (x) { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
        var el = field && form.elements[field];
        if (el && el.setAttribute) { el.setAttribute('aria-invalid', 'true'); if (errBox && errBox.id) el.setAttribute('aria-describedby', errBox.id); }
      }
      // desk form: the confirmation replaces the fields, so focus moves onto it (read out, and Enter can't re-send)
      function landDone() {
        var dd = $('[data-desk-done]', form), fields = $('.desk-fields', form);
        if (dd) dd.focus({ preventScroll: true });
        if (fields) fields.inert = true;
      }
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        status('idle'); flag(null);
        var data = {};
        new FormData(form).forEach(function (v, k) { data[k] = v; });
        if (String(data.name || '').trim().length < 2) { flag('name'); status('error', 'Please enter your full name.'); return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || '')) { flag('email'); status('error', 'Please enter a valid email address.'); return; }
        if (!/^[0-9]{7,15}$/.test(String(data.phone_number || '').replace(/\D/g, ''))) { flag('phone_number'); status('error', 'Please enter a valid phone number (7-15 digits).'); return; }
        data.phone = (data.country_code || '') + ' ' + (data.phone_number || '');
        delete data.country_code; delete data.phone_number;
        data.page = enquiryPage();
        if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
        fetch(ENQUIRY_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) })
          .then(function (r) { return r.json().catch(function () { return { success: false }; }); })
          .then(function (res) {
            if (res && res.success) { if (form.hasAttribute('data-desk')) { var de = $('[data-desk-email]', form); if (de) de.textContent = data.email ? ' at ' + data.email : ''; form.classList.add('sent'); landDone(); } else { status('success'); form.reset(); setTimeout(function () { status('idle'); }, 6000); } }
            else status('error', (res && res.message) || 'Something went wrong. Please try again.');
          })
          .catch(function () { status('error', 'Network error. Please check your connection and try again.'); })
          .then(function () { if (btn) { btn.disabled = false; btn.innerHTML = btnLabel; } });
      });
    });

    // The shortlist from the directory (assets/js/tc-shortlist.js) fills the destination, the brief and the chips.
  }

  /* ---------------------------------------------------------- live: the daily island briefing (/api/news), read on the page */
  function initWire() {
    var root = $('[data-news]');
    if (!root) return;
    var track = $('[data-wire-track]', root), label = $('[data-news-label]', root), view = $('.newsbar-view', root);
    var items = [], shown = [], started = false, snapshot = false, readerAt = -1;

    // Mauritius time (UTC+4) decides "today", so the whole island shares one daily briefing.
    function today() { return new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10); }
    function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function ago(iso) {
      var m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
      if (m < 60) return m < 1 ? 'just now' : m + ' min ago';
      var h = Math.round(m / 60); if (h < 24) return h + (h === 1 ? ' hr ago' : ' hrs ago');
      var d = Math.round(h / 24); if (d < 14) return d + (d === 1 ? ' day ago' : ' days ago');
      return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    function img(u) { return /^\.\/assets\/img\/news\/[a-z0-9-]+\.webp$/.test(u || '') ? u : './assets/img/news/island.webp'; }
    function safe(u) { return /^https:\/\//.test(u || '') ? u : ''; }

    // ---- the reader: each story opens here, on the page
    var reader = document.createElement('div');
    reader.className = 'wire-reader'; reader.hidden = true;
    reader.setAttribute('role', 'dialog'); reader.setAttribute('aria-modal', 'true'); reader.setAttribute('aria-label', 'Story');
    reader.innerHTML = '<div class="wr-back" data-wr-close></div><article class="wr-card" tabindex="-1">' +
      '<div class="wr-media"><img alt="" width="480" height="300" data-wr-img><span class="wire-tag" data-wr-tag></span></div>' +
      '<div class="wr-body"><span class="wr-meta" data-wr-meta></span><h3 data-wr-title hidden></h3><div class="wr-text" data-wr-text></div>' +
      '<div class="wr-foot"><button type="button" class="round-btn" data-wr-prev aria-label="Previous story"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>' +
      '<span class="wr-count" data-wr-count></span>' +
      '<button type="button" class="round-btn" data-wr-next aria-label="Next story"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button>' +
      '<a class="wr-src" data-wr-src href="#" hidden target="_blank" rel="noopener"></a></div></div>' +
      '<button type="button" class="wr-close" data-wr-close aria-label="Close story"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></article>';
    document.body.appendChild(reader);
    var lastFocus = null;
    function fill(i) {
      var it = shown[i]; if (!it) return;
      readerAt = i;
      $('[data-wr-img]', reader).src = img(it.img);
      $('[data-wr-tag]', reader).textContent = it.tag;
      $('[data-wr-meta]', reader).textContent = it.source + ' · ' + ago(it.date);
      var ttl = $('[data-wr-title]', reader); ttl.textContent = it.title; ttl.hidden = false;   // hidden while empty
      $('[data-wr-text]', reader).innerHTML = it.summary
        ? '<p>' + esc(it.summary) + '</p>'
        : '<p class="wr-note">' + esc(it.source) + ' reported this story. The news feed shares its headline only, so there is no summary to show here.</p>';
      var src = $('[data-wr-src]', reader), link = safe(it.link);
      src.hidden = !link; if (link) { src.href = link; src.textContent = 'Full story at ' + it.source + ' ↗'; }
      $('[data-wr-count]', reader).textContent = (i + 1) + ' / ' + shown.length;
    }
    function openReader(i) {
      lastFocus = document.activeElement; fill(i);
      reader.hidden = false; document.documentElement.classList.add('wr-open');
      requestAnimationFrame(function () { reader.classList.add('on'); $('.wr-card', reader).focus({ preventScroll: true }); });
    }
    function closeReader() {
      reader.classList.remove('on'); document.documentElement.classList.remove('wr-open');
      setTimeout(function () { reader.hidden = true; }, 260);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }
    function step(d) { if (shown.length) fill((readerAt + d + shown.length) % shown.length); }
    $$('[data-wr-close]', reader).forEach(function (b) { b.addEventListener('click', closeReader); });
    $('[data-wr-prev]', reader).addEventListener('click', function () { step(-1); });
    $('[data-wr-next]', reader).addEventListener('click', function () { step(1); });
    document.addEventListener('keydown', function (e) {
      if (reader.hidden) return;
      if (e.key === 'Escape') closeReader();
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    });
    var sx = 0;
    reader.addEventListener('touchstart', function (e) { sx = e.changedTouches[0].clientX; }, { passive: true });
    reader.addEventListener('touchend', function (e) { var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1); }, { passive: true });

    // ---- the running strip: two copies side by side, the track slides by one copy and loops
    function pic(it, n) { var u = img(it.img); return it.tag === 'Island' && n > 1 ? u.replace('island.webp', 'island-' + ((n - 2) % 2 + 2) + '.webp') : u; }
    function paint() {
      if (!items.length) { track.innerHTML = ''; root.classList.remove('has-news'); return; }
      var seen = {};
      items.forEach(function (it) { var n = seen[it.tag] = (seen[it.tag] || 0) + 1; it._pic = pic(it, n); });
      function set(hidden) {
        return '<div class="newsbar-set"' + (hidden ? ' aria-hidden="true"' : '') + '>' + items.map(function (it, k) {
          return '<button type="button" class="newsbar-item" data-ti="' + k + '"' + (hidden ? ' tabindex="-1"' : '') + '>' +
            '<img src="' + it._pic + '" alt="" width="26" height="26" loading="lazy" decoding="async">' +
            '<b>' + esc(it.title) + '</b><small>' + esc(it.source + ' · ' + ago(it.date)) + '</small></button>';
        }).join('') + '</div>';
      }
      track.innerHTML = set(false) + set(true);
      root.classList.add('has-news');
      root.classList.toggle('is-live', !snapshot);
      if (label) label.textContent = snapshot ? 'News · Mauritius' : 'Live · Mauritius';
      requestAnimationFrame(function () {
        var w = track.firstChild.getBoundingClientRect().width;
        track.style.setProperty('--tdur', Math.max(30, w / (innerWidth < 700 ? 45 : 55)).toFixed(1) + 's');   // ~50px a second
      });
    }
    track.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-ti]'); if (b) openReader(+b.getAttribute('data-ti'));
    });
    // keyboard users: a focused headline holds the strip still so it can be read and opened
    track.addEventListener('focusin', function () { root.classList.add('is-held'); });
    track.addEventListener('focusout', function () { root.classList.remove('is-held'); });
    function show(d) {
      items = (d.items || []).filter(function (i) { return i && i.title; }).slice(0, 16);
      shown = items;
      paint();
    }
    function load() {
      var ctl = window.AbortController ? new AbortController() : null;
      var to = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
      fetch('/api/news?d=' + today(), { headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); })
        .then(function (d) { if (!d || !Array.isArray(d.items) || !d.items.length) throw new Error('empty'); snapshot = false; show(d); })
        .catch(function () { if (!items.length && window.TC_NEWS_SNAPSHOT) { snapshot = true; show(window.TC_NEWS_SNAPSHOT); } })
        .then(function () { clearTimeout(to); });
    }
    function start() {
      if (started) return; started = true;
      load();
      // a visitor who keeps the page open past midnight (Mauritius time) gets the new day's briefing
      var day = today();
      setInterval(function () { if (!document.hidden && today() !== day) { day = today(); load(); } }, 15 * 60 * 1000);
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); } }, { rootMargin: '1200px 0px' });
      io.observe(root);
      // only animate while the strip is on screen
      new IntersectionObserver(function (es) { root.classList.toggle('is-paused', !es[0].isIntersecting); }).observe(view);
    } else start();
  }

  /* ---------------------------------------------------------- Tutee AI: live model via /api/ask, local engine as fallback */
  function initAI() {
    if (!(document.body.classList.contains('home') || $('section.hero'))) return;
    var ICON = './assets/img/logo/icon-96.png';
    var launch = document.createElement('button');
    launch.type = 'button'; launch.className = 'ai-launch'; launch.setAttribute('aria-haspopup', 'dialog'); launch.setAttribute('aria-expanded', 'false');
    launch.setAttribute('aria-label', 'Ask Tutee AI');   // its text is hidden on small screens
    launch.innerHTML = '<img src="' + ICON + '" alt="" width="28" height="28"><span>Ask Tutee AI</span>';
    var panel = document.createElement('div');
    panel.className = 'ai-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Tutee AI chat'); panel.hidden = true;
    panel.innerHTML =
      '<div class="ai-head"><img src="' + ICON + '" alt="" width="34" height="34"><div><b>Tutee AI</b><small><i></i>Mauritius counsellor · online</small></div>' +
        '<button type="button" class="ai-icon" data-ai-reset aria-label="Start over"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg></button>' +
        '<button type="button" class="ai-icon" data-ai-close aria-label="Close chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="ai-log" data-ai-log aria-live="polite"></div>' +
      '<div class="ai-chips" data-ai-chips></div>' +
      '<form class="ai-form" method="post" data-ai-form><label class="sr-only" for="ai-input">Your question</label>' +
        '<textarea id="ai-input" rows="1" maxlength="800" placeholder="Ask about visas, fees, institutions…" data-ai-input></textarea>' +
        '<button type="submit" class="ai-send" aria-label="Send" data-ai-send disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>' +
      '<p class="ai-foot">AI answers can be wrong. Confirm key details with a counsellor · <a href="#lead-form" data-ai-book>Book free counselling</a></p>';
    document.body.appendChild(launch); document.body.appendChild(panel);
    // desktop: the WhatsApp / Botim buttons sit in a row right beside this button (their left edge follows its width;
    // a ResizeObserver reads it, so nothing forces a layout)
    var rf = $('.reach-float');
    if (rf && 'ResizeObserver' in window) new ResizeObserver(function (es) {
      var b = es[0].borderBoxSize && es[0].borderBoxSize[0], w = b ? b.inlineSize : launch.offsetWidth;
      if (w) rf.style.setProperty('--ai-w', Math.round(w) + 'px');
    }).observe(launch);

    var log = $('[data-ai-log]', panel), chipsEl = $('[data-ai-chips]', panel), form = $('[data-ai-form]', panel), input = $('[data-ai-input]', panel), sendBtn = $('[data-ai-send]', panel);
    var history = [], busy = false, remoteDown = false, loaded = null, isOpen = false, opener = null;
    // The CSS hides the floating button on screens up to 767px (the bottom bar carries Tutee AI) and
    // while the chat is open; inert keeps it out of the tab order then too. No visual change.
    var narrow = window.matchMedia ? window.matchMedia('(max-width: 767px)') : null;
    function syncLaunch() { launch.inert = isOpen || !!(narrow && narrow.matches); }
    if (narrow) { if (narrow.addEventListener) narrow.addEventListener('change', syncLaunch); else if (narrow.addListener) narrow.addListener(syncLaunch); }
    function usable(el) { return !!el && el !== document.body && document.contains(el) && !(el.closest && el.closest('[inert]')) && el.getClientRects().length > 0; }
    // keyboard focus returns to what opened the chat (the menu button when that was inside the drawer)
    function back() {
      var t = opener && opener.closest && opener.closest('[data-drawer]') ? $('[data-nav-toggle]') : opener;
      if (!usable(t)) t = usable(launch) ? launch : null;
      if (t) t.focus({ preventScroll: true });
    }
    var WELCOME = 'Hi! I\'m **Tutee AI**, your Mauritius study counsellor. Ask me about student visas, fees and scholarships, working while you study, or any of the 41 HEC-registered institutions.';
    var START_CHIPS = ['How much are the fees?', 'Can I work while studying?', 'Which universities teach IT?', 'How long does the visa take?'];

    function loadScript(src) {
      return new Promise(function (res) { var s = document.createElement('script'); s.src = src; s.async = true; s.onload = res; s.onerror = res; document.head.appendChild(s); });
    }
    function ensureLocal() {
      if (!loaded) loaded = Promise.all([window.MU_UNIVERSITIES ? 1 : loadScript('./assets/js/universities-data.js'), window.TuteeLocalAI ? 1 : loadScript('./assets/js/tutee-ai.js')]);
      return loaded;
    }
    function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function md(t) {
      var lines = esc(t).split(/\n/), out = [], list = null;
      function inline(x) {
        return x.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
          .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, label, href) {
            if (/^#[a-z-]+$/.test(href)) return '<a href="' + href + '" data-ai-jump>' + label + '</a>';
            if (/^island-institutions\.html$/.test(href) || /^https:\/\//.test(href)) return '<a href="' + href + '" target="_blank" rel="noopener">' + label + '</a>';
            return label;
          });
      }
      lines.forEach(function (l) {
        var m = l.match(/^\s*(?:[-•*]|(\d+)\.)\s+(.*)$/);
        if (m) { var tag = m[1] ? 'ol' : 'ul'; if (!list || list.tag !== tag) { if (list) out.push('</' + list.tag + '>'); list = { tag: tag }; out.push('<' + tag + '>'); } out.push('<li>' + inline(m[2]) + '</li>'); return; }
        if (list) { out.push('</' + list.tag + '>'); list = null; }
        if (l.trim()) out.push('<p>' + inline(l) + '</p>');
      });
      if (list) out.push('</' + list.tag + '>');
      return out.join('');
    }
    function bubble(role, text) {
      var el = document.createElement('div');
      el.className = 'ai-msg ' + (role === 'user' ? 'me' : 'bot');
      if (role === 'user') el.textContent = text; else el.innerHTML = md(text);
      log.appendChild(el);
      // long answers: show their first line rather than jumping to the bottom
      log.scrollTop = role === 'user' ? log.scrollHeight : Math.max(0, el.offsetTop - log.offsetTop - 8);
      return el;
    }
    function chips(list) {
      chipsEl.innerHTML = '';
      (list || []).slice(0, 4).forEach(function (c) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = c;
        b.addEventListener('click', function () { ask(c); });
        chipsEl.appendChild(b);
      });
    }
    function typing(on) {
      var t = $('.ai-typing', log);
      if (on && !t) { t = document.createElement('div'); t.className = 'ai-msg bot ai-typing'; t.innerHTML = '<i></i><i></i><i></i>'; log.appendChild(t); log.scrollTop = log.scrollHeight; }
      if (!on && t) t.remove();
    }
    function remote(msgs) {
      var ctl = window.AbortController ? new AbortController() : null;
      var to = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
      return fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ messages: msgs, region: window.TCRG ? TCRG.r : 'in' }), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { if (r.status === 429) return { answer: 'You\'re asking quickly! Give me a moment and try again, or [book free counselling](#lead-form).' }; if (!r.ok) throw new Error('down'); return r.json(); })
        .then(function (d) { if (!d || !d.answer) throw new Error('empty'); return d.answer; })
        .finally(function () { clearTimeout(to); });
    }
    function local(q) {
      return ensureLocal().then(function () {
        return new Promise(function (res) { setTimeout(function () { res(window.TuteeLocalAI ? window.TuteeLocalAI.answer(q) : { text: 'I can\'t load my notes right now. Call **' + (window.TCRG ? TCRG.tel : '+91 7358364959') + '** or [book free counselling](#lead-form).' }); }, 380); });
      });
    }
    function ask(q) {
      q = String(q || '').trim();
      if (!q || busy) return;
      busy = true; sendBtn.disabled = true; chips([]);
      bubble('user', q); history.push({ role: 'user', content: q });
      typing(true);
      var p = remoteDown ? Promise.reject() : remote(history.slice(-10));
      p.then(function (a) { return { text: a, chips: null }; }, function () { remoteDown = true; return local(q); })
        .then(function (r) {
          typing(false);
          bubble('bot', r.text); history.push({ role: 'assistant', content: r.text });
          chips(r.chips || (window.TuteeLocalAI ? window.TuteeLocalAI.chips : START_CHIPS));
        })
        .then(function () { busy = false; syncSend(); });
    }
    function syncSend() { sendBtn.disabled = busy || !input.value.trim(); }
    function reset() { if (window.TuteeLocalAI && window.TuteeLocalAI.reset) window.TuteeLocalAI.reset(); history = []; log.innerHTML = ''; bubble('bot', WELCOME); chips(START_CHIPS); input.value = ''; syncSend(); }
    function open() {
      if (isOpen) return; isOpen = true;
      opener = document.activeElement;
      panel.hidden = false; requestAnimationFrame(function () { panel.classList.add('on'); });
      launch.setAttribute('aria-expanded', 'true'); launch.classList.add('hide'); syncLaunch();
      if (!log.childNodes.length) reset();
      ensureLocal();
      setTimeout(function () { input.focus({ preventScroll: true }); }, 250);
    }
    function close() {
      if (!isOpen) return; isOpen = false;
      panel.classList.remove('on'); launch.setAttribute('aria-expanded', 'false'); launch.classList.remove('hide'); syncLaunch();
      setTimeout(function () { if (!isOpen) panel.hidden = true; }, 300);
    }
    launch.addEventListener('click', open);
    syncLaunch();
    launch.addEventListener('pointerenter', ensureLocal, { once: true });
    $('[data-ai-close]', panel).addEventListener('click', function () { close(); back(); });
    $('[data-ai-reset]', panel).addEventListener('click', reset);
    form.addEventListener('submit', function (e) { e.preventDefault(); var v = input.value; input.value = ''; input.style.height = ''; ask(v); });
    input.addEventListener('input', function () { syncSend(); input.style.height = 'auto'; input.style.height = Math.min(110, input.scrollHeight) + 'px'; });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); } });
    panel.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-ai-jump], [data-ai-book]');
      if (!a) return;
      e.preventDefault(); close(); cvOff();
      var t = document.querySelector(a.getAttribute('href')); if (t) t.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen) { close(); back(); } });
    $$('[data-ask-ai]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); open(); }); });
  }

  /* ---------------------------------------------------------- loan partners: a clean name tile if a logo file is missing */
  function initLoans() {
    $$('.loan-logo img').forEach(function (img) {
      function swap() {
        var li = img.closest('.loan'), label = li && $('.loan-name', li);
        var name = img.getAttribute('alt') || (label ? label.textContent : '');   // the logos are alt="" (the name is printed beside them)
        var span = document.createElement('span');
        span.className = 'loan-word';
        span.textContent = name;
        img.replaceWith(span);
      }
      if (img.complete && img.naturalWidth === 0) swap(); else img.addEventListener('error', swap);
    });
    // the heading counts the partners actually listed
    var n = $$('.loans-list .loan').length, c = $('[data-loan-count]');
    if (c && n) c.textContent = String(n);
  }

  /* ---------------------------------------------------------- hero video: still first, right-sized clip after load, paused off-screen */
  function initHeroVideo() {
    var v = $('[data-hero-video]');
    if (!v) return;
    var c = navigator.connection || {};
    if (REDUCED || c.saveData || /(^|-)2g$/.test(c.effectiveType || '')) return;   // the poster stays: no data spent
    var small = Math.min(window.innerWidth, window.innerHeight) * (window.devicePixelRatio || 1) < 1100 || /3g$/.test(c.effectiveType || '');
    // phones held upright get a portrait cut of the 1080p master (608×1080): the full source detail
    // for the part of the frame a phone actually shows, instead of an upscaled crop of the 720p file
    var portrait = window.innerWidth < 768 && window.innerHeight > window.innerWidth && v.getAttribute('data-mobile');
    // no poster attribute: the same still (phone or desktop crop) is the CSS background right under the video,
    // so a poster would only download the picture a second time
    var src = portrait ? v.getAttribute('data-mobile') : v.getAttribute(small ? 'data-sd' : 'data-hd');
    var started = false, visible = true;
    function start() {
      if (started || (MOTION && MOTION.matches)) return; started = true;
      v.src = src; v.load();
      var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
    }
    function go() { (window.requestIdleCallback || function (f) { setTimeout(f, 200); })(start, { timeout: 1500 }); }
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
    onVisible(v, function (vis) {
      visible = vis;
      if (!started) return;
      if (vis) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else v.pause();
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) v.pause(); else if (visible && started) v.play().catch(function () {}); });
    // reduced motion switched on mid-visit: stop and go back to the poster
    onMotionReduce(function () { v.pause(); if (started) { started = false; v.removeAttribute('src'); v.load(); } });
  }

  /* ---------------------------------------------------------- quality governor: keep scrolling smooth on slower devices */
  // Watches real frame times while the visitor scrolls. If this device can't hold ~50fps with the
  // full effects, it switches to "lite" (static background drift, no backdrop blur, slower canvases)
  // for the rest of the visit. Fast devices never notice it exists.
  function initGovernor() {
    var root = document.documentElement;
    try { if (sessionStorage.getItem('tc-lite') === '1') { root.classList.add('lite'); return; } } catch (e) {}
    if (REDUCED) return;
    var samples = [], last = 0, watching = false, done = false, idle = 0;
    function frame(t) {
      if (!watching) return;
      if (last) samples.push(t - last);
      last = t;
      if (samples.length >= 90) { decide(); return; }
      requestAnimationFrame(frame);
    }
    function decide() {
      watching = false; done = true;
      var sorted = samples.slice().sort(function (a, b) { return a - b; });
      var median = sorted[Math.floor(sorted.length / 2)], p90 = sorted[Math.floor(sorted.length * .9)];
      if (median > 20 || p90 > 34) {
        root.classList.add('lite');
        try { sessionStorage.setItem('tc-lite', '1'); } catch (e) {}
      }
    }
    window.addEventListener('scroll', function () {
      if (done) return;
      clearTimeout(idle);
      if (!watching) { watching = true; last = 0; requestAnimationFrame(frame); }
      idle = setTimeout(function () { watching = false; samples = samples.slice(0, -2); }, 200);   // only measure while moving
    }, { passive: true });
  }

  /* ---------------------------------------------------------- anchors + content-visibility */
  // Far-down sections skip rendering until near the screen (content-visibility), so their height
  // is an estimate until first shown. Before any in-page jump, render them for real so the
  // browser scrolls to the exact spot; switch skipping back on once the scroll has finished.
  var cvTimer = 0;
  var cvTarget = null;
  function cvOff() {
    var root = document.documentElement;
    root.classList.add('cv-off');
    // phones snap section by section; after an in-page jump, leave the landing spot alone until the visitor scrolls again
    root.classList.add('no-snap');
    function resnap() { root.classList.remove('no-snap'); window.removeEventListener('touchstart', resnap); window.removeEventListener('wheel', resnap); }
    setTimeout(function () { window.addEventListener('touchstart', resnap, { passive: true, once: true }); window.addEventListener('wheel', resnap, { passive: true, once: true }); }, 400);
    void document.body.offsetHeight;
    // keep every section laid out until the (smooth) jump has finished: put content-visibility back only
    // once scrolling has been idle for a moment, so a long jump never lands short when sections collapse
    clearTimeout(cvTimer);
    var t0 = Date.now();
    function later() { clearTimeout(cvTimer); cvTimer = setTimeout(done, 700); }
    function done() {
      if (Date.now() - t0 < 1600) { later(); return; }
      window.removeEventListener('scroll', later);
      // content that loaded during the jump (e.g. the Google reviews) can push the target down: settle on it
      var tgt = cvTarget; cvTarget = null;
      if (tgt) {
        var want = parseFloat(getComputedStyle(tgt).scrollMarginTop) || 0, off = tgt.getBoundingClientRect().top - want;
        if (Math.abs(off) > 8) { window.scrollBy({ top: off, behavior: REDUCED ? 'auto' : 'smooth' }); later(); t0 = 0; return; }
      }
      root.classList.remove('cv-off');
    }
    window.addEventListener('scroll', later, { passive: true });
    later();
  }
  function initAnchors() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (a && a.getAttribute('href').length > 1) { try { cvTarget = document.querySelector(a.getAttribute('href')); } catch (err) { cvTarget = null; } cvOff(); }
    }, true);
    // arriving with a hash (e.g. "Book Free Counselling" from the directory lands on #lead-form): the browser jumped
    // before every section was laid out, so lay them out and land on the target again, then keep it settled
    if (location.hash) {
      var t = null; try { t = document.querySelector(location.hash); } catch (err) { t = null; }
      cvTarget = t; cvOff();
      if (t) t.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }

  /* ---------------------------------------------------------- phones: bottom action bar */
  function initScrollUi() {
    var hero = $('section.hero'), contact = $('#contact'), bar = $('[data-mbar]'), foot = $('.tcf') || $('.footer');
    if (!hero) return;
    var b = document.body, on0 = null;
    function update() {
      var vh = frame.vh(), past = geo.rect(hero).bottom < 80, cr = contact && geo.rect(contact);
      var near = (cr && cr.top < vh * .75 && cr.bottom > 0) || (foot && geo.rect(foot).top < vh);
      b.classList.toggle('past-hero', past);
      var on = past && !near;
      b.classList.toggle('mbar-on', on);
      if (bar && on !== on0) { on0 = on; bar.classList.toggle('is-on', on); bar.inert = !on; }   // off-screen bar: out of the tab order too (set only when it changes)
    }
    update();
    frame.on(update);
    window.addEventListener('resize', update);
  }

  function initYear() { $$('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); }); }

  // Start-up runs as a queue, one feature per task, in the same order as before: the browser gets to paint and
  // answer input between them instead of facing one long block of script (no task here comes near 50ms, even on
  // a slow phone). A feature that throws no longer stops the ones after it.
  function init() {
    var queue = [initNav, initReveal, initCounters, initRipple, initParallax,
      initStage, initDots, initWipe,
      initTide, initRoute, initBottles, initFit, initSpotlight, initQaCards, initDeck, initDesk, initWire, initAI, initLoans, initHeroVideo, initGovernor, initAnchors, initScrollUi, initCanvases, initForms, initYear];
    var ch = window.MessageChannel ? new MessageChannel() : null;
    function next() { if (ch) ch.port2.postMessage(0); else setTimeout(step, 0); }
    function step() {
      var t0 = performance.now();
      // a few tiny ones can share a task; anything that has taken 8ms already hands over
      while (queue.length) {
        var f = queue.shift();
        try { f(); } catch (e) { if (window.console) console.error(e); }
        if (performance.now() - t0 > 8) break;
      }
      if (queue.length) next();
    }
    if (ch) ch.port1.onmessage = step;
    step();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
