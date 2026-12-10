import type { NextRequest } from "next/server";
import { runAccessProxy } from "@/lib/supabase/proxy-gate";

export async function proxy(request: NextRequest) {
  return runAccessProxy(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
