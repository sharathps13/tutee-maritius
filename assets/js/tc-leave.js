/* "Wait! Are you sure you want to go?" — the same card as the Singapore page (sgtutee.netlify.app, sg-leave.js),
   worded for Mauritius.

   Browsers never let a page show its own box when a tab or window is actually closed (only their plain
   "Leave site?" dialog, which this page doesn't use). So the card opens only at the moments a visitor is
   on their way out:
     - computers: the pointer leaves the window through the top edge, towards the tab bar or close button;
     - phones and tablets: the visitor presses Back to leave the page. A single extra history step is added
       at their first tap; Back from it opens the card, and "No thanks, I'll leave" then carries on back.
   It never opens on switching tabs or apps and coming back. It opens at most once per visit (per browser tab),
   never before the visitor has spent a few seconds on the page, and never once the enquiry has been sent.
   "Finish my enquiry" takes them to the form and puts the cursor in the first empty field; ✕, Esc or a click
   outside closes it. */
(function () {
  'use strict';
  var form = document.getElementById('lead-form');
  if (!form) return;
  var KEY = 'tc-leave-shown', shown = false, modal = null, lastFocus = null, t0 = Date.now(), engaged = false;
  try { shown = sessionStorage.getItem(KEY) === '1'; } catch (e) { /* storage blocked: once per page view */ }

  function engage() { engaged = true; }
  form.addEventListener('focusin', engage); form.addEventListener('input', engage); form.addEventListener('pointerdown', engage);
  function sent() { return form.classList.contains('sent'); }
  function ready() { return !shown && !modal && !sent() && Date.now() - t0 > 6000 && !document.querySelector('.ai-panel.on, .wire-reader.on, .drawer.is-open'); }

  var css = '.lv-wrap{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:rgba(5,40,42,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;transition:opacity .25s ease}'
    + '.lv-wrap.on{opacity:1}.lv-card{position:relative;width:min(440px,100%);border-radius:22px;overflow:hidden;background:#fff;color:#0F2930;box-shadow:0 30px 80px rgba(0,0,0,.35);transform:translateY(16px) scale(.97);transition:transform .35s cubic-bezier(.16,1,.3,1);font-family:"Quicksand",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center;line-height:1.5}'
    + '.lv-wrap.on .lv-card{transform:none}.lv-top{padding:26px 24px 20px;background:linear-gradient(135deg,#054041 0%,#0b6466 55%,#8c0304 130%);color:#fff}'
    + '.lv-ic{display:inline-grid;place-items:center;width:58px;height:58px;border-radius:50%;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);font-size:28px;margin-bottom:10px}'
    + '.lv-top h2{margin:0 0 6px;font-family:"Fraunces",Georgia,"Times New Roman",serif;font-weight:700;font-size:23px;line-height:1.2;letter-spacing:0;color:#fff}.lv-top p{margin:0;font-size:14.5px;opacity:.9}'
    + '.lv-body{padding:18px 24px 24px}.lv-list{list-style:none;margin:0 0 18px;padding:0;text-align:left;font-size:14.5px}.lv-list li{padding:6px 0 6px 28px;position:relative}'
    + '.lv-list li:before{content:"\\2713";position:absolute;left:0;top:5px;width:20px;height:20px;border-radius:50%;background:#E9F3F4;color:#054041;font-size:12px;font-weight:700;display:grid;place-items:center}'
    + '.lv-go{display:block;width:100%;border:0;border-radius:14px;padding:14px 18px;font:inherit;font-weight:700;font-size:16px;color:#fff;background:linear-gradient(135deg,#A51D2A,#8c0304);cursor:pointer;box-shadow:0 10px 24px rgba(140,3,4,.3)}'
    + '.lv-go:hover{filter:brightness(1.08)}.lv-no{margin-top:10px;background:none;border:0;font:inherit;font-size:13.5px;color:#5B6E72;text-decoration:underline;cursor:pointer}'
    + '.lv-x{position:absolute;top:10px;right:12px;width:34px;height:34px;border:0;border-radius:50%;background:rgba(255,255,255,.15);color:#fff;font-size:20px;line-height:1;cursor:pointer}'
    + '.lv-no:focus-visible,.lv-x:focus-visible{outline:3px solid #F2B544;outline-offset:3px}'
    + '@media (prefers-reduced-motion:reduce){.lv-wrap,.lv-card{transition:none}}';

  function close() {
    if (!modal) return;
    var m = modal; modal = null; m.classList.remove('on');
    document.removeEventListener('keydown', onKey, true);
    setTimeout(function () { m.remove(); }, 260);
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* gone */ }
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key === 'Tab' && modal) {   // keep keyboard focus inside the card
      var f = [].slice.call(modal.querySelectorAll('button')), i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); } else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
    }
  }
  function finish() {
    close();
    var need = ['f-name', 'f-email', 'f-phone'].map(function (id) { return document.getElementById(id); }).filter(function (i) { return i && !i.value.trim(); })[0] || document.getElementById('f-name');
    // go there the way the page's own "#lead-form" links do, so the form lands just below the header
    var link = document.createElement('a'); link.href = '#lead-form'; link.hidden = true; document.body.appendChild(link);
    link.click(); link.remove();
    setTimeout(function () { try { need.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 900);
  }
  var viaBack = false;
  function show(fromBack) {
    if (!ready()) return false;
    viaBack = !!fromBack;
    shown = true; try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* ignore */ }
    if (!document.getElementById('lv-css')) { var s = document.createElement('style'); s.id = 'lv-css'; s.textContent = css; document.head.appendChild(s); }
    var nameEl = document.getElementById('f-name'), first = nameEl ? (nameEl.value.trim().split(/\s+/)[0] || '') : '';
    lastFocus = document.activeElement;
    modal = document.createElement('div'); modal.className = 'lv-wrap'; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'lv-h');
    modal.innerHTML = '<div class="lv-card"><button class="lv-x" type="button" aria-label="Close">&times;</button>'
      + '<div class="lv-top"><div class="lv-ic" aria-hidden="true">&#9992;&#xFE0F;</div><h2 id="lv-h"></h2><p>Your free Mauritius consultation is just a few seconds away.</p></div>'
      + '<div class="lv-body"><ul class="lv-list"><li>A one-to-one call with a Mauritius advisor</li><li>Your shortlist, scholarships and visa steps, planned</li><li>No fees, and no obligation</li></ul>'
      + '<button class="lv-go" type="button"></button><button class="lv-no" type="button">No thanks, I’ll leave</button></div></div>';
    modal.querySelector('#lv-h').textContent = first ? ('Wait, ' + first + '! Are you sure you want to go?') : 'Wait! Are you sure you want to go?';
    modal.querySelector('.lv-go').textContent = engaged ? 'Finish my enquiry' : 'Start my free enquiry';
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    modal.querySelector('.lv-x').addEventListener('click', close);
    modal.querySelector('.lv-no').addEventListener('click', function () { var back = viaBack; close(); if (back) history.back(); });
    modal.querySelector('.lv-go').addEventListener('click', finish);
    document.body.appendChild(modal); document.addEventListener('keydown', onKey, true);
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (modal) modal.classList.add('on'); }); });
    modal.querySelector('.lv-go').focus({ preventScroll: true });
    return true;
  }
  window.TCLeave = { show: function () { t0 = 0; shown = false; show(); } };   // for testing from the console

  // computers: the pointer leaves the page through the top edge (towards the tabs or the close button)
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine) document.addEventListener('mouseout', function (e) { if (!e.relatedTarget && e.clientY <= 0) show(); });

  // phones and tablets: Back to leave. The page's own entry is marked "base"; one "guard" entry is added on
  // the first tap (browsers only honour a history step added after a real tap). In-page links (#lead-form and
  // the like) add ordinary entries after it, so Back through those never opens the card; only stepping back
  // past the guard to the base entry does.
  if (!fine && !shown && window.history && history.pushState) {
    try { history.replaceState(Object.assign({}, history.state, { tcLeave: 'base' }), ''); } catch (e) { /* ignore */ }
    var armed = false;
    var arm = function () {
      if (armed || shown) return; armed = true;
      try { history.pushState({ tcLeave: 'guard' }, '', location.href); } catch (e) { /* ignore */ }
      document.removeEventListener('pointerdown', arm, true);
    };
    document.addEventListener('pointerdown', arm, true);
    window.addEventListener('popstate', function (e) {
      if (!armed || !e.state || e.state.tcLeave !== 'base') return;
      armed = false;
      if (!show(true)) history.back();   // too early, or already seen / sent: let them leave as normal
    });
  }
})();
