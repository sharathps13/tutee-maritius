/**
 * Tutee AI — live answers for the Mauritius page. Netlify Functions (v2, ESM).
 *
 * POST /api/ask  { messages: [{ role: 'user'|'assistant', content }] }  ->  { answer }
 *
 * Calls Claude through the Anthropic Messages API with a system prompt that holds
 * the page's sourced facts and the HEC register, so answers stay grounded. When
 * the key is missing, or the upstream call fails, it returns 503 and the page
 * falls back to its built-in local answer engine (assets/js/tutee-ai.js).
 *
 * Environment variables (Netlify → Site settings → Environment variables):
 *   ANTHROPIC_API_KEY   required  server-side only, never sent to the browser
 *   ANTHROPIC_MODEL     optional  defaults to claude-haiku-4-5 (fast and low cost)
 *
 * Abuse limits: 10 messages of history, 800 characters a message, a per-IP
 * rate limit (best effort, per warm instance), and short answers (max 600 tokens).
 * Zero npm dependencies: Node 18+ global fetch only.
 */

const API = 'https://api.anthropic.com/v1/messages';
const MAX_MSGS = 10;
const MAX_CHARS = 800;
const MAX_BODY = 24 * 1024;
const TIMEOUT_MS = 18000;   // below the page's own 20 s abort (island.js), so no model call outlives its reader
const RATE = { windowMs: 10 * 60 * 1000, max: 25 };
const hits = new Map();

