/**
 * GET /api/live-report  (Cloudflare Pages Function)
 *
 * Asks the Openink Hub app for the current live SEO report link (Email Marketing > live report) and sends the visitor there.
 * /api/live-report?format=json returns { ok, url } instead. When a new link is made in the app, this follows it within 5 minutes.
 * No secret is used: the app route is public and read only. Only links on the app's own live report path are accepted.
 */
const SOURCE = "https://app.openinkhub.cloud/api/v1/public/live-report";
const ALLOWED = /^https:\/\/app\.openinkhub\.cloud\/api\/v1\/email-marketing\/live\/[A-Za-z0-9_-]{20,}$/;
const HEAD = { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...HEAD, "content-type": "application/json" } });

export async function liveUrl(get = fetch) {
  const r = await get(SOURCE, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8000), cf: { cacheTtlByStatus: { "200-299": 300, "400-599": 0 }, cacheEverything: true } });
  if (!r.ok) throw new Error(`app answered ${r.status}`);
  const { url } = await r.json();
  if (!ALLOWED.test(String(url))) throw new Error("unexpected link");
  return url;
}

export async function onRequestGet({ request }) {
  const wantsJson = new URL(request.url).searchParams.get("format") === "json";
  try {
    const url = await liveUrl();
    return wantsJson ? json({ ok: true, url }) : new Response(null, { status: 302, headers: { ...HEAD, location: url, "referrer-policy": "no-referrer" } });
  } catch (e) {
    console.log("live report:", e && e.message);
    if (wantsJson) return json({ ok: false, error: "The live report is not available right now." }, 503);
    return new Response("The live report is not available right now. Please try again later, or write to info@openinkhub.io.", { status: 503, headers: { ...HEAD, "content-type": "text/plain; charset=utf-8" } });
  }
}
