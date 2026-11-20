import "server-only";

/**
 * Small in-memory, per-IP rate limiter for the endpoints that cost money (Apify, LLMs).
 * It's per server instance, so it deters casual abuse rather than guaranteeing a cap;
 * the provider-side spend limits (OpenRouter key limit, Apify monthly limit) are the backstop.
 */
const buckets = new Map<string, number[]>();

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim();
}

export function rateLimited(req: Request, name: string, max: number, windowMs: number): boolean {
  const key = `${name}:${clientIp(req)}`;
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    buckets.set(key, hits);
    return true;
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) buckets.clear(); // keep memory bounded
  return false;
}

export function tooMany() {
  return Response.json(
    { error: "rate_limited", message: "You've made a lot of stores in a short time. Please wait a few minutes and try again." },
    { status: 429 },
  );
}
