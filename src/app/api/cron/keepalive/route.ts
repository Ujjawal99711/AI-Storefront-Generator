import { keepAlive } from "@/lib/db";

/** Daily ping (vercel.json) so the free Supabase project never pauses for inactivity. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    await keepAlive();
    return Response.json({ ok: true, at: new Date().toISOString() });
  } catch (e) {
    console.error("keepalive failed", e);
    return Response.json({ ok: false }, { status: 500 });
  }
}
