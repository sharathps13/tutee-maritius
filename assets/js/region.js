/* Tutee Connect Mauritius: which version of the page a visitor sees, India ("in") or UAE ("ae"). India is also what
   the rest of the world sees. Loaded in <head> as the first deferred script: on Netlify the edge function has already
   written the visitor's version into <html data-region> before the page arrives, so the first paint is right without
   waiting for this file (which would otherwise hold up rendering); it then settles the rare cases the edge can't see.

   The home page has one address per version (31 Dec 2026): /uae and /in. There the address decides, and the tab
   title follows it (<meta name="tc-title-in|ae">). Elsewhere the order is: ?region=ae / ?region=in in the address (to check either version from anywhere); then the visitor's own
   choice from the "See our UAE page" / "See our India page" links (a cookie, tc_uae or tc_india, kept for 180
   days); then the visitor's country, which the edge function netlify/edge-functions/region.js writes into
   <html data-region>; then a Dubai time zone; else India. Same scheme as the Australia site.

   In the HTML, <span data-rg="in"> and <span data-rg="ae"> hold the two versions of a sentence. As soon as the
   page is parsed, and before the deferred scripts run, the version that doesn't apply is removed, so Tutee AI,
   search and screen readers only ever meet one. Text built by the other scripts goes through TCRG.x(), which
   swaps the India phrases in the PHRASES table below for the UAE ones. To change UAE wording, edit it there. */
(function () {
  var D = document, root = D.documentElement, DAYS_180 = 180 * 24 * 60 * 60;
  function saved() {
    try { var m = /(?:^|;\s*)tc_(india|uae)=1/.exec(D.cookie || ''); if (m) return m[1] === 'uae' ? 'ae' : 'in'; } catch (e) {}
    try { var l = localStorage.getItem('tc-region'); if (l === 'ae' || l === 'in') return l; } catch (e) {}
    return '';
  }
  function byTimeZone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Dubai' ? 'ae' : 'in'; } catch (e) { return 'in'; }
  }
  function remember(r) {
    var end = '; path=/; samesite=lax' + (location.protocol === 'https:' ? '; secure' : '');
    try {
      D.cookie = (r === 'ae' ? 'tc_uae' : 'tc_india') + '=1; max-age=' + DAYS_180 + end;
      D.cookie = (r === 'ae' ? 'tc_india' : 'tc_uae') + '=; max-age=0' + end;
    } catch (e) {}
    try { localStorage.setItem('tc-region', r); } catch (e) {}
  }
  var q = '';
  try { q = new URLSearchParams(location.search).get('region') || ''; } catch (e) {}
  var server = root.getAttribute('data-region');
  // /in and /uae are the two versions of the home page
  var at = /\/(in|uae)\/?$/.exec(location.pathname), PATHED = !!at;
  var region = at ? (at[1] === 'uae' ? 'ae' : 'in') : (q === 'ae' || q === 'in') ? q : (saved() || ((server === 'ae' || server === 'in') ? server : byTimeZone()));
  root.setAttribute('data-region', region);
  var AE = region === 'ae';

  /* India phrase -> UAE phrase, longest first where one contains another */
  var PHRASES = [
    ['**+91 7358364959**', '**+971 50 208 8099**'],
    ['A few reasons Indian students pick Mauritius:', 'A few reasons students in the UAE pick Mauritius:'],
    ['- **1½ hours behind IST**, with direct flights from Indian metros.', '- **The same time as the UAE**, and about **6½ hours nonstop** from Dubai.'],
    ['- Most Mauritians have Indian roots: **Diwali is a public holiday** and home food is everywhere.', '- A mix of Indian, African, Chinese and French cultures; most Mauritians have Indian roots and **Diwali is a public holiday**.'],
    ["we'll check recognition for practice in India with you.", "we'll check recognition for the country where you plan to practise."],
    ['Indian applicants can get a **50% block-fee scholarship**', 'Applicants from named Asian and African countries can get a **50% block-fee scholarship**'],
    ['named Asian developing countries, **India included**, or', 'named Asian developing countries (**it follows your nationality**), or'],
    ['Yes. We have tie-ups with **11 lenders** for', 'Yes, and the options depend on your nationality and residence. We have tie-ups with **11 lenders**, most of them for eligible Indian students, for']
  ];
  function x(s) {
    if (!AE || typeof s !== 'string') return s;
    for (var i = 0; i < PHRASES.length; i++) if (s.indexOf(PHRASES[i][0]) > -1) s = s.split(PHRASES[i][0]).join(PHRASES[i][1]);
    return s;
  }
  function data(v) {
    if (!AE) return v;
    if (typeof v === 'string') return x(v);
    if (Array.isArray(v)) return v.map(data);
    if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) { for (var k in v) v[k] = data(v[k]); }
    return v;
  }
  var info = AE
    ? { r: 'ae', cc: '+971', wa: '971502088099', tel: '+971 50 208 8099', home: 'the UAE', city: 'Dubai' }
    : { r: 'in', cc: '+91', wa: '917358364959', tel: '+91 7358364959', home: 'India', city: 'Chennai' };
  info.x = x; info.data = data; info.phrases = PHRASES; info.pathed = PATHED;
  window.TCRG = info;
  // the tab's title for this version (the home page carries both; on Netlify the edge function has set it already)
  var tt = D.querySelector('meta[name="tc-title-' + region + '"]');
  if (tt && D.title !== tt.content) D.title = tt.content;

  /* parsed, the other deferred scripts not yet run (this file is the first deferred script, so it normally runs
     right here; the listener covers it being loaded without defer) */
  function prune() {
    [].forEach.call(D.querySelectorAll('[data-rg="' + (AE ? 'in' : 'ae') + '"]'), function (n) { n.parentNode.removeChild(n); });
    if (AE) [].forEach.call(D.querySelectorAll('a[href*="wa.me/91"]'), function (a) { a.href = a.getAttribute('href').replace(/wa\.me\/91\d+/, 'wa.me/' + info.wa); });
    // "Where do you live?": the UAE's emirates first on the UAE version
    if (AE) [].forEach.call(D.querySelectorAll('select[data-home-select]'), function (s) { var g = s.querySelector('optgroup[data-rg-group="ae"]'), first = s.querySelector('optgroup'); if (g && first && g !== first) s.insertBefore(g, first); });
    if (AE) [].forEach.call(D.querySelectorAll('select[name="country_code"]'), function (s) { s.value = info.cc; [].forEach.call(s.options, function (o) { if (o.value === info.cc) o.setAttribute('selected', ''); else o.removeAttribute('selected'); }); });
  }
  if (D.readyState === 'loading') D.addEventListener('readystatechange', function once() { if (D.readyState !== 'loading') { D.removeEventListener('readystatechange', once); prune(); } });
  else prune();

  /* "See our UAE page" / "See our India page": remember the choice. On the home page's own addresses the link simply
     opens /uae or /in (in a new tab, like every link to another page); anywhere else (the directory, local copies)
     the page is opened again in that version. */
  D.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-set-region]');
    if (!a) return;
    remember(a.getAttribute('data-set-region') === 'ae' ? 'ae' : 'in');
    if (PATHED) return;
    e.preventDefault();
    var url = location.href;
    try { var u = new URL(location.href); u.searchParams.delete('region'); u.hash = ''; url = u.href; } catch (err) {}
    if (url === location.href) location.reload(); else location.replace(url);
  });
})();
