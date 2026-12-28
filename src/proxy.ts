import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { IMPERSONATE_COOKIE } from "@/lib/impersonation";

const publicRoutes = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/colleges",
  // Public college self-registration flow (pre-auth: the account isn't active
  // until a Super Admin approves it). Listed as specific paths so the protected
  // /college dashboard stays gated.
  "/college/register",
  "/college/verify",
  "/college/pending",
  // Public agency self-registration flow (same pattern; /agency dashboard stays
  // gated).
  "/agency/register",
  "/agency/verify",
  "/agency/pending",
  // Auth callback (email OTP / recovery / OAuth). Must run for unauthenticated
  // users — it's what establishes the session (e.g. password-reset links).
  "/auth/callback",
  // Public, read-only Terms & Conditions documents (linked from the acceptance
  // popups and the college / agency profiles).
  "/college-terms",
  "/agency-terms",
  "/",
];
const authRoutes = ["/login", "/register"];

function isPublicRoute(pathname: string): boolean {
  return publicRoutes.some((route) =>
    pathname === route || pathname.startsWith(`${route}/`)
  );
}

function isAuthRoute(pathname: string): boolean {
  return authRoutes.some((route) => pathname === route);
}

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options as never)
          );
        },
      },
    }
  );

  // getClaims() validates the session JWT locally when the project uses
  // asymmetric signing keys (no round trip to Supabase Auth on every request),
  // and falls back to a server check otherwise. It also refreshes expired
  // sessions, like getUser() did.
  const { data: claimsData } = await supabase.auth.getClaims();
  const user = claimsData?.claims?.sub ? { id: claimsData.claims.sub } : null;

  const { pathname } = request.nextUrl;

  // Read-only enforcement for Super Admin "view as": while the impersonation
  // cookie is set, reject every mutating request (server actions are POSTs;
  // API writes are non-GET). Safe methods — including the GET exit route
  // /api/impersonate/stop — pass through, so the admin can always leave. The
  // cookie only ever exists in the impersonating admin's own browser, so this
  // never affects other users or external webhooks.
  if (request.cookies.get(IMPERSONATE_COOKIE)?.value) {
    const method = request.method.toUpperCase();
    if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
      return new NextResponse(
        JSON.stringify({
          error: "Read-only: you are viewing as another user. Exit impersonation to make changes.",
        }),
        { status: 403, headers: { "content-type": "application/json" } }
      );
    }
  }

  // API webhook routes - always allow
  if (pathname.startsWith("/api/whatsapp/webhook")) {
    return supabaseResponse;
  }

  // Authenticated user trying to access auth routes → redirect to dashboard
  if (user && isAuthRoute(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  // Unauthenticated user trying to access protected routes → redirect to login
  if (!user && !isPublicRoute(pathname) && !pathname.startsWith("/api/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", pathname);
    return NextResponse.redirect(url);
  }

  // Rate limiting headers
  supabaseResponse.headers.set("X-Frame-Options", "DENY");
  supabaseResponse.headers.set("X-Content-Type-Options", "nosniff");
  supabaseResponse.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  supabaseResponse.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
