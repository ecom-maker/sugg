import type { Instrumentation } from "next";

/**
 * Captures server-side errors (rendering, route handlers, server actions) into
 * the error_logs table for the Super Admin error viewer, together with the user
 * who hit them. Runs only in the Node.js runtime; everything is best-effort and
 * never rethrows.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { recordError, userFromCookieHeader } = await import("@/lib/error-log");
    const e = err as { message?: string; stack?: string; digest?: string };
    const cookie =
      (request.headers as Record<string, string | undefined>)?.cookie ??
      (request.headers as Record<string, string | undefined>)?.Cookie ??
      null;
    const { userId, userEmail } = await userFromCookieHeader(cookie);
    await recordError({
      message: e?.message ?? String(err),
      stack: e?.stack ?? null,
      digest: e?.digest ?? null,
      url: request.path ?? null,
      method: request.method ?? null,
      source: "server",
      userId,
      userEmail,
    });
  } catch {
    // Never let error capture interfere with error handling.
  }
};
