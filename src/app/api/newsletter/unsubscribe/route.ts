import { NextResponse } from "next/server";
import { createSupabaseRouteClient } from "@/lib/auth/supabase-server";
import { readCatalogSource } from "@/lib/server-env";

// RFC 8058 one-click unsubscribe endpoint for mail clients (Gmail, Yahoo, Apple Mail).
export async function POST(request: Request) {
  if (readCatalogSource() !== "supabase") {
    return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  }

  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim() ?? "";
  if (token.length < 32) {
    return NextResponse.json({ error: "Invalid token" }, { status: 400 });
  }

  const supabase = await createSupabaseRouteClient();
  const { data, error } = await supabase.rpc("unsubscribe_newsletter", {
    p_token: token,
  });

  if (error) {
    return NextResponse.json({ error: "Could not unsubscribe" }, { status: 500 });
  }

  const ok = Boolean((data as { ok?: boolean } | null)?.ok);
  if (!ok) {
    return NextResponse.json({ error: "Token not found" }, { status: 404 });
  }

  return NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
