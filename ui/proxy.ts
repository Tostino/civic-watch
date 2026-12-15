import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * The hard block on the curation console, for the unified container.
 *
 * `admin.loopback()` asks whether a request's TCP peer is this machine. While
 * the API and the UI were separate containers that was a strong guarantee: the
 * peer was always the UI's container address, never loopback, so admin refused
 * outright no matter what any header said.
*/
export function proxy(request: NextRequest) {
  /*
   * A REQUEST CARRYING `next-action` IS NOT FROM THIS SITE.
   *
   * That header asks Next to run a Server Action. This app has none - no file
   * under app/, components/ or lib/ contains "use server", and every form here
   * is method="get" or an onSubmit that preventDefaults - so the only thing
   * that sends it is something probing for Next's action endpoint.
   *
   * Next already refuses. With no actions registered it answers 404 "Server
   * action not found", but it warns on the way out, once per probe:
   *
   *   Error: The Server Reference ID did not match the expected format.
   *   Received "x".
   *
   * The 404 is right and the log line is noise about somebody else's scanner.
   * Answering here gives the same 404 without the render path being involved
   * at all, so the container's log stays about this archive. The matcher below
   * is what keeps this cheap: it runs on requests that carry the header and on
   * nothing else.
   */
  if (request.headers.has("next-action")) {
    return new NextResponse(null, { status: 404 });
  }
  if (request.nextUrl.pathname === "/search") return search(request);
  if (process.env.ADMIN_DISABLED === "1") {
    return new NextResponse(null, { status: 404 });
  }
  return NextResponse.next();
}

/*
 * FILTERED SEARCH ASKS FOR A COOKIE BACK, AND A CRAWLER DOES NOT HAVE ONE.
 *
 * The filter rail multiplies: six bodies by nine phases by twelve years by
 * every speaker by every outcome, each a link, each a search that runs the
 * embedding model. robots.txt refuses /search and every one of those links is
 * rel="nofollow", and neither stopped what arrived in December 2026: 1.17
 * million /search requests in a day from 490,000 addresses, one or two
 * requests each, browser user agents, walking the combinations. Per-address
 * limits cannot see it, because no address ever comes back.
 *
 * What it does not do is keep a cookie from one request to the next. So a
 * search with two or more filters and no cookie is sent round once: the cookie
 * is set, the same URL is asked for again with `ck=1`, and a browser arrives
 * with the cookie and never notices. Something that arrives at `ck=1` still
 * without it gets a small page saying why, and no search is run for it.
 *
 * A plain query and a query with one filter are never sent round. That is
 * what a shared link, a link preview and a reader with cookies off all use.
 * Nothing about the reader is in the cookie; it is the same value for
 * everybody and only says a round trip happened.
 */
const FACETS = ["body", "outcome", "phase", "case", "speaker", "decided"];
const SEEN = "cw_seen";

function search(request: NextRequest) {
  const url = request.nextUrl;
  const sp = url.searchParams;
  const filters =
    FACETS.filter((k) => sp.has(k)).length + (sp.has("since") || sp.has("until") ? 1 : 0);
  const has = request.cookies.has(SEEN);
  const keep = (res: NextResponse) => {
    res.cookies.set(SEEN, "1", { path: "/", maxAge: 60 * 60 * 24 * 90, sameSite: "lax" });
    return res;
  };

  if (has) {
    if (!sp.has("ck")) return NextResponse.next();
    const clean = url.clone();
    clean.searchParams.delete("ck");
    return NextResponse.redirect(clean, 307);
  }
  // First visit, nothing expensive asked for: served, and given the cookie so
  // the filters it is about to click never go round at all.
  if (filters < 2) return keep(NextResponse.next());
  if (!sp.has("ck")) {
    const again = url.clone();
    again.searchParams.set("ck", "1");
    return keep(NextResponse.redirect(again, 307));
  }
  const plain = sp.get("q") ? `/search?q=${encodeURIComponent(sp.get("q") as string)}` : "/search";
  return new NextResponse(
    `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex,nofollow">` +
      `<meta name="viewport" content="width=device-width,initial-scale=1"><title>Search filters need a cookie</title>` +
      `<body style="font:16px/1.5 system-ui,sans-serif;max-width:34rem;margin:15vh auto;padding:0 1rem">` +
      `<h1 style="font-size:1.25rem">Filtered searches need a cookie</h1>` +
      `<p>This archive is being crawled by software that requests every combination of search filter, ` +
      `about a million times a day. A cookie is how it tells a reader from that.</p>` +
      `<p>Your browser did not keep the one it was just given. Allow cookies for this site and reload, ` +
      `or <a href="${plain.replace(/"/g, "&quot;")}">search without the filters</a>.</p>`,
    { status: 403, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );
}

export const config = {
  matcher: [
    "/search",
    "/admin/:path*",
    "/admin",
    "/api/admin/:path*",
    "/api/admin",
    /* Every path, but ONLY when the probe header is on it. A plain reader's
       request never matches this and never pays for it. */
    { source: "/:path*", has: [{ type: "header", key: "next-action" }] },
  ],
};
