import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { ADMIN_PASSWORD_HEADER, requireAdmin } from "@/lib/admin-auth";
import {
  ContentStoreError,
  normalizeContent,
  readStoredContent,
  writeStoredContent,
  type SiteContent,
} from "@/lib/content";
import { validateSiteContent } from "@/lib/content-schema";

const MAX_CONTENT_BYTES = 1_000_000;
/** The editor sends the version it loaded so concurrent saves are detected. */
const VERSION_HEADER = "x-content-version";

const noStore = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  // Content is public; a supplied password is verified so the editor can use
  // this request as its login check.
  const isAdminRequest = req.headers.get(ADMIN_PASSWORD_HEADER) !== null;
  if (isAdminRequest) {
    const denied = requireAdmin(req);
    if (denied) return denied;
  }

  try {
    // The editor must see exactly what is stored; the public may get defaults.
    const stored = await readStoredContent({ strict: isAdminRequest });
    return NextResponse.json(normalizeContent(stored.content), {
      headers: {
        ...noStore,
        ...(isAdminRequest
          ? { [VERSION_HEADER]: stored.version ?? "", "x-content-source": stored.source }
          : {}),
      },
    });
  } catch (e) {
    if (e instanceof ContentStoreError) {
      return NextResponse.json(
        { error: "CONTENT_UNAVAILABLE", message: "The content database could not be reached. Nothing can be edited until it is available again." },
        { status: 503, headers: noStore }
      );
    }
    throw e;
  }
}

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;

  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_CONTENT_BYTES) {
    return NextResponse.json({ error: "Content is too large to save (limit 1 MB). Use uploaded images instead of pasted ones." }, { status: 413 });
  }

  let body: unknown;
  try { body = JSON.parse(raw); }
  catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const problems = validateSiteContent(body);
  if (problems.length) {
    return NextResponse.json(
      { error: `Please fix ${problems.length} problem${problems.length === 1 ? "" : "s"} before saving.`, details: problems.slice(0, 50) },
      { status: 422 }
    );
  }

  const expected = req.headers.get(VERSION_HEADER) || null;
  const result = await writeStoredContent(body as SiteContent, expected);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  // Every public page (and the shared header/footer) reads this content
  revalidatePath("/", "layout");
  return NextResponse.json(
    { ok: true, source: result.source, version: result.version },
    { headers: { ...noStore, [VERSION_HEADER]: result.version ?? "" } }
  );
}
