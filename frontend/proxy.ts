import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

function contentSecurityPolicy(nonce: string) {
  const apiOrigin = (() => {
    try { return new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api").origin; }
    catch { return ""; }
  })();
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://js.stripe.com https://hcaptcha.com https://*.hcaptcha.com https://www.googletagmanager.com https://www.google.com`,
    "style-src 'self' 'nonce-" + nonce + "' https://fonts.googleapis.com",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.stripe.com https://*.stripe.network https://hcaptcha.com https://*.hcaptcha.com https://*.google.com https://*.googleadservices.com https://*.doubleclick.net",
    "font-src 'self' data: https://fonts.gstatic.com",
    `connect-src 'self' ${apiOrigin} https://api.stripe.com https://m.stripe.network https://m.stripe.com https://r.stripe.com https://q.stripe.com https://*.stripe.com https://hcaptcha.com https://*.hcaptcha.com https://www.googletagmanager.com https://*.google.com https://*.google-analytics.com https://*.googleadservices.com https://*.doubleclick.net https://*.googlesyndication.com`,
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://*.stripe.com https://hcaptcha.com https://*.hcaptcha.com https://*.google.com https://*.doubleclick.net",
    "form-action 'self' https://www.paypal.com https://www.sandbox.paypal.com",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ];
  return directives.join("; ");
}

export function proxy(request: NextRequest) {
  if (process.env.NODE_ENV !== "production") return NextResponse.next();
  const nonce = randomBytes(18).toString("base64");
  const policy = contentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
