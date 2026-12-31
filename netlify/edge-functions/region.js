/**
 * Tutee Connect Mauritius: India or UAE version of the page.
 *
 * Netlify runs this at the edge before the page is sent. It adds data-region to the <html> tag:
 *   data-region="ae"  the UAE version
 *   data-region="in"  the India version, which is also what the rest of the world sees
 *
 * The home page has one address per version (31 Dec 2026, as on uk.tuteeconnect.com): /uae and /in. netlify.toml
 * sends "/" to the right one and serves island.html at both. On those two addresses the address decides, and this
 * also gives the page that version's title, social titles, canonical address and hreflang links, so search engines
 * and the browser tab see "… in the UAE" or "… in Chennai, India".
 *
 * Elsewhere (the institutions directory) the order is: ?region=ae or ?region=in in the address (for checking either
 * version from anywhere); then the visitor's own choice from the "See our UAE page" / "See our India page" links
 * (the cookie tc_uae or tc_india, set by assets/js/region.js); then the country from Netlify's own geolocation
 * (context.geo). Anyone whose location is unknown gets India. It stores nothing and has no dependencies.
 *
 * /in/ and /uae/ (with a slash) are sent to /in and /uae, so the page's relative asset paths always work.
 */
const TITLES = {
  in: 'Mauritius Education Consultants in Chennai, India | Tutee Connect',
  ae: 'Mauritius Education Consultants in the UAE | Tutee Connect',
};
const SOCIAL = {
  in: 'Study in Mauritius from India — Tutee Connect, Chennai',
  ae: 'Study in Mauritius from the UAE — Tutee Connect, Dubai',
};

export default async (request, context) => {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (url.pathname !== path && (path === '/in' || path === '/uae')) {
    url.pathname = path;
    return Response.redirect(url.href, 301);
  }

  const res = await context.next();
  if (!(res.headers.get('content-type') || '').includes('text/html')) return res;

  const home = path === '/in' || path === '/uae';
  let region = 'in';
  try {
    if (home) region = path === '/uae' ? 'ae' : 'in';
    else {
      const q = url.searchParams.get('region');
      const chosen = /(?:^|;\s*)tc_(india|uae)=1/.exec(request.headers.get('cookie') || '');
      if (q === 'ae' || q === 'in') region = q;
      else if (chosen) region = chosen[1] === 'uae' ? 'ae' : 'in';
      else if (context.geo && context.geo.country && context.geo.country.code === 'AE') region = 'ae';
    }
  } catch (e) { region = 'in'; }

  let html = await res.text();
  html = html.replace(/<html(?![^>]*data-region)([^>]*)>/i, '<html$1 data-region="' + region + '">');

  if (home) {
    const origin = url.origin;
    const own = origin + path;
    html = html
      .replace(/<title>[^<]*<\/title>/i, '<title>' + TITLES[region] + '</title>')
      .replace(/(<meta property="og:title" content=")[^"]*/i, '$1' + SOCIAL[region])
      .replace(/(<meta name="twitter:title" content=")[^"]*/i, '$1' + SOCIAL[region])
      .replace(/(<meta property="og:locale" content=")[^"]*/i, '$1' + (region === 'ae' ? 'en_AE' : 'en_IN'))
      // the canonical is this version's own address, unless the build pointed it at the main tuteeconnect.com page
      .replace(/(<link rel="canonical" href=")([^"]*)"/i, (m, a, href) => (href.indexOf(origin) === 0 ? a + own : a + href) + '"')
      .replace(/(<meta property="og:url" content=")([^"]*)"/i, (m, a, href) => (href.indexOf(origin) === 0 ? a + own : a + href) + '"')
      .replace(/<\/head>/i,
        '<link rel="alternate" hreflang="en-IN" href="' + origin + '/in">' +
        '<link rel="alternate" hreflang="en-AE" href="' + origin + '/uae">' +
        '<link rel="alternate" hreflang="x-default" href="' + origin + '/in">\n</head>');
  }

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.delete('etag');
  if (!home) headers.set('vary', 'cookie');
  headers.set('cache-control', 'public, max-age=0, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers });
};

export const config = { path: ['/in', '/in/', '/uae', '/uae/', '/island-institutions.html'] };