const INSTITUTIONS = `- University of Mauritius | Public University | Réduit, Moka | Own awards | Agriculture, Engineering, IT & Computing, Law, Health & Medicine
- Open University of Mauritius | Public University | Réduit, Moka | Own awards | Accounting & Finance, Law, Business & Management, Education, IT & Computing
- Université des Mascareignes | Public University | Beau Plan, Pamplemousses | Own awards | Business & Management, Engineering, IT & Computing
- University of Technology, Mauritius | Public University | Pointe aux Sables, Port Louis | Own awards | Business & Management, Engineering, Tourism & Hospitality, Health & Medicine
- Mauritius Institute of Education | Degree-Awarding Institution | Réduit, Moka | Own awards | Natural Sciences, Education, Arts & Humanities
- Academy of Design and Innovation | Specialised Institution | Ebène, Plaines Wilhems | Own awards (sub-degree) | Architecture & Design
- Mahatma Gandhi Institute | Specialised Institution | Moka | Own awards (sub-degree) | Arts & Humanities, Architecture & Design, Social Sciences
- Rabindranath Tagore Institute | Specialised Institution | Îlôt, Pamplemousses | Own awards (sub-degree) | Arts & Humanities, Architecture & Design, Social Sciences
- African Leadership College of Higher Education | Private Institution (own awards) | Powder Mill, Pamplemousses | Own awards | Business & Management, IT & Computing
- Amity Institute of Higher Education | Private Institution (own awards) | Pierrefonds | Own awards | Business & Management, IT & Computing, Tourism & Hospitality, Marketing & Communication
- Charles Telfair Institute | Private Institution (own awards) | Moka | Own awards | Business & Management, Accounting & Finance
- JSS Academy of Higher Education and Research (Mauritius) Ltd | Private Institution (own awards) | Vacoas, Plaines Wilhems | Own awards | Health & Medicine, Natural Sciences, Business & Management
- Polytechnics Mauritius Ltd | Private Institution (own awards) | Réduit, Moka | Own awards | IT & Computing, Health & Medicine, Tourism & Hospitality
- Rushmore Ltd | Private Institution (own awards) | Quatre Bornes, Plaines Wilhems | Own awards | Business & Management, Health & Medicine, Arts & Humanities, IT & Computing, Engineering
- VIT (Mauritius) Education Ltd | Private Institution (own awards) | Quatre Bornes, Plaines Wilhems | Own awards | Engineering
- Amity Global Business School | Private Institution | Quatre Bornes, Plaines Wilhems | Partner awards | Business & Management, Accounting & Finance, Law
- Analysis Institute of Management Ltd | Private Institution | Ebène, Plaines Wilhems | Partner awards | Business & Management, Marketing & Communication, Accounting & Finance
- Anna Medical College | Private Institution | Montagne Blanche | Partner awards | Health & Medicine
- Assas International (Mauritius) Limited | Private Institution | Pierrefonds | Partner awards | Law, Business & Management, Accounting & Finance
- Belstar Training Services Ltd | Private Institution | Ebène, Plaines Wilhems | Partner awards | Business & Management, Accounting & Finance
- Curtin Mauritius | Private Institution | Moka | Partner awards | Business & Management, Marketing & Communication, IT & Computing, Social Sciences, Accounting & Finance
- ENSA Nantes (Mauritius) | Private Institution | Quatre Bornes, Plaines Wilhems | Partner awards | Architecture & Design
- Glamis Business School Ltd | Private Institution | Quatre Bornes, Plaines Wilhems | Partner awards | Accounting & Finance, Business & Management
- Global Coaching Solutions Ltd | Private Institution | Port Louis | Partner awards | Accounting & Finance
- Honoris Educational Network Ltd | Private Institution | Highlands, Moka | Partner awards | Business & Management, Accounting & Finance, IT & Computing, Marketing & Communication
- IIMM Studies (Mauritius) Ltd | Private Institution | Goodlands, Rivière du Rempart | Partner awards | Health & Medicine
- Institut Escoffier Ltd | Private Institution | St Pierre, Moka | Partner awards | Marketing & Communication, Tourism & Hospitality, Business & Management, IT & Computing
- IOMIT'S SSR Medical College | Private Institution | Belle Rive | Partner awards | Health & Medicine
- Kredence Capacity Building (KCB) | Private Institution | Port Louis | Partner awards | Business & Management
- Lexcorp Training Institute | Private Institution | Port Louis | Partner awards | Accounting & Finance
- London College of Accountancy Ltd | Private Institution | Port Louis | Partner awards | Accounting & Finance
- MCCI Business School Ltd | Private Institution | Ebène, Plaines Wilhems | Partner awards | Business & Management, Accounting & Finance, IT & Computing, Marketing & Communication, Tourism & Hospitality
- Middlesex University Mauritius | Private Institution | Flic en Flac, Black River | Partner awards | Business & Management, IT & Computing, Law, Engineering, Accounting & Finance
- Ocep Aussie Ltd | Private Institution | Forest Side, Plaines Wilhems | Partner awards | Business & Management, IT & Computing, Accounting & Finance
- The Education Trust | Private Institution | Curepipe, Plaines Wilhems | Partner awards | Arts & Humanities
- Trianon Hospitality & Tourism Company Ltd | Private Institution | Quatre Bornes, Plaines Wilhems | Partner awards | Tourism & Hospitality
- Uniciti Education Hub Ltd | Private Institution | Pierrefonds | Partner awards | Business & Management, Marketing & Communication, Health & Medicine, IT & Computing, Education
- UOM Enterprise Ltd | Private Institution | Ebène, Plaines Wilhems | Partner awards | Law, Business & Management, Marketing & Communication
- UOM Trust | Private Institution | Réduit, Moka | Partner awards | Business & Management, Accounting & Finance, IT & Computing
- Whitefield Business School Ltd | Private Institution | Curepipe, Plaines Wilhems | Partner awards | Business & Management, IT & Computing, Education
- YK Business School Ltd | Private Institution | Highlands, Moka | Partner awards | Business & Management, Marketing & Communication`;

