import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ORG_SLUG_HEADER } from "@/lib/tenant-context";

/**
 * Next.js 16 renamed `middleware.ts` -> `proxy.ts` (same behavior, and now
 * defaults to the Node.js runtime instead of Edge — see AGENTS.md note).
 *
 * Responsibilities:
 *  - On the root domain (yourapp.com / www.yourapp.com): let marketing,
 *    signup, and login pages through untouched.
 *  - On a subdomain (acme.yourapp.com): extract the slug and forward it as
 *    a request header so server components/actions can resolve the org
 *    without re-parsing the host every time (see lib/tenant-context.ts).
 *
 * This intentionally does NOT query the database here. Proxy is meant to
 * stay fast and side-effect-free; the actual org lookup (and a 404 for
 * unknown subdomains) happens in a root layout/route using
 * getCurrentOrg(), which benefits from React's per-request cache().
 */

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";

function extractSubdomain(host: string): string | null {
  const hostWithoutPort = host.split(":")[0];
  const rootWithoutPort = ROOT_DOMAIN.split(":")[0];

  if (hostWithoutPort === rootWithoutPort || hostWithoutPort === `www.${rootWithoutPort}`) {
    return null;
  }

  // Local dev: e.g. "acme.localhost" -> "acme"
  if (hostWithoutPort.endsWith(`.${rootWithoutPort}`)) {
    return hostWithoutPort.slice(0, -(rootWithoutPort.length + 1));
  }

  return null;
}

export function proxy(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  const subdomain = extractSubdomain(host);

  if (!subdomain) {
    // Root domain: marketing site, /signup, /login, etc.
    return NextResponse.next();
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(ORG_SLUG_HEADER, subdomain);

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: [
    // Run on everything except static assets, image optimization, and common metadata files.
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
