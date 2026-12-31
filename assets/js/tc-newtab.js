/* Tutee Connect Mauritius: links to another page open in a new tab; links to a part of this page stay in it
   (31 Dec 2026, as on uk.tuteeconnect.com). One rule for every link, including those other scripts add or change
   later: it is applied when the page is ready and checked again at each click. Phone, email and in-page links are
   left alone.

   The one exception is "Free counselling": a link to the enquiry form (#lead-form) always opens in this tab, so the
   visitor lands on the form with their shortlist and doesn't end up with two copies of the page. A link can also
   opt out with data-same-tab.

   Links within this site get rel="opener": the browser then copies this tab's session storage to the new one.
   Other websites get rel="noopener". Loaded (defer) on island.html and island-institutions.html. */
(function () {
  'use strict';
  // "/", /index.html and /island.html are one page; /in and /uae are its two versions, and the link from one to the
  // other ("See our UAE page") opens in a new tab like any other page
  function key(u) {
    return u.pathname.replace(/\/(index|island)\.html$/, '/').replace(/(.)\/$/, '$1');
  }
  function mark(a) {
    var h = a.getAttribute('href'), u;
    if (!h || h.charAt(0) === '#' || a.hasAttribute('download') || a.hasAttribute('data-same-tab')) return;
    try { u = new URL(h, location.href); } catch (e) { return; }
    if (!/^(https?|file):$/.test(u.protocol)) return;
    var ours = u.protocol === location.protocol && u.host === location.host;
    if (ours && (u.hash === '#lead-form' || key(u) === key(location))) {
      // free counselling, or this same page: stay here
      if (a.target === '_blank' && a.hasAttribute('data-nt')) { a.removeAttribute('target'); a.removeAttribute('rel'); a.removeAttribute('aria-describedby'); a.removeAttribute('data-nt'); }
      return;
    }
    if (a.target !== '_blank') { a.target = '_blank'; a.rel = ours ? 'opener' : 'noopener'; a.setAttribute('data-nt', ''); }
    if (!/new tab/i.test(a.textContent + (a.getAttribute('aria-label') || '')) && !a.hasAttribute('aria-describedby')) a.setAttribute('aria-describedby', 'tc-new-tab');
  }
  function ready() {
    if (!document.getElementById('tc-new-tab')) {
      var s = document.createElement('span');
      s.id = 'tc-new-tab'; s.hidden = true; s.textContent = 'Opens in a new tab';
      document.body.appendChild(s);
    }
    var all = document.querySelectorAll('a[href]'), i = 0;
    // a few links per idle moment, so marking never makes a long task
    (function run(dl) {
      while (i < all.length && (!dl || dl.timeRemaining() > 2)) mark(all[i++]);
      if (i < all.length) { if (window.requestIdleCallback) requestIdleCallback(run); else setTimeout(run, 50); }
    })({ timeRemaining: function () { return 0; } });
  }
  // after the other scripts have settled the addresses (deferred scripts run just before this event)
  // Marked when the browser is idle, so it never adds to start-up; a click or middle-click before then is marked on
  // the spot by the listeners below, so the rule holds from the first moment.
  function later() { if (window.requestIdleCallback) requestIdleCallback(ready, { timeout: 3000 }); else setTimeout(ready, 1200); }
  if (document.readyState !== 'loading') later(); else document.addEventListener('DOMContentLoaded', later);
  ['click', 'auxclick'].forEach(function (t) {
    window.addEventListener(t, function (e) { var a = e.target && e.target.closest && e.target.closest('a[href]'); if (a) mark(a); }, true);
  });
})();