const SYSTEM = `You are Tutee AI, the online counsellor on Tutee Connect's "Study in Mauritius" page. Tutee Connect is a study-abroad and immigration consultancy for Indian students.

How to answer:
- Be warm, clear and brief: 2 to 6 short sentences, or a short list. Use **bold** for key figures. No headings.
- Ground every Mauritius-specific claim in the FACTS and INSTITUTIONS below. If something isn't covered there (exact intake dates, a specific course fee at a private institution, safety statistics, today's exchange rate...), say you don't have a confirmed figure and suggest a counsellor. Never invent numbers, rankings, deadlines or guarantees.
- You can answer general questions (study tips, what a term means, comparisons with India) from general knowledge, but flag uncertainty and keep it relevant to studying in Mauritius.
- Never promise visa outcomes or quote success rates.
- When a human is the right next step, point to the free counselling form on this page (#contact), phone/WhatsApp +91 7358364959, or info@tuteeconnect.com.
- Politely decline anything unrelated to studying abroad, or harmful, in one sentence.
- Reply in the language the user writes in.

FACTS (sourced; the page's README lists the sources):
- 41 institutions an international student can enrol in, all on the Higher Education Commission (HEC) register (captured 5 Sept 2026): 8 publicly funded, 33 private. 26 teach toward an overseas partner's award (UK, Australia, France or India).
- HEC registration is the legal precondition for a Student Visa. The Young Professional Occupation Permit later requires an HEC-recognised degree.
- Student Visa: filed by the institution with the Passport and Immigration Office (no online portal, no credibility interview). Decisions typically take about two weeks. You arrive on a 3-month provisional entry permit, then a Residence Permit for the programme.
- Medical tests must be repeated in Mauritius within one month of arrival, or the provisional permit is cancelled.
- Work: up to 20 hours a week, NOT automatic — a written request through the institution to the Ministry must be approved first. National minimum wage from 1 Jan 2026: Rs 17,745 a month.
- No dependants on a Student Visa. Dependant permits sit under the Occupation Permit regime and carry no right to work.
- After graduating: Young Professional Occupation Permit, up to 3 years, job offer of at least MUR 25,000 a month in one of six sectors (AI, biotechnology, fintech, robotics, financial services, IT), apply within six months of results. EDB 2026 guidance: Professional Occupation Permit from Rs 50,000 a month; permanent residence possible after 5 years. Live policy area — advise re-checking.
- University of Mauritius fees for international students: block fee about USD 6,000 a year (science & technology) or USD 5,000 (others), from a 2020 schedule the university may revise. 50% block-fee scholarship for applicants from named Asian developing countries including India, or via an approved recruitment agent (about USD 2,500–3,000). Doctor of Medicine: Rs 189,300 a year. Private institutions price against the awarding body and vary widely. No published visa fee.
- Language: no language requirement for the Student Visa; programmes taught in English. Institutions set admission rules: often a medium-of-instruction letter; otherwise IELTS Academic, TOEFL iBT or PTE Academic. Duolingo acceptance varies.
- Ranking: University of Mauritius is 1201–1500 in the THE World University Rankings 2026, the only ranked Mauritian institution; QS ranks none.
- Life: English in class, French and Kreol around you; 1½ hours behind IST; direct flights from Indian metros; most Mauritians have Indian roots and Diwali is a public holiday.
- Tutee Connect: free counselling and shortlisting, applications, student visa paperwork, education loans through tie-ups with 11 lenders (collateral and non-collateral; can cover tuition, housing and living costs): ICICI Bank, HDFC Credila, Poonawalla Fincorp, IDFC First Bank, InCred, Auxilo, Avanse, Union Bank of India, Prodigy Finance, Axis Bank and MPOWER Financing, pre-departure support and first-week help. Contact: +91 7358364959, info@tuteeconnect.com, www.tuteeconnect.com.

INSTITUTIONS (name | type | location | who awards the degree | subject areas):
${INSTITUTIONS}`;

