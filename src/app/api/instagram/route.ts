import { fetchInstagramProfile, normalizeHandle } from "@/lib/instagram";
import { rateLimited, tooMany } from "@/lib/rate-limit";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (rateLimited(req, "instagram", 15, 60 * 60_000)) return tooMany();
  const body = await req.json().catch(() => ({}));
  const handle = normalizeHandle(String(body?.handle ?? ""));
  if (!handle) {
    return Response.json(
      { error: "invalid_handle", message: "That doesn't look like an Instagram handle. Check the spelling, or describe yourself instead." },
      { status: 400 },
    );
  }
  const result = await fetchInstagramProfile(handle);
  return Response.json(result);
}
