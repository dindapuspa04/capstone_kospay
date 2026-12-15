import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: { getAll: () => req.cookies.getAll(),
      setAll: (l: Array<{ name: string; value: string; options?: any }>) => { res = NextResponse.next({ request: req }); l.forEach(({ name, value, options }) => res.cookies.set(name, value, options)); } },
  });
  const { data: { user } } = await sb.auth.getUser();
  const p = req.nextUrl.pathname;
  if (p === "/portal" || p.startsWith("/portal/")) {
    const portalUrl = process.env.PORTAL_URL || "http://localhost:3001";
    return NextResponse.redirect(new URL("/", portalUrl));
  }
  const open = p.startsWith("/login") || p.startsWith("/forgot-password") || p.startsWith("/api/telegram");
  if (!user && !open) return NextResponse.redirect(new URL("/login", req.url));

  if (user && !p.startsWith("/api/telegram")) {
    const { data: profile } = await sb
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role === "tenant") {
      const portalUrl = process.env.PORTAL_URL || "http://localhost:3001";
      return NextResponse.redirect(new URL("/", portalUrl));
    }

    if (profile?.role !== "owner") {
      if (!open) return NextResponse.redirect(new URL("/login?access=denied", req.url));
    } else if (p === "/login") {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
  }
  return res;
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
