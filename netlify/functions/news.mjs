/**
 * Daily island briefing for the Mauritius page — Netlify Functions (v2, ESM).
 *
 * GET /api/news?d=YYYY-MM-DD  →  { updated, day, items: [{ title, source, date, link, tag, summary, img }] }
 *
 * The page asks with today's date (Mauritius time) in the URL, so Netlify's CDN
 * keeps one briefing per day: the first visitor of the day triggers a fresh
 * fetch, everyone else that day gets the cached copy. The page shows each story
 * in its own reader, so visitors read the briefing on the page itself.
 *
 * Sources, all fetched server-side (the site CSP keeps the browser on 'self'):
 *   - NewsMoris (English-language Mauritian news): its university / students /
 *     education tag feeds for study news, and its main feed for island news.
 *     These carry the publisher's own short summary, shown in the reader.
 *   - Google News RSS searches for study and visa/work news about Mauritius
 *     from other publishers (headline only — Google's feed has no summary).
 * Headlines are filtered so only stories about studying, visas, work and
 * everyday island life appear (court and crime reports are left out).
 *
 * Zero npm dependencies: Node 18+ global fetch only.
 */

const NM = 'https://newsmoris.com';
const FEEDS = [
  { kind: 'rss', url: NM + '/tag/university/feed/', tag: 'Study', source: 'NewsMoris' },
  { kind: 'rss', url: NM + '/tag/students/feed/', tag: 'Study', source: 'NewsMoris' },
  { kind: 'rss', url: NM + '/tag/education/feed/', tag: 'Study', source: 'NewsMoris' },
  { kind: 'rss', url: NM + '/feed/', tag: 'Island', source: 'NewsMoris' },
  { kind: 'google', tag: 'Study', q: 'Mauritius (university OR students OR education OR "higher education" OR scholarship) when:30d' },
  { kind: 'google', tag: 'Visas & work', q: 'Mauritius (visa OR "work permit" OR "occupation permit" OR immigration OR "residence permit" OR labour) when:30d' },
];

const IMG = { Study: './assets/img/news/study.webp', 'Visas & work': './assets/img/news/work.webp', Island: './assets/img/news/island.webp' };

// A Google headline must name Mauritius and be about the topic.
const TOPIC = {
  Study: /\b(universit\w*|students?|education|scholarships?|college|campus|degree|medicine|medical school|training|skills|exams?|academic|school)\b/i,
  'Visas & work': /\b(visas?|permits?|immigra\w*|labou?r|work(ers|force)?|jobs?|passport|residence|expat\w*|employment)\b/i,
};
const MAURITIUS = /\bmauriti(us|an)\b/i;
// Kept off a student-facing page.
const OFF_TOPIC = /\b(drugs?|arrest\w*|murder\w*|shoot\w*|rape|assault\w*|riot\w*|terror\w*|killed|death|dead|crime|criminal|police|court|prosecut\w*|scandal|interpol|curfew|trial)\b/i;

