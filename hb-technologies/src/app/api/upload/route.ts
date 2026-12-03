import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/admin-auth";

const BUCKET = "vizia-media";
/**
 * Files pass through this function, so the effective ceiling is the platform's
 * request-body limit, not the bucket's: Next.js buffers at most 10 MB through
 * the proxy, and Vercel functions accept roughly 4.5 MB. Larger media (hero
 * videos) need direct signed uploads to Supabase Storage or the dashboard.
 */
const MAX_UPLOAD_MB = 10;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const TOO_LARGE_MESSAGE =
  `File is too large to upload through the editor (max ${MAX_UPLOAD_MB} MB; about 4 MB on Vercel). ` +
  "Compress it, or upload large videos in the Supabase dashboard and paste the URL.";

/** Folders the editor uploads into. Anything else is stored under "uploads". */
const ALLOWED_FOLDERS = new Set(["hero", "team", "media", "uploads"]);

/**
 * Accepted media types and the extension they are stored with. Scriptable
 * formats (SVG, HTML) are deliberately excluded from the public bucket.
 */
const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/ogg": "ogv",
  "video/quicktime": "mov",
};

function isProduction() {
  return process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
}

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;

  // Reject before parsing: an oversized body is truncated upstream and would
  // otherwise surface as a confusing "invalid form data" error.
  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_UPLOAD_BYTES + 64 * 1024) {
    return NextResponse.json({ error: TOO_LARGE_MESSAGE }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }

  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: "Unsupported file type. Upload a JPEG, PNG, WebP, GIF, AVIF, MP4, WebM, OGG or MOV file." },
      { status: 415 }
    );
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: TOO_LARGE_MESSAGE }, { status: 413 });
  }

  const requestedFolder = String(formData.get("folder") ?? "uploads");
  const folder = ALLOWED_FOLDERS.has(requestedFolder) ? requestedFolder : "uploads";

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  const supabaseConfigured =
    !!supabaseUrl && !!serviceKey && !supabaseUrl.includes("YOUR_PROJECT_ID");

  if (!supabaseConfigured) {
    if (isProduction()) {
      return NextResponse.json(
        { error: "Media storage is not configured on this deployment." },
        { status: 503 }
      );
    }
    // Local development without Supabase: inline the file as a data URL.
    const buffer = Buffer.from(await file.arrayBuffer());
    return NextResponse.json({ url: `data:${file.type};base64,${buffer.toString("base64")}` });
  }

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const storagePath = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, buffer, { contentType: file.type, upsert: false });

  if (error) {
    console.error(`[upload] storage error: ${error.message}`);
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 502 });
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
  return NextResponse.json({ url: data.publicUrl });
}
