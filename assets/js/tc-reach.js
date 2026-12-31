/* ==========================================================================
   Tutee Connect Mauritius: how we and the visitor get in touch (31 Dec 2026, after uk.tuteeconnect.com's reach.js)
   1. the form's question "How should our counsellor reach you?" (WhatsApp me / Direct Call, and Botim on the UAE
      version) and what the thank-you panel then promises;
   2. the message already written when a visitor opens WhatsApp or Botim, so the counsellor sees the shortlist,
      level, course, start date and where they live;
   3. the Botim card on the UAE version of the page.

   Everything that may need changing is in the three lists below. The page is the India or the UAE version
   (<html data-region>, assets/js/region.js), and that picks the office, its number and its clock: an India lead sees
   Indian time and a Dubai lead sees UAE time, wherever the visitor's own device is. Loaded (defer) on island.html and
   island-institutions.html, after tc-shortlist.js.
   ========================================================================== */
(function () {
  'use strict';

  var OFFICES = {
    'in': { city: 'Chennai', country: 'India', clock: 'Indian time', utc: 330, number: '+91 73583 64959' },
    ae: { city: 'Dubai', country: 'UAE', clock: 'UAE time', utc: 240, number: '+971 50 208 8099' }
  };
  // When someone is there to call: the same hours at both offices, each on its own clock.
  var HOURS = {
    days: [1, 2, 3, 4, 5, 6],                  // 0 is Sunday: open Monday to Saturday
    from: 10, to: 19,                          // 10 am to 7 pm
    closed: []                                 // public holidays, e.g. ['2027-01-26'] (both offices)
  };
  var SITE = {
    name: 'Mauritius', within: ' within 24 hours',
    contact: './assets/tutee-connect-dubai.vcf', contactName: 'Tutee Connect Dubai'   // the name is the one inside the file
  };
  var BOTIM_SVG = '<svg viewBox="-6 -3.2 34 34" aria-hidden="true"><path fill="currentColor" d="M12.396 27.0848L9.66683 27.0704C4.34178 27.0691 0 22.7169 0 17.3683V3.26177C0 1.7379 1.23137 0.5 2.75524 0.5C4.2791 0.5 5.51047 1.73398 5.51047 3.26307V17.3748C5.51047 19.6757 7.38038 21.5508 9.67336 21.5508L12.4025 21.5652C14.6929 21.5652 16.5654 19.7109 16.5654 17.4349C16.5654 15.1589 14.6955 13.3047 12.3907 13.3047H11.0431C9.52189 13.3047 8.28791 12.0707 8.28791 10.5416C8.28791 9.01251 9.51928 7.77852 11.0431 7.77852H12.3907C17.7301 7.77852 22.0719 12.1059 22.0719 17.4297C22.0719 22.7534 17.7314 27.0808 12.3907 27.0808V27.0861L12.3946 27.0822L12.396 27.0848Z"/><path fill="#b3bcf2" d="M2.7461 6.05343C4.26343 6.05343 5.49219 4.82076 5.49219 3.2995C5.49219 1.77824 4.26343 0.546875 2.7461 0.546875C1.22876 0.546875 0 1.77955 0 3.30081C0 4.82206 1.22876 6.05474 2.7461 6.05474V6.05343Z"/><path fill="#b3bcf2" d="M11.0391 13.295C12.5564 13.295 13.7852 12.0623 13.7852 10.541C13.7852 9.01978 12.5564 7.78711 11.0391 7.78711C9.52173 7.78711 8.29297 9.01978 8.29297 10.541C8.29297 12.0623 9.52173 13.295 11.0391 13.295Z"/></svg>';

  var doc = document, root = doc.documentElement;
  function office() { return OFFICES[root.getAttribute('data-region') === 'ae' ? 'ae' : 'in']; }

  /* ---------------------------------------------------------------- the office's clock */
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function works(d) { return HOURS.days.indexOf(d.getUTCDay()) > -1 && HOURS.closed.indexOf(d.toISOString().slice(0, 10)) < 0; }
  // When an enquiry sent at `at` can be answered by phone: at once while the office is open, otherwise when it next
  // opens. Neither India nor the UAE changes its clocks, so a fixed offset is always right.
  function callFrom(at) {
    var shift = office().utc * 6e4;
    for (var n = 0; n < 15; n++) {
      var d = new Date(at + shift + n * 864e5), h = d.getUTCHours();
      if (!works(d) || (!n && h >= HOURS.to)) continue;
      if (!n && h >= HOURS.from) return 'shortly';
      return 'from ' + (HOURS.from % 12 || 12) + (HOURS.from < 12 ? ' am' : ' pm') + ' on ' + DAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' (' + office().clock + ')';
    }
    return 'shortly';
  }

  /* ---------------------------------------------------------------- the question */
  var form = doc.querySelector('form[data-lead-form]');
  function answer() { var r = form && form.querySelector('input[name="reach"]:checked'); return r ? r.value : ''; }
  // "A Mauritius counsellor will …" on the thank-you panel, from the answer that was sent
  function promise(how) {
    if (how === 'WhatsApp me') return 'WhatsApp you' + SITE.within;
    if (how === 'Botim') return 'message you on Botim' + SITE.within;
    if (how === 'Direct Call') return 'call you ' + callFrom(Date.now());
    return 'be in touch' + SITE.within;
  }
  if (form) form.addEventListener('submit', function () {
    var p = form.querySelector('[data-desk-promise]');
    if (p) p.textContent = promise(answer());
  }, true);

  /* ---------------------------------------------------------------- the ready-written message */
  function shortlist() { try { var l = JSON.parse(localStorage.getItem('tcShortlist') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  // what the visitor has told the form so far (never their name, number or email: the message travels in a link)
  function details() {
    var out = {};
    if (!form) return out;
    ['study_level', 'intake', 'state'].forEach(function (n) {
      var f = form.querySelector('select[name="' + n + '"]');
      if (f && f.value) {
        var o = f.options[f.selectedIndex], g = o.parentNode.tagName === 'OPTGROUP' ? o.parentNode.label : '';
        out[n] = o.text + (n === 'state' && g === 'India' ? ', India' : n === 'state' && g === 'United Arab Emirates' ? ', UAE' : '');
      }
    });
    var course = form.querySelector('[name="course"]');
    if (course && course.value.trim()) out.course = course.value.trim().slice(0, 80);
    return out;
  }
  function message() {
    var now = details(), list = shortlist();
    var lines = ['Hi Tutee Connect ' + office().city + ', I’d like to study in Mauritius and talk to a counsellor.', ''];
    function add(label, value) { if (value) lines.push('• ' + label + ': ' + value); }
    add('Study destination', SITE.name);
    add('Shortlisted institutions', list.length ? list.slice(0, 8).join('; ') + (list.length > 8 ? ' and ' + (list.length - 8) + ' more' : '') : 'none yet');
    add('Study level', now.study_level);
    add('Course', now.course);
    add('Start', now.intake);
    add('I live in', now.state || (office().country === 'UAE' ? 'UAE' : ''));
    lines.push('', 'Sent from your Mauritius ' + (/island-institutions/.test(location.pathname) ? 'institutions list' : 'page') + ' (' + office().city + ' office)');
    return lines.join('\n');
  }
  // written at the moment of the tap, so it always has the latest shortlist and answers
  function fill(e) {
    var a = e.target && e.target.closest && e.target.closest('a[href*="wa.me/"]');
    var to = a && /^(https:\/\/wa\.me\/\d+)/.exec(a.getAttribute('href'));
    if (to) a.setAttribute('href', to[1] + '?text=' + encodeURIComponent(message()));
  }
  ['pointerdown', 'click', 'contextmenu'].forEach(function (t) { doc.addEventListener(t, fill, true); });

  /* ---------------------------------------------------------------- Botim (UAE version only)
     Botim has no link that opens a chat with a number or carries a message (checked by the UK site, 30 Dec 2026): a
     chat link needs Botim's own account ID. So the message is copied and a small card says where to paste it. On a
     phone the card also offers our number as a contact, because Botim finds people through the phone's contacts.
     Only Android has a link that is sure to open the app (on its chat list), so only Android gets "Open Botim". */
  var ANDROID = /Android/i.test(navigator.userAgent);
  var PHONE = ANDROID || /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var OPEN = ANDROID ? '<a class="bt-go" href="intent://botim.me/main/chatlist#Intent;scheme=bot;package=im.thebot.messenger;end" data-same-tab>Open Botim</a>' : '';
  var card = null, back = null;

  function copy(text) {
    function old() {
      var t = doc.createElement('textarea'), ok = false;
      t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      (card || doc.body).appendChild(t); t.select();
      try { ok = doc.execCommand('copy'); } catch (e) { /* not allowed */ }
      t.remove();
      return ok ? Promise.resolve() : Promise.reject();
    }
    return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text).catch(old) : old();
  }
  function closeCard() {
    if (!card) return;
    var c = card; card = null;
    c.classList.remove('on');
    doc.removeEventListener('keydown', onKey, true);
    setTimeout(function () { c.remove(); }, 260);
    if (back && doc.body.contains(back)) back.focus({ preventScroll: true });
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); closeCard(); return; }
    if (e.key !== 'Tab' || !card) return;
    var f = card.querySelectorAll('button, a[href], [tabindex="0"]'), first = f[0], last = f[f.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function openCard(from) {
    if (card) return;
    back = from;
    var text = message(), number = office().number;
    var find = PHONE ? 'Save our number, open Botim and choose ' + SITE.contactName + ', then paste your message.' : 'Find our number in Botim, then paste your message.';
    card = doc.createElement('div');
    card.className = 'bt-wrap';
    card.innerHTML = '<div class="bt-card" role="dialog" aria-modal="true" aria-labelledby="bt-h" aria-describedby="bt-p">' +
      '<span class="bt-ic">' + BOTIM_SVG + '</span>' +
      '<h2 id="bt-h">Chat with us on Botim</h2><p id="bt-p" role="status">' + find + '</p>' +
      '<div class="bt-step"><span>1. Our number<b>' + number + '</b></span>' + (PHONE ? '<a class="bt-copy" href="' + SITE.contact + '" download data-same-tab>Save contact</a>' : '<button class="bt-copy" type="button" data-copy="number" aria-label="Copy number">Copy</button>') + '</div>' +
      '<div class="bt-step"><span>2. Your message</span><button class="bt-copy" type="button" data-copy="message" aria-label="Copy message">Copy</button></div>' +
      '<div class="bt-msg" tabindex="0" role="group" aria-label="Your message"></div>' +
      OPEN +
      '<button class="bt-x" type="button" aria-label="Close">×</button></div>';
    card.querySelector('.bt-msg').textContent = text;
    var says = card.querySelector('#bt-p');
    [].forEach.call(card.querySelectorAll('[data-copy]'), function (b) {
      var t = 0;
      b.addEventListener('click', function () {
        copy(b.getAttribute('data-copy') === 'message' ? text : number.replace(/\s/g, '')).then(function () { b.textContent = 'Copied'; }, function () { b.textContent = 'Not copied'; });
        clearTimeout(t); t = setTimeout(function () { b.textContent = 'Copy'; }, 2500);
      });
    });
    card.querySelector('.bt-x').addEventListener('click', closeCard);
    card.addEventListener('click', function (e) { if (e.target === card) closeCard(); });
    doc.addEventListener('keydown', onKey, true);
    doc.body.appendChild(card);
    // still inside the tap, which is when browsers allow copying
    copy(text).then(function () { says.textContent = 'Your message is copied. ' + find.replace('paste your message', 'paste it'); }, function () { /* the button is there */ });
    requestAnimationFrame(function () { if (card) card.classList.add('on'); });
    card.querySelector('.bt-copy').focus({ preventScroll: true });
  }
  doc.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('[data-botim]');
    if (!a) return;
    e.preventDefault();
    if (office().country !== 'UAE') return;   // Botim is for the UAE only
    openCard(a);
  });
  // the Botim buttons are not links, so a tap before this file has loaded goes nowhere: Enter and Space are ours
  doc.addEventListener('keydown', function (e) {
    var a = (e.key === 'Enter' || e.key === ' ') && e.target && e.target.closest && e.target.closest('[data-botim]');
    if (a) { e.preventDefault(); a.click(); }
  });

  window.TCReach = { answer: answer, promise: promise, details: details, message: message, botimIcon: BOTIM_SVG };
})();
