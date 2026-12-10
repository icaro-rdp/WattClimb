import { describe, expect, it } from "vitest";
import { decideAccessGate } from "@/lib/supabase/proxy-gate";

describe("decideAccessGate", () => {
  it("allows guest access everywhere in public mode without Supabase", () => {
    expect(
      decideAccessGate({
        accessMode: "public",
        supabaseConfigured: false,
        pathname: "/",
        search: "",
        hasErrorParam: false,
        userId: null,
        isTester: null,
      })
    ).toEqual({ action: "allow" });
  });

  it("redirects authenticated user away from /login in public mode unless error param is present", () => {
    expect(
      decideAccessGate({
        accessMode: "public",
        supabaseConfigured: true,
        pathname: "/login",
        search: "",
        hasErrorParam: false,
        userId: "user-1",
        isTester: null,
      })
    ).toEqual({ action: "redirect", pathname: "/" });

    expect(
      decideAccessGate({
        accessMode: "public",
        supabaseConfigured: true,
        pathname: "/login",
        search: "?error=auth_callback_failed",
        hasErrorParam: true,
        userId: "user-1",
        isTester: null,
      })
    ).toEqual({ action: "allow" });
  });

  it("fails closed in friends_only mode when Supabase env is missing", () => {
    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: false,
        pathname: "/",
        search: "",
        hasErrorParam: false,
        userId: null,
        isTester: null,
      })
    ).toEqual({
      action: "redirect",
      pathname: "/login",
      searchParams: { error: "auth_not_configured" },
    });

    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: false,
        pathname: "/api/climb-data/manifest.json",
        search: "",
        hasErrorParam: false,
        userId: null,
        isTester: null,
      })
    ).toEqual({
      action: "json_error",
      status: 503,
      error: "Supabase Auth is not configured for friends_only mode.",
    });

    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: false,
        pathname: "/privacy",
        search: "",
        hasErrorParam: false,
        userId: null,
        isTester: null,
      })
    ).toEqual({ action: "allow" });
  });

  it("redirects unauthenticated visitors in friends_only mode to /login and preserves next path", () => {
    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: true,
        pathname: "/",
        search: "",
        hasErrorParam: false,
        userId: null,
        isTester: null,
      })
    ).toEqual({ action: "redirect", pathname: "/login" });

    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: true,
        pathname: "/explore",
        search: "?radius=25",
        hasErrorParam: false,
        userId: null,
        isTester: null,
      })
    ).toEqual({
      action: "redirect",
      pathname: "/login",
      searchParams: { next: "/explore?radius=25" },
    });

    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: true,
        pathname: "/privacy",
        search: "",
        hasErrorParam: false,
        userId: null,
        isTester: null,
      })
    ).toEqual({ action: "allow" });

    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: true,
        pathname: "/api/account/delete",
        search: "",
        hasErrorParam: false,
        userId: null,
        isTester: null,
      })
    ).toEqual({
      action: "json_error",
      status: 401,
      error: "Authentication required.",
    });
  });

  it("sends non-tester authenticated users to /beta-pending while allowing /privacy and /api/account/delete", () => {
    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: true,
        pathname: "/",
        search: "",
        hasErrorParam: false,
        userId: "user-1",
        isTester: false,
      })
    ).toEqual({ action: "redirect", pathname: "/beta-pending" });

    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: true,
        pathname: "/api/climb-data/manifest.json",
        search: "",
        hasErrorParam: false,
        userId: "user-1",
        isTester: false,
      })
    ).toEqual({
      action: "json_error",
      status: 403,
      error: "Beta tester access pending.",
    });

    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: true,
        pathname: "/api/account/delete",
        search: "",
        hasErrorParam: false,
        userId: "user-1",
        isTester: false,
      })
    ).toEqual({ action: "allow" });
  });

  it("allows approved testers through and redirects them away from /login and /beta-pending", () => {
    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: true,
        pathname: "/",
        search: "",
        hasErrorParam: false,
        userId: "user-1",
        isTester: true,
      })
    ).toEqual({ action: "allow" });

    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: true,
        pathname: "/beta-pending",
        search: "",
        hasErrorParam: false,
        userId: "user-1",
        isTester: true,
      })
    ).toEqual({ action: "redirect", pathname: "/" });

    expect(
      decideAccessGate({
        accessMode: "friends_only",
        supabaseConfigured: true,
        pathname: "/login",
        search: "",
        hasErrorParam: false,
        userId: "user-1",
        isTester: true,
      })
    ).toEqual({ action: "redirect", pathname: "/" });
  });
});
