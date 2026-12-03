import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import fs from "fs/promises";
import path from "path";
import { ADMIN_PASSWORD_HEADER, requireAdmin } from "@/lib/admin-auth";

const FILE = path.join(process.cwd(), "public", "site-content.json");
const MAX_CONTENT_BYTES = 1_000_000;

/** Reject saves that would leave the site without the sections it renders. */
function validateSiteContent(body: unknown): string | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Content must be a JSON object.";
  }
  const c = body as Record<string, unknown>;
  const isObj = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);
  if (!isObj(c.nav) || !Array.isArray((c.nav as Record<string, unknown>).links)) {
    return "Content is missing nav.links.";
  }
  if (!isObj(c.hero) || !Array.isArray((c.hero as Record<string, unknown>).slides)) {
    return "Content is missing hero.slides.";
  }
  for (const key of ["about", "services_page"]) {
    if (!isObj(c[key])) return `Content is missing the "${key}" section.`;
  }
  return null;
}

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!url || !key || url.includes("YOUR_PROJECT_ID")) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

function revalidateAllPages() {
  const paths = ["/", "/services", "/about", "/contact"];
  for (const p of paths) revalidatePath(p);
  revalidatePath("/services/[slug]", "page");
}

export async function GET(req: NextRequest) {
  // Content is public; a supplied password is verified so the editor can use
  // this request as its login check.
  if (req.headers.get(ADMIN_PASSWORD_HEADER) !== null) {
    const denied = requireAdmin(req);
    if (denied) return denied;
  }

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("site_content")
      .select("content")
      .eq("id", 1)
      .single();

    if (!error && data?.content) {
      return NextResponse.json(data.content, { headers: { "Cache-Control": "no-store" } });
    }
  }

  // Fallback: local file (dev)
  try {
    const raw = await fs.readFile(FILE, "utf-8");
    return NextResponse.json(JSON.parse(raw), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;

  const raw = await req.text();
  if (raw.length > MAX_CONTENT_BYTES) {
    return NextResponse.json({ error: "Content is too large." }, { status: 413 });
  }

  let body: unknown;
  try { body = JSON.parse(raw); }
  catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const invalid = validateSiteContent(body);
  if (invalid) return NextResponse.json({ error: invalid }, { status: 422 });

  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { error } = await supabase
      .from("site_content")
      .upsert({ id: 1, content: body, updated_at: new Date().toISOString() });

    if (error) {
      // Return the real Supabase error so we can diagnose it
      return NextResponse.json(
        { error: `Supabase error: ${error.message} (code: ${error.code})` },
        { status: 500 }
      );
    }

    revalidateAllPages();
    return NextResponse.json({ ok: true });
  }

  // Fallback: local filesystem (dev without Supabase)
  try {
    await fs.writeFile(FILE, JSON.stringify(body, null, 2), "utf-8");
    revalidateAllPages();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "No Supabase configured and filesystem is read-only. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to the hosting environment variables." },
      { status: 500 }
    );
  }
}
