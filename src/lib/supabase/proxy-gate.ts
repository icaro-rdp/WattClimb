import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getAccessMode, getSupabaseEnv, type AccessMode } from "./config";

export type GateDecision =
  | { action: "allow" }
  | { action: "redirect"; pathname: string; searchParams?: Record<string, string> }
  | { action: "json_error"; status: 401 | 403 | 503; error: string };

export interface AccessGateInput {
  accessMode: AccessMode;
  supabaseConfigured: boolean;
  pathname: string;
  search: string;
  hasErrorParam: boolean;
  userId: string | null;
  isTester: boolean | null;
}

const PUBLIC_PATHS = new Set([
  "/login",
  "/privacy",
  "/auth/callback",
  "/beta-pending",
]);

function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

/**
 * Pure access-gate decision table for Next.js Proxy.
 */
export function decideAccessGate(input: AccessGateInput): GateDecision {
  const {
    accessMode,
    supabaseConfigured,
    pathname,
    search,
    hasErrorParam,
    userId,
    isTester,
  } = input;

  if (accessMode === "public") {
    if (pathname === "/login" && userId && !hasErrorParam) {
      return { action: "redirect", pathname: "/" };
    }
    return { action: "allow" };
  }

  // ACCESS_MODE === "friends_only"
  if (!supabaseConfigured) {
    if (pathname === "/login" || pathname === "/privacy") {
      return { action: "allow" };
    }
    if (isApiPath(pathname)) {
      return {
        action: "json_error",
        status: 503,
        error: "Supabase Auth is not configured for friends_only mode.",
      };
    }
    return {
      action: "redirect",
      pathname: "/login",
      searchParams: { error: "auth_not_configured" },
    };
  }

  if (!userId) {
    if (
      pathname === "/login" ||
      pathname === "/privacy" ||
      pathname === "/auth/callback"
    ) {
      return { action: "allow" };
    }
    if (isApiPath(pathname)) {
      return {
        action: "json_error",
        status: 401,
        error: "Authentication required.",
      };
    }
    const nextPath = `${pathname}${search}`;
    const searchParams: Record<string, string> = {};
    if (nextPath && nextPath !== "/" && !PUBLIC_PATHS.has(pathname)) {
      searchParams.next = nextPath;
    }
    return {
      action: "redirect",
      pathname: "/login",
      searchParams: Object.keys(searchParams).length > 0 ? searchParams : undefined,
    };
  }

  if (isTester === true) {
    if (pathname === "/login" || pathname === "/beta-pending") {
      return { action: "redirect", pathname: "/" };
    }
    return { action: "allow" };
  }

  // Authenticated user whose tester gate is pending (is_tester !== true)
  if (
    pathname === "/beta-pending" ||
    pathname === "/privacy" ||
    pathname === "/auth/callback" ||
    pathname === "/api/account/delete"
  ) {
    return { action: "allow" };
  }

  if (isApiPath(pathname)) {
    return {
      action: "json_error",
      status: 403,
      error: "Beta tester access pending.",
    };
  }

  return {
    action: "redirect",
    pathname: "/beta-pending",
  };
}

function buildRedirectResponse(
  request: NextRequest,
  decision: Extract<GateDecision, { action: "redirect" }>,
  baseResponse: NextResponse
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = decision.pathname;
  url.search = "";
  if (decision.searchParams) {
    for (const [key, value] of Object.entries(decision.searchParams)) {
      url.searchParams.set(key, value);
    }
  }

  const redirectResponse = NextResponse.redirect(url);
  for (const cookie of baseResponse.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }
  return redirectResponse;
}

export async function runAccessProxy(
  request: NextRequest
): Promise<NextResponse> {
  const accessMode = getAccessMode();
  const env = getSupabaseEnv();
  let response = NextResponse.next({
    request,
  });

  let userId: string | null = null;
  let isTester: boolean | null = null;

  if (env) {
    const supabase = createServerClient(env.url, env.anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({
            request,
          });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    });

    const { data, error } = await supabase.auth.getUser();
    if (!error && data.user) {
      userId = data.user.id;
      if (accessMode === "friends_only") {
        const { data: accessRow } = await supabase
          .from("user_access")
          .select("is_tester")
          .eq("user_id", userId)
          .maybeSingle();
        isTester =
          typeof accessRow?.is_tester === "boolean"
            ? accessRow.is_tester
            : false;
      }
    }
  }

  const decision = decideAccessGate({
    accessMode,
    supabaseConfigured: env !== null,
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    hasErrorParam: request.nextUrl.searchParams.has("error"),
    userId,
    isTester,
  });

  if (decision.action === "allow") {
    return response;
  }

  if (decision.action === "json_error") {
    return NextResponse.json(
      { error: decision.error },
      { status: decision.status }
    );
  }

  return buildRedirectResponse(request, decision, response);
}