const MAX_ITEMS = 16;
const MAX_AGE_DAYS = { Study: 240, 'Visas & work': 45, Island: 10 };
const TIMEOUT_MS = 7000;

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—' };
export function text(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') {
        const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : m;
      }
      return ENT[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, ' ')
    .trim();
}
function pick(block, tag) {
  const m = block.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i'));
  return m ? text(m[1]) : '';
}
export function summarise(desc) {
  let s = text(desc).replace(/The post .* appeared first on .*$/i, '').replace(/\s*\[?(…|\.\.\.|&#8230;)\]?\s*$/, '').trim();
  if (s.length > 340) s = s.slice(0, 340).replace(/\s+\S*$/, '');
  return s ? s.replace(/[\s,;:–—-]+$/, '') + '…' : '';
}

export function parse(xml, feed) {
  const out = [];
  for (const it of String(xml).match(/<item>[\s\S]*?<\/item>/gi) || []) {
    let title = pick(it, 'title');
    const link = pick(it, 'link');
    const date = new Date(pick(it, 'pubDate'));
    if (!title || !/^https:\/\//.test(link) || isNaN(date)) continue;
    let source = feed.source, summary = '';
    if (feed.kind === 'google') {
      source = pick(it, 'source') || 'News';
      if (title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3));
      if (!MAURITIUS.test(title) || !TOPIC[feed.tag].test(title)) continue;
    } else {
      summary = summarise(pick(it, 'description'));
    }
    if (OFF_TOPIC.test(title)) continue;
    const ageDays = (Date.now() - date.getTime()) / 864e5;
    if (ageDays > MAX_AGE_DAYS[feed.tag]) continue;
    out.push({ title, source, date: date.toISOString(), link, tag: feed.tag, summary, img: IMG[feed.tag] });
  }
  return out;
}

async function fetchFeed(f) {
  const url = f.kind === 'google'
    ? 'https://news.google.com/rss/search?q=' + encodeURIComponent(f.q) + '&hl=en-IN&gl=IN&ceid=IN:en'
    : f.url;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TuteeConnectNews/1.1)', Accept: 'application/rss+xml, application/xml' } });
    if (!r.ok) return [];
    return parse(await r.text(), f);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

const STOPW = new Set('with from that this into over have their after amid across mauritius mauritian launches launch'.split(' '));
function words(t) { return new Set(t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length > 3 && !STOPW.has(w))); }
function similar(a, b) {
  let common = 0;
  for (const w of a) if (b.has(w)) common++;
  return common / Math.max(1, Math.min(a.size, b.size)) >= 0.6;   // the same story told by two outlets
}

export function merge(lists) {
  const all = [], seen = [];
  // summarised stories first, so a duplicate headline keeps the version with a summary
  for (const it of lists.flat().sort((a, b) => (b.summary ? 1 : 0) - (a.summary ? 1 : 0) || (a.date < b.date ? 1 : -1))) {
    const w = words(it.title);
    if (seen.some((s) => similar(s, w))) continue;
    seen.push(w);
    all.push(it);
  }
  const byDate = (a, b) => (a.date < b.date ? 1 : -1);
  const take = (tag, n) => all.filter((i) => i.tag === tag).sort(byDate).slice(0, n);
  // a balanced briefing: study first, then visas & work, then life on the island
  const list = take('Study', 7).concat(take('Visas & work', 4), take('Island', 5)).sort(byDate).slice(0, MAX_ITEMS);
  // lead with the newest study story when there's a recent one: it's the page's topic
  const lead = list.findIndex((i) => i.tag === 'Study' && Date.now() - new Date(i.date).getTime() < 14 * 864e5);
  if (lead > 0) list.unshift(list.splice(lead, 1)[0]);
  return list;
}

// Netlify sends every spelling of the path in `config` (below) to this function:
// /API/news, /api/news/ and /api/%6Eews all arrive here, and Netlify doesn't
// document whether they share the rate-limit count with /api/news. The page only
// ever uses the exact path, so any other spelling gets a 404 before any feed is
// fetched. A path that isn't a spelling of /api/news at all is let through
// unchanged.
const OWN_PATH = '/api/news';
export function isOtherSpelling(reqUrl) {
  let path;
  try { path = new URL(reqUrl).pathname; } catch { return false; }
  if (path === OWN_PATH) return false;
  let decoded = path;
  try { decoded = decodeURIComponent(path); } catch { /* malformed escape: compare as is */ }
  return decoded.toLowerCase().replace(/\/{2,}/g, '/').replace(/\/+$/, '') === OWN_PATH;
}

// ?d= is the Mauritius date the page asks for (YYYY-MM-DD, from island.js). Each
// distinct value is its own CDN cache entry (Netlify-Vary below), and a cache miss
// fetches six feeds, so only today's date in Mauritius, give or take a day for a
// skewed clock, is accepted. Anything else, including a second d=, is refused
// before any feed is fetched; the page then shows its built-in notes. A request
// without ?d= works as before.
export function dayIsAcceptable(values, now = Date.now()) {
  if (values.length === 0) return true;
  if (values.length > 1) return false;
  const d = values[0];
  if (d === '') return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const mu = now + 4 * 3600e3;                       // Mauritius is UTC+4 all year, no DST
  return [-1, 0, 1].some((k) => new Date(mu + k * 864e5).toISOString().slice(0, 10) === d);
}

export default async function (req) {
  if (isOtherSpelling(req.url)) return new Response(JSON.stringify({ error: 'not_found' }), { status: 404, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  const ds = new URL(req.url).searchParams.getAll('d');
  if (!dayIsAcceptable(ds)) return new Response(JSON.stringify({ error: 'bad_day' }), { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  const day = ds[0] || '';
  const items = merge(await Promise.all(FEEDS.map(fetchFeed)));
  return new Response(JSON.stringify({ updated: new Date().toISOString(), day, items }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': items.length ? 'public, max-age=900' : 'public, max-age=60',
      // one cached briefing per ?d= day; an empty result (sources down) retries within minutes
      'Netlify-CDN-Cache-Control': items.length ? 'public, s-maxage=86400, stale-while-revalidate=172800' : 'public, s-maxage=120',
      'Netlify-Vary': 'query=d',
    },
  });
}

// rateLimit: at most 60 requests a minute per visitor (Netlify answers 429 above
// that; the page falls back to its built-in notes). A real visitor makes one
// request per page view. Since ?d= is limited to three dates (above), the CDN
// answers almost every request from its cache, so of this site's three rules this
// is the one to drop if the Netlify plan allows only two. Netlify validates the
// rule at the end of each deploy; an invalid rule doesn't fail the deploy.
export const config = {
  path: '/api/news',
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
