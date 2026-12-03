import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

  const vars = {
    // Report presence only: never echo any part of a credential.
    NEXT_PUBLIC_SUPABASE_URL: url ? "set" : "MISSING",
    SUPABASE_SERVICE_ROLE_KEY: key ? "set" : "MISSING",
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ? "set" : "MISSING (development default in use)",
    API_URL: process.env.API_URL || process.env.NEXT_PUBLIC_API_URL ? "set" : "MISSING",
    INTERNAL_API_SECRET: process.env.INTERNAL_API_SECRET ? "set" : "MISSING",
    NODE_ENV: process.env.NODE_ENV,
  };

  let dbTest = "skipped (Supabase not configured)";
  if (url && key) {
    try {
      const sb = createClient(url, key, { auth: { persistSession: false } });
      const { data, error } = await sb.from("site_content").select("id").limit(1);
      dbTest = error ? `ERROR: ${error.code ?? "unknown"}` : `OK — rows: ${data?.length ?? 0}`;
    } catch (e) {
      dbTest = `EXCEPTION: ${e instanceof Error ? e.message : String(e)}`;
    }
  }

  return NextResponse.json({ vars, dbTest });
}
