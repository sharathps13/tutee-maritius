#!/bin/sh
# Netlify build step for this static site (netlify.toml: [build] command).
#
# Netlify runs this on its own copy of the repository just before publishing,
# so nothing here changes the files in Git. It does four things:
#
#   1. Fills in absolute URLs. The canonical link, og:url, og:image and the
#      JSON-LD need the site's full address, which the repository doesn't know.
#      In the HTML those tags sit inside comments that start with "seo:abs"
#      and use the placeholder {{SITE}}. This script turns each comment into the
#      real tag. The address comes from SITE_URL if it is set in Netlify's
#      environment variables, otherwise from Netlify's own URL (the primary
#      custom domain, or the .netlify.app address if there is none).
#   2. Writes sitemap.xml and adds its address to robots.txt.
#   3. Marks deploy previews and branch deploys noindex, so test copies never
#      compete with the live page in search results.
#   4. Removes working folders that aren't part of the site from the publish
#      folder.
#
# It never fails a deploy. If the address is missing or malformed it logs a
# warning and leaves the commented-out tags as they are, which is harmless.

set -u

# Indexable pages. island.html is the home page: netlify.toml serves it at /in
# (India and the rest of the world) and /uae (the UAE), and "/" redirects to one
# of them. index.html and universities.html are the previous design and stay out
# of the sitemap (their own robots meta tags mark them noindex).
PAGES="island.html island-institutions.html"
PATHS="/in /uae /island-institutions.html"

log() { echo "[seo] $*"; }

SITE="${SITE_URL:-${URL:-}}"
SITE="${SITE%/}"
CTX="${CONTEXT:-production}"
log "context=$CTX site=${SITE:-<not set>}"

# 4. Working folders (names with spaces can't be blocked with a redirect rule).
for d in "Claude outputs" "Start Local Server.command"; do
  if [ -e "$d" ]; then rm -rf "$d" && log "removed from publish folder: $d"; fi
done

# 3. Non-production deploys: noindex every page.
if [ "$CTX" != "production" ]; then
  for f in $PAGES index.html universities.html 404.html; do
    [ -f "$f" ] && sed -i 's|<meta name="robots" content="[^"]*">|<meta name="robots" content="noindex,nofollow">|' "$f"
  done
  log "non-production deploy: pages set to noindex"
fi

# Only an https origin with no path, query or special characters is accepted.
if ! printf '%s' "$SITE" | grep -Eq '^https://[A-Za-z0-9.-]+(:[0-9]+)?$'; then
  log "WARNING: no usable site address (set SITE_URL, e.g. https://mauritius.example.com)."
  log "canonical, og:url, og:image, JSON-LD and sitemap were left out."
  exit 0
fi

# 1a. The home page's canonical address. The Mauritius page is meant to live at
#     https://www.tuteeconnect.com/study-in-mauritius (CANONICAL_URL overrides it).
#     A canonical that points at a broken page can drop this page from search, so
#     it is used only when that address answers 200 right now; otherwise the
#     canonical is this site's own address and the build log says why.
CANON_DEFAULT="https://www.tuteeconnect.com/study-in-mauritius"
CANON="${CANONICAL_URL:-$CANON_DEFAULT}"
if ! printf '%s' "$CANON" | grep -Eq '^https://[A-Za-z0-9.-]+(/[A-Za-z0-9._~/-]*)?$'; then
  log "WARNING: CANONICAL_URL is not a plain https address; using $SITE/"
  CANON="$SITE/"
elif [ "$CANON" != "$SITE/" ]; then
  code=$(curl -s -o /dev/null -L -w '%{http_code}' --max-time 15 "$CANON" 2>/dev/null) || code=000
  if [ "$code" = "200" ]; then
    log "canonical: $CANON (answered 200)"
  else
    log "WARNING: $CANON answered HTTP $code; canonical falls back to $SITE/ until it is live"
    CANON="$SITE/"
  fi
fi

# 1. Activate the absolute-URL tags.
for f in $PAGES; do
  [ -f "$f" ] || continue
  if [ "$f" = "island.html" ]; then PAGEURL="$CANON"; else PAGEURL="$SITE/${f}"; fi
  sed -i -e 's|<!--seo:abs \(.*\) -->|\1|' -e "s|{{SITE}}|$SITE|g" -e "s|{{CANONICAL}}|$PAGEURL|g" "$f"
  log "absolute URLs filled in: $f"
done

# 2. sitemap.xml (production only) and its robots.txt line. lastmod is the page's
#    article:modified_time (update that meta tag when the content changes).
MOD=$(grep -o 'article:modified_time" content="[0-9-]*' island.html 2>/dev/null | grep -o '[0-9-]*$' | head -1)
if [ "$CTX" = "production" ]; then
  {
    echo '<?xml version="1.0" encoding="UTF-8"?>'
    echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
    for p in $PATHS; do
      # the home page's two addresses are listed only while the page is its own canonical
      # (the edge function then points each version's canonical at /in or /uae)
      if { [ "$p" = "/in" ] || [ "$p" = "/uae" ]; } && [ "$CANON" != "$SITE/" ]; then continue; fi
      echo "  <url><loc>$SITE$p</loc>${MOD:+<lastmod>$MOD</lastmod>}</url>"
    done
    echo '</urlset>'
  } > sitemap.xml
  log "sitemap.xml written"
  if [ -f robots.txt ] && ! grep -q '^Sitemap:' robots.txt; then
    printf '\nSitemap: %s/sitemap.xml\n' "$SITE" >> robots.txt
    log "robots.txt: Sitemap line added"
  fi
fi

exit 0