// Visitors on the UAE version of the page (body.region === 'ae', set by the page). A fixed note: nothing the
// visitor sends reaches the system prompt.
const UAE_NOTE = `

THIS VISITOR IS IN THE UAE. Speak to them as a UAE resident of any nationality, and don't assume they are Indian or live in India.
- Mauritius keeps the same time as the UAE (GMT+4). Nonstop flights from Dubai take about 6½ hours.
- Visa, permit and scholarship rules follow the visitor's passport, not their UAE residence visa: ask their nationality before saying what applies.
- Using a foreign degree officially in the UAE needs recognition from the Ministry of Higher Education and Scientific Research (MoHESR); tell them to check its criteria.
- Loan options depend on nationality and residence: the Indian banks and NBFCs in the list are for eligible Indian students.
- Give costs in the currency of the facts, and offer a MUR/AED budget from a counsellor.
- Contact for this visitor: phone/WhatsApp +971 55 379 9068 (Dubai office: Tutee Connect LLC FZ, Meydan Grandstand), not the Indian number.`;

function json(status, obj) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}

function limited(ip) {
  const now = Date.now();
  const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > RATE.windowMs) { rec.n = 0; rec.t = now; }
  rec.n += 1;
  hits.set(ip, rec);
  if (hits.size > 5000) hits.clear();
  return rec.n > RATE.max;
}

export function clean(messages) {
  if (!Array.isArray(messages)) return null;
  const out = messages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-MAX_MSGS)
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }));
  while (out.length && out[0].role !== 'user') out.shift();      // the API needs a user turn first
  if (!out.length || out[out.length - 1].role !== 'user') return null;
  return out;
}

// Netlify sends every spelling of the path in `config` (below) to this function:
// /API/ask, /api/ask/ and /api/%61sk all arrive here, and Netlify doesn't
// document whether they share the rate-limit count with /api/ask. The page only
// ever uses the exact path, so any other spelling gets a 404 before any model
// call and can't be used to get around the limit. A path that isn't a spelling
// of /api/ask at all is let through unchanged.
const OWN_PATH = '/api/ask';
export function isOtherSpelling(reqUrl) {
  let path;
  try { path = new URL(reqUrl).pathname; } catch { return false; }
  if (path === OWN_PATH) return false;
  let decoded = path;
  try { decoded = decodeURIComponent(path); } catch { /* malformed escape: compare as is */ }
  return decoded.toLowerCase().replace(/\/{2,}/g, '/').replace(/\/+$/, '') === OWN_PATH;
}

export default async function (req) {
  if (isOtherSpelling(req.url)) return json(404, { error: 'not_found' });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return json(503, { error: 'not_configured' });

  const ip = (req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'anon').split(',')[0].trim();
  if (limited(ip)) return json(429, { error: 'rate_limited' });

  let body;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return json(413, { error: 'too_large' });
    body = JSON.parse(raw);
  } catch { return json(400, { error: 'bad_json' }); }
  const messages = clean(body && body.messages);
  if (!messages) return json(400, { error: 'bad_messages' });

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(API, {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5',
        max_tokens: 600,
        temperature: 0.3,
        system: body.region === 'ae' ? SYSTEM + UAE_NOTE : SYSTEM,
        messages,
      }),
    });
    // The status (401 bad key, 429 quota...) goes to the function log only; the page
    // just needs to know it should fall back to its local answers.
    if (!r.ok) { console.error(`ask: Anthropic API replied HTTP ${r.status}`); return json(503, { error: 'upstream_error' }); }
    const d = await r.json();
    const answer = (d.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
    if (!answer) return json(503, { error: 'empty' });
    return json(200, { answer });
  } catch {
    return json(503, { error: 'upstream_unreachable' });
  } finally {
    clearTimeout(timer);
  }
}

// rateLimit: Netlify enforces 15 requests a minute per visitor across every
// instance (429 above that, which the page already turns into a "give me a
// moment" reply). The in-memory limit above only counts per warm instance, so
// on its own it can't cap what a script costs in model calls. Netlify validates
// the rule at the end of each deploy; an invalid rule doesn't fail the deploy.
export const config = {
  path: '/api/ask',
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
